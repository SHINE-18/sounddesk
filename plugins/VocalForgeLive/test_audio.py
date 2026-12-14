"""Exercise the released VST3 through an independent audio host."""

from pathlib import Path

import numpy as np
from pedalboard import load_plugin


binary = Path(__file__).parent / "Windows-x64" / "VocalForgeLive.vst3"
fx = load_plugin(str(binary.resolve()))
defaults = fx.raw_state

# Impulses on opposite sides of a block boundary catch both lookahead and
# accidental block buffering. A left-channel transient must not leak right.
for settings in ("default", "strong", "bypass"):
    fx.raw_state = defaults
    if settings == "strong":
        fx.de_esser_max_reduction_db = 12
        fx.compressor_threshold_db = -48
        fx.compressor_ratio = 10
    if settings == "bypass":
        fx.bypass = 1
    for rate in (44100, 48000, 88200, 96000, 192000):
        for block in (16, 32, 64, 128, 257, 512, 1024):
            # Hosts may deliver the restored controls on the first process call.
            # Let their 5 ms ramps settle before testing a non-default setting.
            lead_in = 0 if settings == "default" else block * int(np.ceil(0.05 * rate / block))
            for offset in (0, block - 1, block):
                offset += lead_in
                signal = np.zeros((2, lead_in + 2 * block + 8), dtype=np.float32)
                signal[0, offset] = 0.8
                signal[1, offset + 2] = -0.3
                out = fx(signal, rate, buffer_size=block)
                case = (settings, rate, block, offset)
                assert fx.reported_latency_samples == 0, case
                assert out.shape == signal.shape and np.isfinite(out).all(), case
                for ch, start in enumerate((offset, offset + 2)):
                    assert not np.any(out[ch, :start]), case
                    assert abs(out[ch, start]) > 0.01, case
                if settings == "bypass":
                    np.testing.assert_array_equal(out, signal)


def level(frequency):
    """Measure settled gain with an unequal stereo pair to check stereo linking."""
    rate = 48000
    left = 0.7 * np.sin(2 * np.pi * frequency * np.arange(rate) / rate)
    signal = np.array([left, left * 0.25], dtype=np.float32)
    out = fx(signal, rate, buffer_size=64)
    np.testing.assert_allclose(out[1], 0.25 * out[0], atol=1e-6)
    return 20 * np.log10(np.linalg.norm(out[0, -24000:]) / np.linalg.norm(signal[0, -24000:]))


fx.raw_state = defaults
fx.compressor_ratio = 1
fx.de_esser_max_reduction_db = 0
fx.low_cut_hz = 200
assert level(40) < -12 and level(1000) > -0.5

fx.low_cut_hz = 20
low_before, high_before = level(500), level(10000)
fx.de_esser_max_reduction_db = 12
assert level(10000) < high_before - 5
assert abs(level(500) - low_before) < 0.5

fx.de_esser_max_reduction_db = 0
fx.compressor_ratio = 6
fx.compressor_threshold_db = -24
compressed = level(1000)
assert compressed < -10
fx.output_trim_db = 6
assert abs(level(1000) - compressed - 6) < 0.1

saved = fx.raw_state
fx.raw_state = defaults
fx.raw_state = saved
assert abs(level(1000) - compressed - 6) < 0.1
print("PASS: 315 stereo impulse cases, zero reported latency, bypass, filters, dynamics, trim and state recall.")
