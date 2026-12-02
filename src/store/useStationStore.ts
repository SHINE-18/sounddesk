import { create } from 'zustand';

const ROOM_STORAGE_KEY = 'sounddesk.room.v1';

export type SkillTier = 'beginner' | 'intermediate' | 'pro';
export type StationModuleId = 'track-mixer' | 'instruments' | 'pivots' | 'reference' | 'acoustics' | 'playbook';
export type MixMode = 'worst' | 'raw' | 'pro' | 'custom';
export type RefMixMode = 'pro' | 'muddy' | 'harsh' | 'boomy';

export type RoomUnit = 'ft' | 'm';
export type CadViewMode = 'plan' | 'side' | '3d';
export type RoomShape = 'rect' | 'fan' | 'narrow' | 'balcony';
export type WallMaterial = 'bare' | 'partial' | 'wood' | 'treated' | 'fabric';
export type PaTopology = 'auto' | 'lr' | 'delay' | 'column' | 'linearray';
export type SubPlacement = 'center' | 'lr' | 'cardioid' | 'none';
export type CameraPreset3D = 'orbit' | 'foh' | 'stage' | 'top' | 'side';
export type RoomPresetId = 'small' | 'medium' | 'building' | 'school' | 'banquet' | 'pandal' | 'large' | 'echo';
export type VenueEnvironment = 'indoor' | 'semiopen' | 'outdoor';
export type ProgramMode = 'speech' | 'worship' | 'music' | 'multipurpose';
export type AudienceLayout = 'seated' | 'standing' | 'mixed';
export type NoiseZone = 'silence' | 'residential' | 'commercial' | 'industrial';
export type EventPeriod = 'day' | 'night';
export interface ExtraSpeaker { id: string; role: 'monitor' | 'fill' | 'sub'; model: string; xM: number; yM: number; }

export interface RoomManualOffsets {
  mainEdgeInsetM?: number;
  mainYM?: number;
  mainZM?: number;
  delayYM?: number;
  delayEdgeFrac?: number;
  subXM?: number;
  subYM?: number;
  splitSubInsetM?: number;
  splitSubYM?: number;
  fillXM?: number;
  fillYM?: number;
  fohXM?: number;
  fohYM?: number;
}

export interface RoomConfigState {
  unit: RoomUnit;
  view: CadViewMode;
  activePreset: RoomPresetId | null;
  lenFt: number;
  widFt: number;
  heiFt: number;
  stageFt: number;
  shape: RoomShape;
  material: WallMaterial;
  environment: VenueEnvironment;
  program: ProgramMode;
  audienceLayout: AudienceLayout;
  crowd: number;
  noiseZone: NoiseZone;
  eventPeriod: EventPeriod;
  horizontalCoverageDeg: number;
  verticalCoverageDeg: number;
  coverageToleranceDb: number;
  paType: PaTopology;
  subMode: SubPlacement;
  layers: {
    cones: boolean;
    spl: boolean;
    bass: boolean;
    rays: boolean;
    dims: boolean;
  };
  lockSymmetry: boolean;
  cameraPreset3D: CameraPreset3D;
  manual: RoomManualOffsets;
  extraSpeakers: ExtraSpeaker[];
  floorNumber: number;
  beamCount: number;
  beamDepthM: number;
  columnPairs: number;
  columnInsetM: number;
}

export interface StationState {
  tier: SkillTier;
  activeInstId: string;
  instMode: MixMode;
  activePivotFreq: number;
  quizScore: number;
  quizAttempts: number;
  quizStreak: number;
  refMode: RefMixMode;
  room: RoomConfigState;

  setTier: (tier: SkillTier) => void;
  setActiveInstId: (id: string) => void;
  setInstMode: (mode: MixMode) => void;
  setActivePivotFreq: (freq: number) => void;
  recordQuizAnswer: (correct: boolean) => void;
  setRefMode: (mode: RefMixMode) => void;

  updateRoom: (partial: Partial<RoomConfigState>) => void;
  updateRoomLayer: (key: keyof RoomConfigState['layers'], value: boolean) => void;
  updateRoomManual: (partial: Partial<RoomManualOffsets>) => void;
  resetRoomManual: () => void;
  applyRoomPreset: (key: RoomPresetId) => void;
}

export const ROOM_PRESETS: Record<
  RoomPresetId,
  {
    name: string;
    subtitle: string;
    lenFt: number;
    widFt: number;
    heiFt: number;
    stageFt: number;
    shape: RoomShape;
    material: WallMaterial;
    environment: VenueEnvironment;
    program: ProgramMode;
    audienceLayout: AudienceLayout;
    crowd: number;
    noiseZone: NoiseZone;
    eventPeriod: EventPeriod;
    horizontalCoverageDeg: number;
    verticalCoverageDeg: number;
    coverageToleranceDb: number;
    paType: PaTopology;
    subMode: SubPlacement;
  }
