#include "DistrhoPlugin.hpp"

#include <algorithm>
#include <array>
#include <cmath>

START_NAMESPACE_DISTRHO

namespace {
enum Control { LowCut, EssFrequency, EssDepth, Threshold, Ratio, Output, Bypass, ControlCount };
struct ControlInfo {
    const char* name;
    const char* symbol;
    const char* unit;
    float initial, minimum, maximum;
};

constexpr ControlInfo controls[] = {
    {"Low cut", "low_cut", "Hz", 80, 20, 240},
    {"De-esser frequency", "ess_frequency", "Hz", 6500, 3000, 10000},
    {"De-esser max reduction", "ess_depth", "dB", 4, 0, 12},
    {"Compressor threshold", "threshold", "dB", -18, -48, 0},
    {"Compressor ratio", "ratio", ":1", 3, 1, 10},
    {"Output trim", "output", "dB", 0, -18, 18},
};
static_assert(sizeof(controls) / sizeof(*controls) == Bypass, "Missing control metadata");

double gainFromDb(double db) { return std::pow(10.0, db / 20.0); }

double filterCoefficient(double cutoff, double rate)
{
    const double g = std::tan(3.141592653589793 * std::min(cutoff / rate, 0.45));
    return g / (1.0 + g);
}

// Trapezoidal one-pole split. Low and high bands sum to the current input sample.
double highBand(double input, double coefficient, double& state)
{
    const double delta = (input - state) * coefficient;
    const double low = state + delta;
    state = low + delta;
    return input - low;
}

struct Smoother {
    double value = 0, target = 0;
    void tick(double speed) { value += speed * (target - value); }
};

struct Detector {
    double level = 0, attack = 0, release = 0;
    void reset(double rate, double attackSeconds, double releaseSeconds)
    {
        level = 0;
        attack = -std::expm1(-1.0 / (rate * attackSeconds));
        release = -std::expm1(-1.0 / (rate * releaseSeconds));
    }
    double follow(double peak)
    {
        level += (peak > level ? attack : release) * (peak - level);
        return level;
    }
};

class VocalForgeLive final : public Plugin {
public:
    VocalForgeLive() : Plugin(ControlCount, 0, 0)
    {
        for (unsigned i = 0; i < Bypass; ++i)
            setting[i] = controls[i].initial;
        configure(getSampleRate());
    }

private:
    std::array<float, ControlCount> setting{};
    std::array<Smoother, Bypass> smooth{};
    std::array<double, 2> cutState{}, essState{};
    Detector sibilance, compressor;
    double rate = 48000, smoothing = 0, wet = 1, bypassStep = 1;
    const double essThreshold = gainFromDb(-24);

    uint32_t getVersion() const override { return d_version(1, 0, 0); }

    void initAudioPort(bool input, uint32_t index, AudioPort& port) override
    {
        port.groupId = kPortGroupStereo;
        Plugin::initAudioPort(input, index, port);
    }

    void initParameter(uint32_t index, Parameter& parameter) override
    {
        if (index == Bypass) {
            parameter.initDesignation(kParameterDesignationBypass);
            return;
        }
        const auto& info = controls[index];
        parameter.hints = kParameterIsAutomatable;
        parameter.name = info.name;
        parameter.symbol = info.symbol;
        parameter.unit = info.unit;
        parameter.ranges.def = info.initial;
        parameter.ranges.min = info.minimum;
        parameter.ranges.max = info.maximum;
    }

    float getParameterValue(uint32_t index) const override { return setting[index]; }

    void setParameterValue(uint32_t index, float value) override
    {
        if (index == Bypass) {
            setting[Bypass] = value >= 0.5f;
            return;
        }
        const auto& info = controls[index];
        setting[index] = std::max(info.minimum, std::min(value, info.maximum));
        updateTarget(index);
    }

    void updateTarget(unsigned index)
    {
        const double value = setting[index];
        switch (index) {
        case LowCut: case EssFrequency: smooth[index].target = filterCoefficient(value, rate); break;
        case EssDepth: smooth[index].target = gainFromDb(-value); break;
        case Threshold: case Output: smooth[index].target = gainFromDb(value); break;
        case Ratio: smooth[index].target = 1.0 - 1.0 / value; break;
        }
    }

    void configure(double sampleRate)
    {
        rate = sampleRate;
        smoothing = -std::expm1(-1.0 / (0.005 * rate));
        bypassStep = 1.0 / (0.005 * rate);
        cutState.fill(0);
        essState.fill(0);
        sibilance.reset(rate, 0.001, 0.060);
        compressor.reset(rate, 0.008, 0.120);
        for (unsigned i = 0; i < Bypass; ++i) {
            updateTarget(i);
            smooth[i].value = smooth[i].target;
        }
        wet = 1.0 - setting[Bypass];
    }

    void activate() override { configure(getSampleRate()); }
    void sampleRateChanged(double newRate) override { configure(newRate); }

    void run(const float** inputs, float** outputs, uint32_t frames) override
    {
        for (uint32_t i = 0; i < frames; ++i) {
            for (auto& control : smooth)
                control.tick(smoothing);

            const double left = inputs[0][i], right = inputs[1][i];
            double l = highBand(left, smooth[LowCut].value, cutState[0]);
            double r = highBand(right, smooth[LowCut].value, cutState[1]);
            const double highL = highBand(l, smooth[EssFrequency].value, essState[0]);
            const double highR = highBand(r, smooth[EssFrequency].value, essState[1]);
            const double ess = sibilance.follow(std::max(std::abs(highL), std::abs(highR)));
            const double highGain = ess > essThreshold
                ? std::max(smooth[EssDepth].value, essThreshold / ess) : 1.0;
            l += highL * (highGain - 1.0);
            r += highR * (highGain - 1.0);

            const double peak = compressor.follow(std::max(std::abs(l), std::abs(r)));
            const double threshold = smooth[Threshold].value;
            const double gain = (peak > threshold ? std::pow(threshold / peak, smooth[Ratio].value) : 1.0)
                                * smooth[Output].value;
            wet = setting[Bypass] ? std::max(0.0, wet - bypassStep) : std::min(1.0, wet + bypassStep);
            outputs[0][i] = static_cast<float>(left * (1.0 - wet) + wet * gain * l);
            outputs[1][i] = static_cast<float>(right * (1.0 - wet) + wet * gain * r);
        }

        // Clear inaudible filter tails before they become denormals during silence.
        for (auto& state : cutState) if (std::abs(state) < 1e-24) state = 0;
        for (auto& state : essState) if (std::abs(state) < 1e-24) state = 0;
        if (sibilance.level < 1e-24) sibilance.level = 0;
        if (compressor.level < 1e-24) compressor.level = 0;
    }
};
} // namespace

Plugin* createPlugin() { return new VocalForgeLive(); }

END_NAMESPACE_DISTRHO
