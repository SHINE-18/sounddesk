import { create } from 'zustand';
import {
  BREAK_IT_DEMOS,
  INSTRUMENT_PRESETS,
  type BreakItDemoId,
  type FxBlockId,
  type InstrumentRole,
} from '../audio/fxPresets';

export type MixerViewMode = 'console' | 'track';

export interface TrackClipState {
  startSec: number;
  offsetSec: number;
  durationSec: number;
  sourceDurationSec: number;
  peaks: number[];
}

export interface MixerTrackState {
  id: string;
  name: string;
  role: InstrumentRole;
  color: string;
  gainDb: number;
  pan: number;
  faderDb: number;
  mute: boolean;
  solo: boolean;
  clip: TrackClipState;
  fxOrder: FxBlockId[];
  chainBypass: boolean;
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
    lowHz: number;
    lowGainDb: number;
    lowMidHz: number;
    lowMidGainDb: number;
    lowMidQ: number;
    highMidHz: number;
    highMidGainDb: number;
    highMidQ: number;
    highHz: number;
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
    reverbBypass: boolean;
    delayBypass: boolean;
  };
}

function makeDefaultPeaks(seed: number): number[] {
  const peaks: number[] = [];
  let s = seed;
  for (let i = 0; i < 64; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const v = 0.25 + ((s % 1000) / 1000) * 0.65;
    peaks.push(Number(v.toFixed(2)));
  }
  return peaks;
}

function createTrackFromRole(
  id: string,
  name: string,
  role: InstrumentRole,
  color: string,
  seed: number,
): MixerTrackState {
  const preset = INSTRUMENT_PRESETS[role];
  return {
    id,
    name,
    role,
    color,
    gainDb: 0,
    pan: 0,
    faderDb: 0,
    mute: false,
    solo: false,
    clip: {
      startSec: 0,
      offsetSec: 0,
      durationSec: 10.9,
      sourceDurationSec: 10.9,
      peaks: makeDefaultPeaks(seed),
    },
    fxOrder: ['gate', 'eq', 'comp'],
    chainBypass: false,
    gate: { ...preset.gate },
    eq: { ...preset.eq, lowHz: 100, lowMidHz: 320, lowMidQ: 1.2, highMidHz: 2800, highMidQ: 1.2, highHz: 8000 },
    comp: { ...preset.comp },
    sends: {
      reverb: preset.sends.reverb,
      delay: preset.sends.delay,
      reverbBypass: false,
      delayBypass: false,
    },
  };
}

const TRACK_COLORS = ['#E09F3E', '#36B37E', '#63A8D8', '#D97757', '#A78BFA', '#F472B6'];

const INITIAL_TRACKS: MixerTrackState[] = [
  createTrackFromRole('trk-vocal', 'Lead Vocal', 'vocal', TRACK_COLORS[0], 101),
  createTrackFromRole('trk-acoustic', 'Acoustic Guitar', 'acoustic', TRACK_COLORS[1], 202),
  createTrackFromRole('trk-kick', 'Kick Drum', 'kick', TRACK_COLORS[2], 303),
  createTrackFromRole('trk-keys', 'Keys Pad', 'keys', TRACK_COLORS[3], 404),
];

export interface MixerStoreState {
  viewMode: MixerViewMode;
  selectedTrackId: string;
  tracks: MixerTrackState[];
  isPlaying: boolean;
  playheadSec: number;
  bpm: number;
  loopEnabled: boolean;
  loopStartSec: number;
  loopEndSec: number;
  zoomPxPerSec: number;

  setViewMode: (mode: MixerViewMode) => void;
  setSelectedTrackId: (id: string) => void;
  setTransport: (
    partial: Partial<
      Pick<
        MixerStoreState,
        'isPlaying' | 'playheadSec' | 'bpm' | 'loopEnabled' | 'loopStartSec' | 'loopEndSec' | 'zoomPxPerSec'
      >
    >,
  ) => void;
  updateTrack: (id: string, partial: Partial<MixerTrackState>) => void;
  updateTrackClip: (id: string, partial: Partial<TrackClipState>) => void;
  updateTrackGate: (id: string, partial: Partial<MixerTrackState['gate']>) => void;
  updateTrackEq: (id: string, partial: Partial<MixerTrackState['eq']>) => void;
  updateTrackComp: (id: string, partial: Partial<MixerTrackState['comp']>) => void;
  updateTrackSends: (id: string, partial: Partial<MixerTrackState['sends']>) => void;
  reorderTrackFx: (id: string, fromIdx: number, toIdx: number) => void;
  applyStartingPoint: (id: string, role?: InstrumentRole) => void;
  applyBreakItDemo: (id: string, demoId: BreakItDemoId) => void;
  addTrack: (role?: InstrumentRole) => void;
}

