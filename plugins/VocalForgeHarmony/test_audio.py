"""Test the delivered Windows VST3 in a host using tones and a synthetic vocal."""

from pathlib import Path
import math

import numpy as np
from pedalboard import load_plugin


plugin = load_plugin(str((Path(__file__).parent / "Windows-x64/VocalForgeHarmony.vst3").resolve()))
plugin.return_trim_db = 0


def frequency(note):
    return 440 * 2 ** ((note - 69) / 12)


def vowel(note, rate, seconds=0.65):
    f = frequency(note)
    t = np.arange(round(rate * seconds)) / rate
    audio = np.zeros_like(t)
    for harmonic in range(1, min(25, int(0.45 * rate / f))):
        hz = f * harmonic
        formants = 1.3 * np.exp(-((hz - 740) / 175) ** 2) + np.exp(-((hz - 1230) / 240) ** 2)
        audio += (0.8 + formants) * np.sin(2 * np.pi * hz * t) / harmonic
    return (0.4 * audio / np.max(np.abs(audio))).astype(np.float32)


def spectrum(audio, rate):
    tail = audio[-round(0.35 * rate):]
    size = 8 * len(tail)
    return np.fft.rfftfreq(size, 1 / rate), abs(np.fft.rfft(tail * np.hanning(len(tail)), size))


def check_notes(source, expected, rate=48000, block=64):
    output = plugin(vowel(source, rate), rate, buffer_size=block)
    assert np.isfinite(output).all()
    assert plugin.reported_latency_samples == math.ceil(rate * 0.016)
    bins, magnitude = spectrum(output, rate)
    for note in expected:
        target = frequency(note)
        band = np.flatnonzero((bins > target * 0.95) & (bins < target * 1.05))
        peak = band[np.argmax(magnitude[band])]
        error = abs(1200 * np.log2(bins[peak] / target))
        assert error < 16 and magnitude[peak] > 0.075 * magnitude.max(), (source, note, error)
    return bins, magnitude


# C sung 25 cents sharp should generate E and G. The return must omit the lead.
for rate in (44100, 48000, 96000, 192000):
    for block in (32, 64, 257, 1024):
        bins, mag = check_notes(60.25, (64, 67), rate, block)
        assert mag[np.abs(bins - frequency(60.25)) < 3].max() < mag.max() * 0.025

plugin.voice_mode = "Tuned lead"
for note in (38, 48, 60, 69, 79):
    check_notes(note + 0.35, (note,))
plugin.song_key = "D"
plugin.voice_mode = "Third above"
check_notes(62, (66,))  # D major gives F sharp
plugin.scale = "Natural minor"
check_notes(62, (65,))  # D minor gives F
plugin.voice_mode = "Third below"
check_notes(62, (58,))
check_notes(72, (69,))  # Cross the scale's octave boundary

silent = np.zeros(48000, dtype=np.float32)
assert np.max(abs(plugin(silent, 48000, buffer_size=64))) == 0
noise = np.random.default_rng(19).normal(0, 0.08, len(silent)).astype(np.float32)
assert np.max(abs(plugin(noise, 48000, buffer_size=64))) < 1e-5
plugin.voice_mode = "Tuned lead"
# The host compensates the advertised fixed latency. A consonant impulse must
# then line up exactly with the source, also testing the unvoiced lead path.
impulse = silent.copy()
impulse[12000] = 0.25
out = plugin(impulse, 48000, buffer_size=64)
np.testing.assert_allclose(out, impulse, atol=1e-5)
state = plugin.raw_state
plugin.voice_mode = "Third above"
plugin.raw_state = state
assert str(plugin.voice_mode) == "Tuned lead" and str(plugin.song_key) == "D"
print("PASS: harmony intervals, lead correction, wet-only output, silence, noise, latency and state recall.")
