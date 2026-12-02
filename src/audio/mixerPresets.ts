import type { WEQ8Spec, WEQ8Filter } from "weq8/spec";

export interface SandboxPreset {
  eq: { freq: number; gain: number }[];
  comp: {
    thresh: number;
    ratio: number;
    attack: number;
    release: number;
    knee: number;
    makeup: number;
  };
}

export const SANDBOX_PRESETS: Record<string, SandboxPreset> = {
  flat: {
    eq: [
      { freq: 80, gain: 0 },
      { freq: 250, gain: 0 },
      { freq: 1000, gain: 0 },
      { freq: 4000, gain: 0 },
      { freq: 12000, gain: 0 }
    ],
    comp: { thresh: -24, ratio: 4, attack: 10, release: 100, knee: 10, makeup: 0 }
  },
  vocal: {
    eq: [
      { freq: 80, gain: -3.0 },
      { freq: 300, gain: -2.5 },
      { freq: 1200, gain: 1.0 },
      { freq: 3800, gain: 3.5 },
      { freq: 12000, gain: 2.0 }
    ],
    comp: { thresh: -18, ratio: 3.5, attack: 12, release: 90, knee: 12, makeup: 2.5 }
  },
  muddy: {
    eq: [
      { freq: 80, gain: -5.0 },
      { freq: 250, gain: -4.5 },
      { freq: 1000, gain: 0 },
      { freq: 3500, gain: 2.0 },
      { freq: 12000, gain: 1.0 }
    ],
    comp: { thresh: -20, ratio: 2.5, attack: 20, release: 140, knee: 15, makeup: 1.5 }
  },
  acoustic: {
    eq: [
      { freq: 80, gain: -4.0 },
      { freq: 200, gain: -2.0 },
      { freq: 1000, gain: 0 },
      { freq: 4800, gain: 3.0 },
      { freq: 12000, gain: 2.5 }
    ],
    comp: { thresh: -22, ratio: 3.0, attack: 15, release: 100, knee: 10, makeup: 2.0 }
  },
  kick: {
    eq: [
      { freq: 60, gain: 4.0 },
      { freq: 300, gain: -5.0 },
      { freq: 800, gain: -2.5 },
      { freq: 4000, gain: 3.0 },
      { freq: 12000, gain: -2.0 }
    ],
    comp: { thresh: -15, ratio: 4.5, attack: 5, release: 60, knee: 8, makeup: 3.0 }
  },
  pastor: {
    eq: [
      { freq: 80, gain: -4.5 },
      { freq: 250, gain: -2.0 },
      { freq: 1400, gain: 2.0 },
      { freq: 3200, gain: 3.0 },
      { freq: 10000, gain: 1.5 }
    ],
    comp: { thresh: -19, ratio: 3.0, attack: 8, release: 120, knee: 12, makeup: 2.0 }
  }
};

export function mixerSpec(preset: SandboxPreset): WEQ8Spec {
  const band = (i: number): WEQ8Filter => {
    const old = preset.eq[i];
    if (!old) return { type: 'noop', frequency: [150, 1600, 6500][i-5], gain: 0, Q: 1, bypass: false };
    return { type: i === 0 ? 'lowshelf12' : i === 4 ? 'highshelf12' : 'peaking12',
      frequency: old.freq, gain: old.gain, Q: 1.2, bypass: false };
  };
  return [band(0), band(1), band(2), band(3), band(4), band(5), band(6), band(7)];
}