export const useMixerStore = create<MixerStoreState>((set, get) => ({
  viewMode: 'track',
  selectedTrackId: INITIAL_TRACKS[0].id,
  tracks: INITIAL_TRACKS,
  isPlaying: false,
  playheadSec: 0,
  bpm: 88,
  loopEnabled: true,
  loopStartSec: 0,
  loopEndSec: 10.9,
  zoomPxPerSec: 48,

  setViewMode: (viewMode) => set({ viewMode }),
  setSelectedTrackId: (selectedTrackId) => set({ selectedTrackId }),
  setTransport: (partial) => set((s) => ({ ...s, ...partial })),

  updateTrack: (id, partial) =>
    set((s) => ({
      tracks: s.tracks.map((t) => (t.id === id ? { ...t, ...partial } : t)),
    })),

  updateTrackClip: (id, partial) =>
    set((s) => ({
      tracks: s.tracks.map((t) =>
        t.id === id ? { ...t, clip: { ...t.clip, ...partial } } : t,
      ),
    })),

  updateTrackGate: (id, partial) =>
    set((s) => ({
      tracks: s.tracks.map((t) =>
        t.id === id ? { ...t, gate: { ...t.gate, ...partial } } : t,
      ),
    })),

  updateTrackEq: (id, partial) =>
    set((s) => ({
      tracks: s.tracks.map((t) =>
        t.id === id ? { ...t, eq: { ...t.eq, ...partial } } : t,
      ),
    })),

  updateTrackComp: (id, partial) =>
    set((s) => ({
      tracks: s.tracks.map((t) =>
        t.id === id ? { ...t, comp: { ...t.comp, ...partial } } : t,
      ),
    })),

  updateTrackSends: (id, partial) =>
    set((s) => ({
      tracks: s.tracks.map((t) =>
        t.id === id ? { ...t, sends: { ...t.sends, ...partial } } : t,
      ),
    })),

  reorderTrackFx: (id, fromIdx, toIdx) =>
    set((s) => ({
      tracks: s.tracks.map((t) => {
        if (t.id !== id) return t;
        if (
          fromIdx < 0 ||
          toIdx < 0 ||
          fromIdx >= t.fxOrder.length ||
          toIdx >= t.fxOrder.length ||
          fromIdx === toIdx
        ) {
          return t;
        }
        const next = [...t.fxOrder];
        const [moved] = next.splice(fromIdx, 1);
        next.splice(toIdx, 0, moved);
        return { ...t, fxOrder: next };
      }),
    })),

  applyStartingPoint: (id, roleOverride) =>
    set((s) => ({
      tracks: s.tracks.map((t) => {
        if (t.id !== id) return t;
        const role = roleOverride ?? t.role;
        const preset = INSTRUMENT_PRESETS[role];
        return {
          ...t,
          role,
          chainBypass: false,
          gate: { ...preset.gate },
          eq: { ...preset.eq, lowHz: 100, lowMidHz: 320, lowMidQ: 1.2, highMidHz: 2800, highMidQ: 1.2, highHz: 8000 },
          comp: { ...preset.comp },
          sends: {
            ...t.sends,
            reverb: preset.sends.reverb,
            delay: preset.sends.delay,
            reverbBypass: false,
            delayBypass: false,
          },
        };
      }),
    })),

  applyBreakItDemo: (id, demoId) =>
    set((s) => ({
      tracks: s.tracks.map((t) => {
        if (t.id !== id) return t;
        const demo = BREAK_IT_DEMOS[demoId];
        return {
          ...t,
          chainBypass: false,
          gate: demo.gate ? { ...t.gate, ...demo.gate } : t.gate,
          comp: demo.comp ? { ...t.comp, ...demo.comp } : t.comp,
          sends: demo.sends
            ? { ...t.sends, ...demo.sends, reverbBypass: false, delayBypass: false }
            : t.sends,
        };
      }),
    })),

  addTrack: (role = 'vocal') => {
    const { tracks } = get();
    if (tracks.length >= 16) return;
    const idx = tracks.length + 1;
    const id = `trk-${Date.now()}-${idx}`;
    const color = TRACK_COLORS[(idx - 1) % TRACK_COLORS.length];
    const next = createTrackFromRole(id, `Track ${idx} (${role})`, role, color, idx * 97);
    set({
      tracks: [...tracks, next],
      selectedTrackId: id,
    });
  },
}));