> = {
  small: {
    name: 'Rural Prayer Hall',
    subtitle: '42×26×11 ft · RCC/tile',
    lenFt: 42,
    widFt: 26,
    heiFt: 11,
    stageFt: 8,
    shape: 'rect',
    material: 'partial',
    environment: 'indoor',
    program: 'speech',
    audienceLayout: 'mixed',
    crowd: 0.9,
    noiseZone: 'residential',
    eventPeriod: 'day',
    horizontalCoverageDeg: 100,
    verticalCoverageDeg: 50,
    coverageToleranceDb: 6,
    paType: 'auto',
    subMode: 'center'
  },
  medium: {
    name: 'Urban Worship Hall',
    subtitle: '65×38×15 ft · amplified',
    lenFt: 65,
    widFt: 38,
    heiFt: 15,
    stageFt: 12,
    shape: 'rect',
    material: 'partial',
    environment: 'indoor',
    program: 'worship',
    audienceLayout: 'mixed',
    crowd: 0.9,
    noiseZone: 'residential',
    eventPeriod: 'day',
    horizontalCoverageDeg: 90,
    verticalCoverageDeg: 50,
    coverageToleranceDb: 6,
    paType: 'auto',
    subMode: 'center'
  },
  building: {
    name: 'Upper-Floor Worship Hall', subtitle: '60×40×10 ft · commercial building',
    lenFt: 60, widFt: 40, heiFt: 10, stageFt: 8, shape: 'rect', material: 'bare',
    environment: 'indoor', program: 'worship', audienceLayout: 'mixed', crowd: 0.8,
    noiseZone: 'commercial', eventPeriod: 'day', horizontalCoverageDeg: 90,
    verticalCoverageDeg: 50, coverageToleranceDb: 6, paType: 'lr', subMode: 'center'
  },
  school: {
    name: 'School Auditorium',
    subtitle: '80×50×18 ft · speech first',
    lenFt: 80,
    widFt: 50,
    heiFt: 18,
    stageFt: 14,
    shape: 'rect',
    material: 'wood',
    environment: 'indoor',
    program: 'speech',
    audienceLayout: 'seated',
    crowd: 0.75,
    noiseZone: 'silence',
    eventPeriod: 'day',
    horizontalCoverageDeg: 90,
    verticalCoverageDeg: 50,
    coverageToleranceDb: 6,
    paType: 'delay',
    subMode: 'none'
  },
  banquet: {
    name: 'Wedding / Banquet',
    subtitle: '100×60×16 ft · hard floor',
    lenFt: 100,
    widFt: 60,
    heiFt: 16,
    stageFt: 16,
    shape: 'rect',
    material: 'bare',
    environment: 'indoor',
    program: 'music',
    audienceLayout: 'mixed',
    crowd: 0.7,
    noiseZone: 'commercial',
    eventPeriod: 'night',
    horizontalCoverageDeg: 90,
    verticalCoverageDeg: 50,
    coverageToleranceDb: 6,
    paType: 'delay',
    subMode: 'cardioid'
  },
  pandal: {
    name: 'Outdoor Pandal',
    subtitle: '130×75×20 ft · open sides',
    lenFt: 130,
    widFt: 75,
    heiFt: 20,
    stageFt: 18,
    shape: 'rect',
    material: 'fabric',
    environment: 'semiopen',
    program: 'multipurpose',
    audienceLayout: 'standing',
    crowd: 0.8,
    noiseZone: 'residential',
    eventPeriod: 'night',
    horizontalCoverageDeg: 90,
    verticalCoverageDeg: 40,
    coverageToleranceDb: 6,
    paType: 'delay',
    subMode: 'cardioid'
  },
  large: {
    name: 'Large + Balcony',
    subtitle: '110×62×26 ft · auditorium',
    lenFt: 110,
    widFt: 62,
    heiFt: 26,
    stageFt: 18,
    shape: 'balcony',
    material: 'wood',
    environment: 'indoor',
    program: 'multipurpose',
    audienceLayout: 'seated',
    crowd: 0.9,
    noiseZone: 'commercial',
    eventPeriod: 'day',
    horizontalCoverageDeg: 100,
    verticalCoverageDeg: 30,
    coverageToleranceDb: 6,
    paType: 'auto',
    subMode: 'cardioid'
  },
  echo: {
    name: 'Marble / RCC Echo Hall',
    subtitle: '75×35×18 ft · reflective',
    lenFt: 75,
    widFt: 35,
    heiFt: 18,
    stageFt: 12,
    shape: 'narrow',
    material: 'bare',
    environment: 'indoor',
    program: 'speech',
    audienceLayout: 'seated',
    crowd: 0.5,
    noiseZone: 'residential',
    eventPeriod: 'day',
    horizontalCoverageDeg: 110,
    verticalCoverageDeg: 22,
    coverageToleranceDb: 6,
    paType: 'column',
    subMode: 'cardioid'
  }
};

