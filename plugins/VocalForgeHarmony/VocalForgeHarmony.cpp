#include "DistrhoPlugin.hpp"

#include <algorithm>
#include <array>
#include <cmath>
#include <vector>

START_NAMESPACE_DISTRHO
namespace {
enum ParameterId { Mode, Key, Scale, Response, Trim, ParameterCount };
enum VoiceMode { ThirdAbove, ThirdAndFifth, ThirdBelow, TunedLead };
constexpr const char* modes[] = {"Third above", "Third + fifth", "Third below", "Tuned lead"};
constexpr const char* keys[] = {"C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"};
constexpr const char* scales[] = {"Major", "Natural minor"};
constexpr int degrees[][7] = {{0, 2, 4, 5, 7, 9, 11}, {0, 2, 3, 5, 7, 8, 10}};
constexpr double minHz = 70, maxHz = 900;

// A short, low-pass-filtered history is sufficient for a single close-miked singer.
// Search for the first periodic minimum to avoid preferring octave multiples.
class PitchTracker {
    static constexpr int capacity = 512;
    std::array<double, capacity> history{}, difference{};
    int write = 0, received = 0, decimation = 1, countdown = 1, hop = 1, untilHop = 1;
    int shortest = 0, longest = 0, window = 0;
    double detectorRate = 0, lp = 0, pole1 = 0, pole2 = 0;

    double past(int age) const { return history[(write + capacity - 1 - age) % capacity]; }

    double estimate()
    {
        if (received < window + longest + 1) return 0;
        double energy = 0;
        for (int n = 0; n < window; ++n) energy += past(n) * past(n);
        if (energy < window * 1e-7) return 0;
        double sum = 0;
        for (int lag = 1; lag <= longest + 1; ++lag) {
            double error = 0;
            for (int n = 0; n < window; ++n) {
                const double delta = past(n) - past(n + lag);
                error += delta * delta;
            }
            sum += error;
            difference[lag] = sum > 1e-16 ? error * lag / sum : 1;
            const int middle = lag - 1;
            if (middle >= shortest && difference[middle] < 0.15 &&
                difference[middle] <= difference[middle - 1] && difference[middle] < difference[lag]) {
                const double a = difference[middle - 1], b = difference[middle], c = difference[lag];
                const double offset = (a - c) / (2 * (a + c - 2 * b));
                const double hz = detectorRate / (middle + offset);
                return hz >= minHz && hz <= maxHz ? hz : 0;
            }
        }
        return 0;
    }

public:
    void reset(double rate)
    {
        decimation = std::max(1, static_cast<int>(std::round(rate / 8000.0)));
        detectorRate = rate / decimation;
        window = std::min(220, static_cast<int>(std::ceil(detectorRate * 0.018)));
        shortest = std::max(2, static_cast<int>(std::floor(detectorRate / maxHz)));
        longest = std::min(220, static_cast<int>(std::ceil(detectorRate / minHz)));
        hop = std::max(1, static_cast<int>(std::round(detectorRate * 0.004)));
        lp = -std::expm1(-6.283185307179586 * std::min(2400.0, detectorRate * 0.3) / rate);
        history.fill(0); difference.fill(1);
        write = received = 0;
        countdown = decimation; untilHop = hop;
        pole1 = pole2 = 0;
    }

    bool push(double sample, double& hz)
    {
        pole1 += lp * (sample - pole1);
        pole2 += lp * (pole1 - pole2);
        if (--countdown != 0) return false;
        countdown = decimation;
        history[write] = pole2;
        write = (write + 1) % capacity;
        received = std::min(capacity, received + 1);
        if (--untilHop != 0) return false;
        untilHop = hop;
        hz = estimate();
        return true;
    }
};

// Degree zero is the tonic in MIDI octave -1. All detected vocal notes are
// well above it, including the downward-third harmony.
int noteAt(int degree, int key, int scale)
{
    return key + 12 * (degree / 7) + degrees[scale][degree % 7];
}

template<size_t N>
void choices(Parameter& p, const char* const (&labels)[N])
{
    p.hints |= kParameterIsInteger;
    p.ranges.max = N - 1;
    p.enumValues.count = N;
    p.enumValues.restrictedMode = true;
    p.enumValues.values = new ParameterEnumerationValue[N];
    for (size_t i = 0; i < N; ++i) {
        p.enumValues.values[i].value = static_cast<float>(i);
        p.enumValues.values[i].label = labels[i];
    }
}

class VocalForgeHarmony final : public Plugin {
public:
    VocalForgeHarmony() : Plugin(ParameterCount, 0, 0)
    {
        prepare(getSampleRate());
        setLatency(latency);
    }

private:
    std::array<float, ParameterCount> values{{ThirdAndFifth, 0, 0, 24, -6}};
    PitchTracker tracker;
    std::vector<float> audio;
    unsigned mask = 0, write = 0, latency = 0;
    double rate = 48000, response = 0, fade = 0, wet = 0, voiced = 0;
    double period = 200, targetPeriod = 200, gain = 0.5, targetGain = 0.5;
    double secondMix = 0, leadMix = 0;
    std::array<double, 2> phase{{0.5, 0.5}}, ratio{{1, 1}}, targetRatio{{1, 1}};
    int lastDegree = -1;

    uint32_t getVersion() const override { return d_version(1, 0, 0); }

