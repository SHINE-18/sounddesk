/**
 * Live-sound FX starting-point presets, typical-range zones, "Break it" demos,
 * and room-aware reverb hint logic.
 * Pure data & functions — safe to import in Node unit tests.
 */

export type InstrumentRole = 'vocal' | 'acoustic' | 'kick' | 'snare' | 'bass' | 'keys';
export type FxBlockId = 'gate' | 'eq' | 'comp';

export interface ControlRange {
  min: number;
  max: number;
  step: number;
  typicalMin: number;
  typicalMax: number;
  unit: string;
}

export const CONTROL_RANGES = {
  gateThresholdDb: { min: -60, max: 0, step: 1, typicalMin: -42, typicalMax: -22, unit: 'dB' },
  gateRangeDb: { min: -60, max: 0, step: 1, typicalMin: -40, typicalMax: -15, unit: 'dB' },
  gateAttackMs: { min: 0.5, max: 50, step: 0.5, typicalMin: 1, typicalMax: 10, unit: 'ms' },
  gateReleaseMs: { min: 20, max: 500, step: 5, typicalMin: 60, typicalMax: 220, unit: 'ms' },

  eqHpfHz: { min: 20, max: 400, step: 5, typicalMin: 80, typicalMax: 120, unit: 'Hz' },
  eqGainDb: { min: -12, max: 12, step: 0.5, typicalMin: -5, typicalMax: 4, unit: 'dB' },

  compThresholdDb: { min: -40, max: 0, step: 1, typicalMin: -24, typicalMax: -12, unit: 'dB' },
  compRatio: { min: 1, max: 20, step: 0.5, typicalMin: 3, typicalMax: 4, unit: ':1' },
  compAttackMs: { min: 1, max: 100, step: 1, typicalMin: 10, typicalMax: 20, unit: 'ms' },
  compReleaseMs: { min: 20, max: 600, step: 10, typicalMin: 100, typicalMax: 200, unit: 'ms' },

  reverbSend: { min: 0, max: 1, step: 0.02, typicalMin: 0.05, typicalMax: 0.3, unit: '%' },
  delaySend: { min: 0, max: 1, step: 0.02, typicalMin: 0, typicalMax: 0.25, unit: '%' },
} as const satisfies Record<string, ControlRange>;

export interface InstrumentFxPreset {
  role: InstrumentRole;
  gate: {
    bypass: boolean;
    thresholdDb: number;
    rangeDb: number;
    attackMs: number;
    releaseMs: number;
  };
  eq: {
    bypass: boolean;
    hpfHz: number;
    lowGainDb: number;
    lowMidGainDb: number;
    highMidGainDb: number;
    highGainDb: number;
  };
  comp: {
    bypass: boolean;
    thresholdDb: number;
    ratio: number;
    attackMs: number;
    releaseMs: number;
  };
  sends: {
    reverb: number;
    delay: number;
  };
}