const DEFAULT_ROOM_STATE: RoomConfigState = {
  unit: 'ft',
  view: 'plan',
  activePreset: 'medium',
  lenFt: 65,
  widFt: 38,
  heiFt: 15,
  stageFt: 12,
  shape: 'rect',
  material: 'partial',
  environment: 'indoor',
  program: 'worship',
  audienceLayout: 'mixed',
  crowd: 0.9,
  noiseZone: 'residential',
  eventPeriod: 'day',
  horizontalCoverageDeg: 90,
  verticalCoverageDeg: 50,
  coverageToleranceDb: 6,
  paType: 'auto',
  subMode: 'center',
  layers: { cones: true, spl: true, bass: true, rays: true, dims: true },
  lockSymmetry: true,
  cameraPreset3D: 'orbit',
  manual: {},
  extraSpeakers: [],
  floorNumber: 0,
  beamCount: 0,
  beamDepthM: 0.45,
  columnPairs: 0,
  columnInsetM: 0.6,
};

function readSavedRoom(): RoomConfigState {
  if (typeof window === 'undefined') return DEFAULT_ROOM_STATE;
  try {
    const raw = window.localStorage.getItem(ROOM_STORAGE_KEY);
    if (!raw) return DEFAULT_ROOM_STATE;
    const parsed = JSON.parse(raw) as Partial<RoomConfigState> | null;
    if (!parsed || typeof parsed !== 'object') return DEFAULT_ROOM_STATE;
    return {
      ...DEFAULT_ROOM_STATE,
      ...parsed,
      layers: {
        ...DEFAULT_ROOM_STATE.layers,
        ...(parsed.layers && typeof parsed.layers === 'object' ? parsed.layers : {}),
      },
      manual:
        parsed.manual && typeof parsed.manual === 'object' ? parsed.manual : {},
      extraSpeakers: Array.isArray(parsed.extraSpeakers)
        ? parsed.extraSpeakers
        : [],
    };
  } catch {
    return DEFAULT_ROOM_STATE;
  }
}

function saveRoomSafe(room: RoomConfigState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ROOM_STORAGE_KEY, JSON.stringify(room));
  } catch {
    // Ignore storage unavailability cleanly.
  }
}

export const useStationStore = create<StationState>((set, get) => {
  const persistRoom = () => saveRoomSafe(get().room);
  return {
    tier: 'beginner',
    activeInstId: 'vocal',
    instMode: 'pro',
    activePivotFreq: 200,
    quizScore: 0,
    quizAttempts: 0,
    quizStreak: 0,
    refMode: 'pro',

    room: readSavedRoom(),

    setTier: (tier) => set({ tier }),
    setActiveInstId: (activeInstId) => set({ activeInstId }),
    setInstMode: (instMode) => set({ instMode }),
    setActivePivotFreq: (activePivotFreq) => set({ activePivotFreq }),
    recordQuizAnswer: (correct) =>
      set((s) => ({
        quizAttempts: s.quizAttempts + 1,
        quizScore: s.quizScore + (correct ? 1 : 0),
        quizStreak: correct ? s.quizStreak + 1 : 0,
      })),
    setRefMode: (refMode) => set({ refMode }),

    updateRoom: (partial) => {
      set((s) => ({
        room: { ...s.room, ...partial },
      }));
      persistRoom();
    },

    updateRoomLayer: (key, value) => {
      set((s) => ({
        room: {
          ...s.room,
          layers: { ...s.room.layers, [key]: value },
        },
      }));
      persistRoom();
    },

    updateRoomManual: (partial) => {
      set((s) => ({
        room: {
          ...s.room,
          manual: { ...s.room.manual, ...partial },
        },
      }));
      persistRoom();
    },

    resetRoomManual: () => {
      set((s) => ({
        room: { ...s.room, manual: {} },
      }));
      persistRoom();
    },

    applyRoomPreset: (key) => {
      const p = ROOM_PRESETS[key];
      set((s) => ({
        room: {
          ...s.room,
          activePreset: key,
          lenFt: p.lenFt,
          widFt: p.widFt,
          heiFt: p.heiFt,
          stageFt: p.stageFt,
          shape: p.shape,
          material: p.material,
          environment: p.environment,
          program: p.program,
          audienceLayout: p.audienceLayout,
          crowd: p.crowd,
          noiseZone: p.noiseZone,
          eventPeriod: p.eventPeriod,
          horizontalCoverageDeg: p.horizontalCoverageDeg,
          verticalCoverageDeg: p.verticalCoverageDeg,
          coverageToleranceDb: p.coverageToleranceDb,
          paType: p.paType,
          subMode: p.subMode,
          floorNumber: key === 'building' ? 3 : 0,
          beamCount: key === 'building' ? 3 : 0,
          beamDepthM: 0.45,
          columnPairs: key === 'building' ? 2 : 0,
          columnInsetM: 0.6,
          manual: {},
        },
      }));
      persistRoom();
    },
  };
});

