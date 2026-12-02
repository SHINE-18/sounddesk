import test from 'node:test';
import assert from 'node:assert/strict';
import { mixerSpec, SANDBOX_PRESETS } from '../src/audio/mixerPresets.ts';

test('all six starter fixes preserve the source settings and initialize independent eight-band runtimes', () => {
  assert.equal(Object.keys(SANDBOX_PRESETS).length, 6);
  for (const preset of Object.values(SANDBOX_PRESETS)) {
    const spec = mixerSpec(preset);
    assert.equal(spec.length, 8);
    for (const [i, band] of spec.entries()) {
      assert.ok(band.frequency >= 20 && band.frequency <= 20000 && band.Q > 0);
      assert.ok(Math.abs(band.gain) <= 15);
      assert.equal(band.type, ['lowshelf12','peaking12','peaking12','peaking12','highshelf12','noop','noop','noop'][i]);
      if (preset.eq[i]) {
        assert.equal(band.frequency,preset.eq[i].freq);
        assert.equal(band.gain,preset.eq[i].gain);
      }
    }
    spec[0].gain = 100;
    assert.equal(mixerSpec(preset)[0].gain, preset.eq[0].gain);
  }
});

