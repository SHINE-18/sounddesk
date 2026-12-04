import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BREAK_IT_DEMOS,
  CONTROL_RANGES,
  INSTRUMENT_PRESETS,
  getRoomAwareHint,
  isOutsideTypicalRange,
} from '../src/audio/fxPresets.ts';

function assertInRange(value, range, label) {
  assert.ok(
    value >= range.min && value <= range.max,
    `${label}: ${value} outside [${range.min}, ${range.max}]`,
  );
}

test('all instrument FX starting-point presets stay within control ranges', () => {
  const roles = Object.keys(INSTRUMENT_PRESETS);
  assert.deepEqual(roles, ['vocal', 'acoustic', 'kick', 'snare', 'bass', 'keys']);

  for (const role of roles) {
    const p = INSTRUMENT_PRESETS[role];
    assertInRange(p.gate.thresholdDb, CONTROL_RANGES.gateThresholdDb, `${role}.gate.thresholdDb`);
    assertInRange(p.gate.rangeDb, CONTROL_RANGES.gateRangeDb, `${role}.gate.rangeDb`);
    assertInRange(p.gate.attackMs, CONTROL_RANGES.gateAttackMs, `${role}.gate.attackMs`);
    assertInRange(p.gate.releaseMs, CONTROL_RANGES.gateReleaseMs, `${role}.gate.releaseMs`);

    assertInRange(p.eq.hpfHz, CONTROL_RANGES.eqHpfHz, `${role}.eq.hpfHz`);
    assertInRange(p.eq.lowGainDb, CONTROL_RANGES.eqGainDb, `${role}.eq.lowGainDb`);
    assertInRange(p.eq.lowMidGainDb, CONTROL_RANGES.eqGainDb, `${role}.eq.lowMidGainDb`);
    assertInRange(p.eq.highMidGainDb, CONTROL_RANGES.eqGainDb, `${role}.eq.highMidGainDb`);
    assertInRange(p.eq.highGainDb, CONTROL_RANGES.eqGainDb, `${role}.eq.highGainDb`);

    assertInRange(p.comp.thresholdDb, CONTROL_RANGES.compThresholdDb, `${role}.comp.thresholdDb`);
    assertInRange(p.comp.ratio, CONTROL_RANGES.compRatio, `${role}.comp.ratio`);
    assertInRange(p.comp.attackMs, CONTROL_RANGES.compAttackMs, `${role}.comp.attackMs`);
    assertInRange(p.comp.releaseMs, CONTROL_RANGES.compReleaseMs, `${role}.comp.releaseMs`);

    assertInRange(p.sends.reverb, CONTROL_RANGES.reverbSend, `${role}.sends.reverb`);
    assertInRange(p.sends.delay, CONTROL_RANGES.delaySend, `${role}.sends.delay`);
  }
});

test('Break-It demo presets stay within valid control bounds', () => {
  assertInRange(BREAK_IT_DEMOS['gate-chop'].gate.thresholdDb, CONTROL_RANGES.gateThresholdDb, 'gate-chop.threshold');
  assertInRange(BREAK_IT_DEMOS['over-comp'].comp.ratio, CONTROL_RANGES.compRatio, 'over-comp.ratio');
  assertInRange(BREAK_IT_DEMOS['too-much-reverb'].sends.reverb, CONTROL_RANGES.reverbSend, 'too-much-reverb.reverb');
});

test('getRoomAwareHint warns on high RT60 with wet vocals and stays silent when dry', () => {
  const highWarn = getRoomAwareHint(1.8, 'vocal', 0.35);
  assert.ok(highWarn !== null);
  assert.equal(highWarn.level, 'warn');
  assert.equal(highWarn.messageKey, 'trackView.hints.highRt60LessReverb');

  const dryRoom = getRoomAwareHint(0.55, 'vocal', 0.35);
  assert.equal(dryRoom, null);

  const lowReverbInEchoeyHall = getRoomAwareHint(1.8, 'vocal', 0.08);
  assert.equal(lowReverbInEchoeyHall, null);

  const modInfo = getRoomAwareHint(1.15, 'snare', 0.4);
  assert.ok(modInfo !== null);
  assert.equal(modInfo.level, 'info');
});

test('isOutsideTypicalRange detects low, high, and in-range values', () => {
  assert.equal(isOutsideTypicalRange(100, CONTROL_RANGES.eqHpfHz), null);
  assert.equal(isOutsideTypicalRange(40, CONTROL_RANGES.eqHpfHz), 'low');
  assert.equal(isOutsideTypicalRange(250, CONTROL_RANGES.eqHpfHz), 'high');
});

