"""Check timing and chord output on the delivered Windows VST3."""

from pathlib import Path

import numpy as np
from pedalboard import load_plugin


plugin = load_plugin(str((Path(__file__).parent / "Windows-x64/VocalForgeChords.vst3").resolve()))
for rate in (44100, 48000, 96000, 192000):
    for block in (16, 64, 257, 1024):
        for offset in (0, block - 1, block):
            signal = np.zeros(block * 2 + 8, dtype=np.float32)
            signal[offset] = 0.7
            out = plugin(signal, rate, buffer_size=block)
            assert plugin.reported_latency_samples == 0
            assert np.isfinite(out).all() and not np.any(out[:offset])
            assert abs(out[offset]) > 1e-12, (rate, block, offset)

rate = 48000
noise = np.random.default_rng(5).normal(0, 0.15, rate).astype(np.float32)
for root, base in (("C", 48), ("G", 55)):
    plugin.chord_root = root
    for quality, intervals in (("Major", (0, 4, 7)), ("Minor", (0, 3, 7)),
                               ("Sus4", (0, 5, 7)), ("Power", (0, 7, 12))):
        plugin.chord_type = quality
        out = plugin(noise, rate, buffer_size=64)
        tail = out[rate // 2:]
        spectrum = abs(np.fft.rfft(tail * np.hanning(len(tail)), 2 * rate))
        for interval in intervals:
            hz = 440 * 2 ** ((base + interval - 69) / 12)
            index = round(hz * 2)
            assert spectrum[index - 2:index + 3].max() > 0.1 * spectrum.max(), (root, quality, hz)

saved = plugin.raw_state
plugin.chord_root = "C"
plugin.raw_state = saved
assert str(plugin.chord_root) == "G" and str(plugin.chord_type) == "Power"
assert not np.any(plugin(np.zeros(rate, dtype=np.float32), rate, buffer_size=64))
print("PASS: 48 same-sample impulse cases, 0 reported latency, eight chords, silence and state recall.")