export const INSTRUMENT_PRESETS: Record<InstrumentRole, InstrumentFxPreset> = {
  vocal: {
    role: 'vocal',
    gate: { bypass: true, thresholdDb: -38, rangeDb: -20, attackMs: 3, releaseMs: 140 },
    eq: { bypass: false, hpfHz: 100, lowGainDb: -2, lowMidGainDb: -3, highMidGainDb: 2.5, highGainDb: 1.5 },
    comp: { bypass: false, thresholdDb: -18, ratio: 3.5, attackMs: 15, releaseMs: 150 },
    sends: { reverb: 0.18, delay: 0.12 },
  },
  acoustic: {
    role: 'acoustic',
    gate: { bypass: true, thresholdDb: -40, rangeDb: -18, attackMs: 5, releaseMs: 180 },
    eq: { bypass: false, hpfHz: 90, lowGainDb: -1.5, lowMidGainDb: -2.5, highMidGainDb: 2, highGainDb: 2 },
    comp: { bypass: false, thresholdDb: -16, ratio: 3, attackMs: 18, releaseMs: 160 },
    sends: { reverb: 0.15, delay: 0.06 },
  },
  kick: {
    role: 'kick',
    gate: { bypass: false, thresholdDb: -28, rangeDb: -30, attackMs: 1, releaseMs: 110 },
    eq: { bypass: false, hpfHz: 35, lowGainDb: 3, lowMidGainDb: -4, highMidGainDb: 2, highGainDb: 0 },
    comp: { bypass: false, thresholdDb: -16, ratio: 4, attackMs: 12, releaseMs: 100 },
    sends: { reverb: 0, delay: 0 },
  },
  snare: {
    role: 'snare',
    gate: { bypass: false, thresholdDb: -30, rangeDb: -24, attackMs: 1.5, releaseMs: 130 },
    eq: { bypass: false, hpfHz: 100, lowGainDb: 0, lowMidGainDb: -2.5, highMidGainDb: 3, highGainDb: 1.5 },
    comp: { bypass: false, thresholdDb: -16, ratio: 4, attackMs: 10, releaseMs: 120 },
    sends: { reverb: 0.22, delay: 0 },
  },
  bass: {
    role: 'bass',
    gate: { bypass: true, thresholdDb: -42, rangeDb: -20, attackMs: 4, releaseMs: 180 },
    eq: { bypass: false, hpfHz: 40, lowGainDb: 2, lowMidGainDb: -2, highMidGainDb: 1, highGainDb: -1 },
    comp: { bypass: false, thresholdDb: -18, ratio: 4, attackMs: 14, releaseMs: 140 },
    sends: { reverb: 0, delay: 0 },
  },
  keys: {
    role: 'keys',
    gate: { bypass: true, thresholdDb: -42, rangeDb: -18, attackMs: 5, releaseMs: 200 },
    eq: { bypass: false, hpfHz: 85, lowGainDb: -1, lowMidGainDb: -2, highMidGainDb: 1, highGainDb: 1.5 },
    comp: { bypass: false, thresholdDb: -16, ratio: 3, attackMs: 20, releaseMs: 180 },
    sends: { reverb: 0.2, delay: 0.1 },
  },
};

export type BreakItDemoId = 'gate-chop' | 'over-comp' | 'too-much-reverb';

export const BREAK_IT_DEMOS: Record<
  BreakItDemoId,
  {
    gate?: Partial<InstrumentFxPreset['gate']>;
    comp?: Partial<InstrumentFxPreset['comp']>;
    sends?: Partial<InstrumentFxPreset['sends']>;
  }
> = {
  'gate-chop': {
    gate: { bypass: false, thresholdDb: -12, rangeDb: -50, attackMs: 1, releaseMs: 25 },
  },
  'over-comp': {
    comp: { bypass: false, thresholdDb: -36, ratio: 16, attackMs: 1, releaseMs: 450 },
  },
  'too-much-reverb': {
    sends: { reverb: 0.85, delay: 0.65 },
  },
};

export function isOutsideTypicalRange(value: number, range: ControlRange): 'low' | 'high' | null {
  if (value < range.typicalMin) return 'low';
  if (value > range.typicalMax) return 'high';
  return null;
}

export interface RoomAwareHint {
  level: 'warn' | 'info';
  messageKey: 'trackView.hints.highRt60LessReverb' | 'trackView.hints.mediumRt60ModerateReverb';
  suggestedMaxReverb: number;
}

/**
 * Evaluates room RT60 and current track reverb send to provide a room-aware coaching hint.
 */
export function getRoomAwareHint(
  rt60Sec: number,
  role: InstrumentRole,
  reverbSend: number,
): RoomAwareHint | null {
  if (!Number.isFinite(rt60Sec) || rt60Sec <= 0) return null;
  if (rt60Sec >= 1.4 && reverbSend > 0.18 && (role === 'vocal' || role === 'acoustic' || role === 'keys')) {
    return {
      level: 'warn',
      messageKey: 'trackView.hints.highRt60LessReverb',
      suggestedMaxReverb: 0.12,
    };
  }
  if (rt60Sec >= 1.0 && rt60Sec < 1.4 && reverbSend > 0.3) {
    return {
      level: 'info',
      messageKey: 'trackView.hints.mediumRt60ModerateReverb',
      suggestedMaxReverb: 0.22,
    };
  }
  return null;
}