    void initParameter(uint32_t id, Parameter& p) override
    {
        static const char* names[] = {"Voice mode", "Song key", "Scale", "Pitch response", "Return trim"};
        static const char* symbols[] = {"mode", "key", "scale", "response", "trim"};
        constexpr float defaults[] = {ThirdAndFifth, 0, 0, 24, -6};
        p.name = names[id]; p.symbol = symbols[id];
        p.hints = kParameterIsAutomatable;
        p.ranges.min = 0;
        p.ranges.def = defaults[id];
        switch (id) {
        case Mode: choices(p, modes); break;
        case Key: choices(p, keys); break;
        case Scale: choices(p, scales); break;
        case Response: p.unit = "ms"; p.ranges.min = 4; p.ranges.max = 120; break;
        case Trim: p.unit = "dB"; p.ranges.min = -36; p.ranges.max = 6; break;
        }
    }

    float getParameterValue(uint32_t id) const override { return values[id]; }
    void setParameterValue(uint32_t id, float value) override
    {
        constexpr float minima[] = {0, 0, 0, 4, -36}, maxima[] = {3, 11, 1, 120, 6};
        values[id] = std::max(minima[id], std::min(maxima[id], id <= Scale ? std::round(value) : value));
        if (id == Key || id == Scale) lastDegree = -1;
        if (id == Trim) targetGain = std::pow(10.0, values[Trim] / 20.0);
        if (id == Response) response = -std::expm1(-1000.0 / (rate * values[Response]));
    }

    void prepare(double sampleRate)
    {
        rate = sampleRate;
        latency = static_cast<unsigned>(std::ceil(0.016 * rate));
        unsigned size = 2;
        while (size < 2 * latency + 4) size *= 2;
        audio.assign(size, 0);
        mask = size - 1;
        reset();
    }

    void reset()
    {
        std::fill(audio.begin(), audio.end(), 0);
        write = 0;
        tracker.reset(rate);
        phase = {{0.5, 0.5}}; ratio = targetRatio = {{1, 1}};
        period = targetPeriod = rate / 220;
        wet = voiced = 0; lastDegree = -1;
        secondMix = values[Mode] == ThirdAndFifth ? 0.5 : 0;
        leadMix = values[Mode] == TunedLead ? 1 : 0;
        fade = -std::expm1(-1.0 / (0.004 * rate));
        setParameterValue(Trim, values[Trim]); gain = targetGain;
        setParameterValue(Response, values[Response]);
    }
    void activate() override { reset(); setLatency(latency); }
    void sampleRateChanged(double newRate) override { prepare(newRate); }

    void track(double hz)
    {
        if (hz == 0) { voiced = 0; lastDegree = -1; return; }
        const int key = static_cast<int>(values[Key]), scale = static_cast<int>(values[Scale]);
        const double note = 69 + 12 * std::log2(hz / 440.0);
        const int octave = static_cast<int>(std::floor((note - key) / 12));
        int best = octave * 7;
        for (int degree = best + 1; degree <= (octave + 1) * 7; ++degree)
            if (std::abs(noteAt(degree, key, scale) - note) < std::abs(noteAt(best, key, scale) - note))
                best = degree;
        if (lastDegree >= 0 && std::abs(noteAt(lastDegree, key, scale) - note) <
                               std::abs(noteAt(best, key, scale) - note) + 0.12)
            best = lastDegree;
        const int mode = static_cast<int>(values[Mode]);
        const int first = best + (mode == TunedLead ? 0 : mode == ThirdBelow ? -2 : 2);
        targetRatio[0] = std::exp2((noteAt(first, key, scale) - note) / 12);
        targetRatio[1] = std::exp2((noteAt(best + 4, key, scale) - note) / 12);
        targetPeriod = rate / hz;
        if (lastDegree < 0 && wet < 0.01) { ratio = targetRatio; period = targetPeriod; }
        lastDegree = best;
        voiced = 1;
    }

    double read(double delay) const
    {
        const auto whole = static_cast<unsigned>(delay);
        const double frac = delay - whole;
        const double a = audio[(write - whole) & mask], b = audio[(write - whole - 1) & mask];
        return a + frac * (b - a);
    }

    double shift(int voice)
    {
        // Two overlapping reads separated by one detected vocal period.
        // Keeping the centre fixed gives unison and unvoiced lead a known delay.
        const double length = 2 * period;
        double& p = phase[voice];
        p += (1 - ratio[voice]) / length;
        p -= std::floor(p);
        const double q = p < 0.5 ? p + 0.5 : p - 0.5;
        const double blend = 1 - std::abs(2 * p - 1);
        return blend * read(latency + length * (p - 0.5)) +
               (1 - blend) * read(latency + length * (q - 0.5));
    }

    void run(const float** inputs, float** outputs, uint32_t frames) override
    {
        const int mode = static_cast<int>(values[Mode]);
        for (uint32_t i = 0; i < frames; ++i) {
            const double input = inputs[0][i];
            audio[write] = static_cast<float>(input);
            double hz;
            if (tracker.push(input, hz)) track(hz);
            wet += fade * (voiced - wet);
            period += fade * (targetPeriod - period);
            for (size_t v = 0; v < ratio.size(); ++v)
                ratio[v] += response * (targetRatio[v] - ratio[v]);
            secondMix += fade * ((mode == ThirdAndFifth ? 0.5 : 0.0) - secondMix);
            leadMix += fade * ((mode == TunedLead ? 1.0 : 0.0) - leadMix);
            const double pitched = (1 - secondMix) * shift(0) + secondMix * shift(1);
            const double signal = wet * pitched + leadMix * (1 - wet) * audio[(write - latency) & mask];
            gain += fade * (targetGain - gain);
            outputs[0][i] = static_cast<float>(signal * gain);
            write = (write + 1) & mask;
        }
    }
};
} // namespace
Plugin* createPlugin() { return new VocalForgeHarmony; }
END_NAMESPACE_DISTRHO
