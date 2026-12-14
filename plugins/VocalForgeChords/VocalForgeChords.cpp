#include "DistrhoPlugin.hpp"

#include <algorithm>
#include <array>
#include <cmath>

START_NAMESPACE_DISTRHO
namespace {
enum Control { Root, Quality, Register, Trim, Count };
constexpr const char* roots[] = {"C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"};
constexpr const char* qualities[] = {"Major", "Minor", "Sus4", "Power"};
constexpr const char* registers[] = {"Low", "Middle", "High"};
constexpr int intervals[][3] = {{0,4,7}, {0,3,7}, {0,5,7}, {0,7,12}};
constexpr float defaults[] = {0,0,1,-3};

struct Band {
    double b0 = 0, a1 = 0, a2 = 0, envelope = 0;
    struct Memory { double z1 = 0, z2 = 0; } voice, synth;

    double filter(double input, Memory& m) const
    {
        const double output = b0 * input + m.z1;
        m.z1 = m.z2 - a1 * output;
        m.z2 = -b0 * input - a2 * output;
        return output;
    }
};

// Band-limit the discontinuity at each oscillator wrap.
double saw(double phase, double increment)
{
    double value = 2 * phase - 1;
    if (phase < increment) {
        const double t = phase / increment;
        value -= 2*t - t*t - 1;
    } else if (phase > 1 - increment) {
        const double t = (phase - 1) / increment;
        value -= t*t + 2*t + 1;
    }
    return value;
}

class VocalForgeChords final : public Plugin {
public:
    VocalForgeChords() : Plugin(Count, 0, 0) { reset(getSampleRate()); }

private:
    float value[Count] = {defaults[Root], defaults[Quality], defaults[Register], defaults[Trim]};
    std::array<Band, 18> bands{};
    std::array<double, 3> phase{}, step{}, targetStep{};
    double rate = 48000, attack = 0, release = 0, slew = 0, gain = 1, targetGain = 1;

    uint32_t getVersion() const override { return d_version(1, 0, 0); }

    void initParameter(uint32_t id, Parameter& p) override
    {
        static const char* names[] = {"Chord root", "Chord type", "Register", "Return trim"};
        static const char* symbols[] = {"root", "quality", "register", "trim"};
        p.name = names[id]; p.symbol = symbols[id];
        p.hints = kParameterIsAutomatable;
        p.ranges.def = defaults[id];
        if (id == Trim) {
            p.unit = "dB"; p.ranges.min = -36; p.ranges.max = 12; return;
        }
        const char* const* labels = id == Root ? roots : id == Quality ? qualities : registers;
        const int n = id == Root ? 12 : id == Quality ? 4 : 3;
        p.hints |= kParameterIsInteger;
        p.ranges.min = 0; p.ranges.max = n - 1;
        p.enumValues.count = n;
        p.enumValues.restrictedMode = true;
        p.enumValues.values = new ParameterEnumerationValue[n];
        for (int i = 0; i < n; ++i) {
            p.enumValues.values[i].value = static_cast<float>(i);
            p.enumValues.values[i].label = labels[i];
        }
    }

    float getParameterValue(uint32_t id) const override { return value[id]; }
    void setParameterValue(uint32_t id, float next) override
    {
        if (id == Trim) {
            value[id] = std::max(-36.f, std::min(12.f, next));
            targetGain = std::pow(10.0, value[id] / 20.0);
        } else {
            constexpr float maximum[] = {11,3,2};
            value[id] = std::max(0.f, std::min(maximum[id], std::round(next)));
            tuneChord();
        }
    }
    void tuneChord()
    {
        const int base = 36 + 12 * static_cast<int>(value[Register]) + static_cast<int>(value[Root]);
        for (int i = 0; i < 3; ++i)
            targetStep[i] = 440.0 * std::exp2((base + intervals[static_cast<int>(value[Quality])][i] - 69) / 12.0) / rate;
    }
    void reset(double sampleRate)
    {
        rate = sampleRate;
        attack = -std::expm1(-1.0 / (0.002 * rate));
        release = -std::expm1(-1.0 / (0.035 * rate));
        slew = -std::expm1(-1.0 / (0.002 * rate));
        const double top = std::min(7500.0, 0.42 * rate);
        for (size_t i = 0; i < bands.size(); ++i) {
            auto& b = bands[i]; b = {};
            const double hz = 100 * std::pow(top / 100, static_cast<double>(i) / (bands.size() - 1));
            const double omega = 6.283185307179586 * hz / rate;
            const double alpha = std::sin(omega) / (2 * 3.6);
            b.b0 = alpha / (1 + alpha);
            b.a1 = -2 * std::cos(omega) / (1 + alpha);
            b.a2 = (1 - alpha) / (1 + alpha);
        }
        tuneChord(); step = targetStep;
        phase = {{0.18, 0.38, 0.63}};
        setParameterValue(Trim, value[Trim]); gain = targetGain;
    }

    void activate() override { reset(getSampleRate()); }
    void sampleRateChanged(double newRate) override { reset(newRate); }
    void run(const float** inputs, float** outputs, uint32_t frames) override
    {
        for (uint32_t i = 0; i < frames; ++i) {
            double carrier = 0;
            for (size_t v = 0; v < phase.size(); ++v) {
                step[v] += slew * (targetStep[v] - step[v]);
                carrier += saw(phase[v], step[v]);
                phase[v] += step[v];
                if (phase[v] >= 1) phase[v] -= 1;
            }
            const double vocal = inputs[0][i];
            double result = 0;
            for (auto& b : bands) {
                const double level = std::abs(b.filter(vocal, b.voice));
                b.envelope += (level > b.envelope ? attack : release) * (level - b.envelope);
                result += b.envelope * b.filter(carrier, b.synth);
            }
            gain += slew * (targetGain - gain);
            outputs[0][i] = static_cast<float>(result * gain);
        }
    }
};
} // namespace
Plugin* createPlugin() { return new VocalForgeChords; }
END_NAMESPACE_DISTRHO
