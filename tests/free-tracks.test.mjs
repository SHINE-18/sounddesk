import test from 'node:test';
import assert from 'node:assert/strict';
import { FREE_TRACKS, renderTrackChannels, encodeWavBytes } from '../src/audio/freeTracks.ts';

test('all built-in CC0 free tracks render audible stereo PCM within safe headroom and valid WAV headers', () => {
  assert.equal(FREE_TRACKS.length, 6);

  for (const track of FREE_TRACKS) {
    const sr = 22050;
    const { left, right, durationSec } = renderTrackChannels(track.id, sr);
    assert.ok(durationSec > 5, `${track.id} duration should exceed 5s`);
    assert.equal(left.length, right.length);
    assert.ok(left.length > sr * 5);

    let peak = 0;
    let rmsSum = 0;
    for (let i = 0; i < left.length; i++) {
      const l = left[i];
      const r = right[i];
      assert.ok(Number.isFinite(l) && Number.isFinite(r), `${track.id} non-finite sample at ${i}`);
      peak = Math.max(peak, Math.abs(l), Math.abs(r));
      rmsSum += l * l + r * r;
    }
    const rms = Math.sqrt(rmsSum / (left.length * 2));
    assert.ok(peak > 0.5 && peak <= 0.9, `${track.id} peak ${peak} should be normalized safely`);
    assert.ok(rms > 0.04, `${track.id} RMS ${rms} too quiet`);

    const wav = encodeWavBytes(left, right, sr);
    const ascii = (start, len) => String.fromCharCode(...wav.subarray(start, start + len));
    assert.equal(ascii(0, 4), 'RIFF');
    assert.equal(ascii(8, 4), 'WAVE');
    assert.equal(ascii(12, 4), 'fmt ');
    assert.equal(ascii(36, 4), 'data');
    assert.equal(wav.byteLength, 44 + left.length * 4);
  }
});

