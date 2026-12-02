import type {
  AudienceLayout,
  EventPeriod,
  NoiseZone,
  PaTopology,
  ProgramMode,
  RoomConfigState,
  RoomShape,
  RoomUnit,
  SubPlacement,
  VenueEnvironment,
  WallMaterial
} from '../store/useStationStore';

export const SPEED_OF_SOUND_M = 343.0;
export const FT_TO_M = 0.3048;

export const PROGRAM_TARGETS: Record<ProgramMode, { label: string; rt: [number, number] }> = {
  speech: { label: 'Speech / Teaching', rt: [0.6, 1.0] },
  worship: { label: 'Amplified Worship', rt: [0.8, 1.2] },
  music: { label: 'Live Music / DJ', rt: [1.0, 1.4] },
  multipurpose: { label: 'Multipurpose Event', rt: [0.7, 1.2] }
};

export const INDIA_NOISE_LIMITS: Record<NoiseZone, { label: string; day: number; night: number }> = {
  silence: { label: 'Silence zone / school / hospital', day: 50, night: 40 },
  residential: { label: 'Residential area', day: 55, night: 45 },
  commercial: { label: 'Commercial area', day: 65, night: 55 },
  industrial: { label: 'Industrial area', day: 75, night: 70 }
};

export interface MaterialAcousticProfile {
  label: string;
  alpha: [number, number, number]; // 125 Hz, 1 kHz, 4 kHz
  risk: string;
  wallColorHex: number;
  floorColorHex: number;
}

export const MATERIALS: Record<WallMaterial, MaterialAcousticProfile> = {
  bare: {
    label: 'Bare Plaster / Marble Tile / Glass',
    alpha: [0.05, 0.035, 0.045],
    risk: 'Critical flutter echo & tile harshness (2–5 kHz)',
    wallColorHex: 0x394b63,
    floorColorHex: 0x1e2b3c
  },
  partial: {
    label: 'Painted Brick + Stage Drape + Carpet Aisle',
    alpha: [0.09, 0.14, 0.19],
    risk: 'Moderate side-wall slap & 160–250 Hz mud buildup',
    wallColorHex: 0x2d3c52,
    floorColorHex: 0x16202e
  },
  wood: {
    label: 'Wood Paneling + Cushioned Chairs',
    alpha: [0.16, 0.25, 0.29],
    risk: 'Warm natural response; treat rear wall against slap',
    wallColorHex: 0x3b2d24,
    floorColorHex: 0x191d29
  },
  treated: {
    label: 'Acoustically Treated (Panels + Bass Traps)',
    alpha: [0.34, 0.56, 0.65],
    risk: 'Studio-tight direct vocal clarity',
    wallColorHex: 0x1c2836,
    floorColorHex: 0x111722
  },
  fabric: {
    label: 'Fabric Pandal / Tin Canopy + Open Sides',
    alpha: [0.12, 0.24, 0.38],
    risk: 'Wind, generator noise and sound spill dominate; anchor and weatherproof the PA',
    wallColorHex: 0x314357,
    floorColorHex: 0x20251f
  }
};

export interface CoverageSummary {
  percent: number;
  spreadDb: number;
  frontToBackDb: number;
  sampleCount: number;
  toleranceDb: number;
}

export interface SpeakerNodeSpec {
  id: string;
  kind: 'main-l' | 'main-r' | 'front-fill' | 'delay-lr' | 'sub';
  role: string;
  xM: number;
  x2M?: number;
  yM: number;
  zM: number;
  panDeg: string;
  tiltDeg: string;
  delayMs: number;
  note: string;
}

export interface RoomAnalysis {
  bassSources: BassSource[];
  Lm: number;
  Wm: number;
  Hm: number;
  stageM: number;
  Lf: number;
  Wf: number;
  Hf: number;
  stageF: number;
  shape: RoomShape;
  material: WallMaterial;
  mat: MaterialAcousticProfile;
  environment: VenueEnvironment;
  program: ProgramMode;
  audienceLayout: AudienceLayout;
  noiseZone: NoiseZone;
  eventPeriod: EventPeriod;
  boundaryLimitDbA: number;
  rtTarget: [number, number];
  reverbApplicable: boolean;
  crowd: number;
  subMode: SubPlacement;
  layers: RoomConfigState['layers'];
  volumeM3: number;
  maxSeats: number;
  seatedPeople: number;
  rt125: number;
  rt1k: number;
  rt4k: number;
  dcM: number;
  throwM: number;
  throwF: number;
  resolvedPa: Exclude<PaTopology, 'auto'>;
  autoReason: string;
  paSpecs: { name: string; hDeg: number; vDeg: number; Q: number; flyFactor: number };
  modes: { L1: number; L2: number; W1: number; W2: number; H1: number; H2: number };
  hasModeStack: boolean;
  stageH_m: number;
  earHeightM: number;
  mainXLeft: number;
  mainXRight: number;
  mainY: number;
  mainZ: number;
  downtiltDeg: number;
  toeInDeg: number;
  speakers: SpeakerNodeSpec[];
  subs: SpeakerNodeSpec[];
  fohPosM: { xM: number; yM: number };
  reflectY: number;
  secondReflectY: number;
  needsDelay: boolean;
  grade: 'ON TARGET' | 'DRY / OVER-DAMPED' | 'MODERATE REVERB' | 'HIGH ECHO RISK' | 'OPEN / FREE-FIELD';
  gradeColor: string;
  coverage: CoverageSummary;
  hasManualEdits: boolean;
  extraSpeakers: RoomConfigState['extraSpeakers'];
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function radToDeg(r: number): number {
  return (r * 180) / Math.PI;
}

export function formatLength(valFt: number, unit: RoomUnit): string {
  if (unit === 'm') return `${(valFt * FT_TO_M).toFixed(1)} m`;
  return `${Number.isInteger(valFt) ? valFt : valFt.toFixed(1)} ft`;
}

export function formatCoordM(valM: number, unit: RoomUnit): string {
  if (unit === 'm') return `${valM.toFixed(1)}m`;
  return `${(valM / FT_TO_M).toFixed(1)}ft`;
}

export function roomWidthAtY(Wm: number, Lm: number, shape: RoomShape, yM: number): number {
  const t = clamp(yM / Lm, 0, 1);
  if (shape === 'fan') {
    return Wm * (0.78 + 0.4 * t);
  }
  return Wm;
}

export function computeRoomAcoustics(room: RoomConfigState): RoomAnalysis {
  const Lf = clamp(room.lenFt || 65, 15, 250);
  const Wf = clamp(room.widFt || 38, 12, 180);
  const Hf = clamp(room.heiFt || 15, 8, 60);
  const stageF = clamp(room.stageFt || 12, 4, Lf * 0.42);

  const Lm = Lf * FT_TO_M;
  const Wm = Wf * FT_TO_M;
  const Hm = Hf * FT_TO_M;
  const stageM = stageF * FT_TO_M;

  const mat = MATERIALS[room.material] || MATERIALS.partial;
  const environment = room.environment || 'indoor';
  const program = room.program || 'worship';
  const audienceLayout = room.audienceLayout || 'seated';
  const noiseZone = room.noiseZone || 'residential';
  const eventPeriod = room.eventPeriod || 'day';
  const rtTarget = PROGRAM_TARGETS[program].rt;
  const boundaryLimitDbA = INDIA_NOISE_LIMITS[noiseZone][eventPeriod];
  const reverbApplicable = environment === 'indoor';
  const effectiveWm = room.shape === 'fan' ? Wm * 0.98 : Wm;
  const volumeM3 = Lm * effectiveWm * Hm * (room.shape === 'balcony' ? 0.97 : 1.0);

  const sFloor = Lm * effectiveWm;
  const sWalls = 2 * (Lm + effectiveWm) * Hm;
  const sTotal = sFloor * 2 + sWalls;

  const audienceAreaM2 = Math.max(8, (Lm - stageM) * effectiveWm * 0.76);
  const areaPerPerson = audienceLayout === 'standing' ? 0.45 : audienceLayout === 'mixed' ? 0.58 : 0.72;
  const maxSeats = Math.max(12, Math.round(audienceAreaM2 / areaPerPerson));
  const seatedPeople = Math.round(maxSeats * room.crowd);
  const personSabins = audienceLayout === 'standing' ? [0.22, 0.5, 0.58] : audienceLayout === 'mixed' ? [0.2, 0.47, 0.55] : [0.18, 0.44, 0.52];

  const rt60 = [0, 1, 2].map((idx) => {
    const aSurf = mat.alpha[idx] * sTotal + seatedPeople * personSabins[idx];
    const avgAlpha = clamp(aSurf / sTotal, 0.02, 0.92);
    const eyringDen = -sTotal * Math.log(1 - avgAlpha);
    const enclosedRt = (0.161 * volumeM3) / Math.max(1, eyringDen);
    const leakageFactor = environment === 'semiopen' ? 0.58 : environment === 'outdoor' ? 0.12 : 1;
    return Number((environment === 'outdoor' ? [0.18, 0.12, 0.08][idx] : enclosedRt * leakageFactor).toFixed(2));
  });

  const [rt125, rt1k, rt4k] = rt60;
  const throwM = Math.max(2.5, Lm - stageM);
  const throwF = throwM / FT_TO_M;

  let resolvedPa: Exclude<PaTopology, 'auto'>;
  let autoReason = '';
  if (room.paType === 'auto') {
    if (room.shape === 'balcony' || throwF > 88) {
      resolvedPa = 'linearray';
      autoReason = 'Long throw (>88 ft) / Balcony deck needs controlled vertical array';
    } else if (environment === 'indoor' && (rt1k > 1.48 || (room.shape === 'narrow' && throwF > 46))) {
      resolvedPa = 'column';
      autoReason = `High RT60 (${rt1k}s) / narrow hall needs vertical-steered Column Array`;
    } else if (throwF > 50) {
      resolvedPa = 'delay';
      autoReason = `Throw ${throwF.toFixed(0)} ft exceeds single point-source reach — added Delay Fill`;
    } else {
      resolvedPa = 'lr';
      autoReason = 'Direct point-source L/R covers room cleanly within Critical Distance';
    }
  } else {
    resolvedPa = room.paType;
  }

  const paTable: Record<
    Exclude<PaTopology, 'auto'>,
    { name: string; hDeg: number; vDeg: number; Q: number; flyFactor: number }
  > = {
    lr: { name: 'Point-Source L/R Mains', hDeg: 90, vDeg: 50, Q: 8, flyFactor: 0.72 },
    delay: { name: 'Point-Source L/R + Delay Ring', hDeg: 90, vDeg: 50, Q: 8, flyFactor: 0.72 },
    column: { name: 'Steerable Column Line-Source', hDeg: 110, vDeg: 22, Q: 15, flyFactor: 0.62 },
    linearray: { name: 'Flown Line Array System', hDeg: 100, vDeg: 30, Q: 18, flyFactor: 0.8 }
  };
  const defaultPaSpecs = paTable[resolvedPa];
  const paSpecs = {
    ...defaultPaSpecs,
    hDeg: clamp(room.horizontalCoverageDeg || defaultPaSpecs.hDeg, 60, 120),
    vDeg: clamp(room.verticalCoverageDeg || defaultPaSpecs.vDeg, 18, 70)
  };

  const a1k = mat.alpha[1] * sTotal + seatedPeople * personSabins[1];
  const alphaBar = clamp(a1k / sTotal, 0.02, 0.9);
  const roomConst = (sTotal * alphaBar) / (1 - alphaBar);
  const dcM = environment === 'outdoor'
    ? 45
    : clamp(0.141 * Math.sqrt(paSpecs.Q * roomConst * (environment === 'semiopen' ? 2.2 : 1)), 1.5, 45);

  const modes = {
    L1: Math.round(SPEED_OF_SOUND_M / (2 * Lm)),
    L2: Math.round(SPEED_OF_SOUND_M / Lm),
    W1: Math.round(SPEED_OF_SOUND_M / (2 * effectiveWm)),
    W2: Math.round(SPEED_OF_SOUND_M / effectiveWm),
    H1: Math.round(SPEED_OF_SOUND_M / (2 * Hm)),
    H2: Math.round(SPEED_OF_SOUND_M / Hm)
  };

  const lwRatio = Math.max(Lm, effectiveWm) / Math.min(Lm, effectiveWm);
  const hasModeStack =
    Math.abs(modes.W1 - modes.H1) / Math.max(modes.W1, modes.H1) < 0.14 ||
    Math.abs(modes.L2 - modes.W1) / Math.max(modes.L2, modes.W1) < 0.12 ||
    lwRatio < 1.15;

  const stageH_m = clamp(Hm * 0.11, 0.45, 1.05);
  const stageFrontWidth = roomWidthAtY(Wm, Lm, room.shape, stageM);

  const autoMainY = stageM + 0.35;
  const mainY = clamp(room.manual.mainYM ?? autoMainY, stageM * 0.65, Lm * 0.42);
  const widthAtMain = roomWidthAtY(Wm, Lm, room.shape, mainY);

  const autoEdgeInset = Math.max(0.75, stageFrontWidth * 0.11);
  const edgeInset = clamp(room.manual.mainEdgeInsetM ?? autoEdgeInset, 0.4, widthAtMain * 0.38);
  const mainXLeft = (Wm - widthAtMain) / 2 + edgeInset;
  const mainXRight = Wm - mainXLeft;

  const minMountZ = Math.max(stageH_m + 1.4, 2.2);
  const maxMountZ = Hm - 0.55;
  const autoMainZ =
    resolvedPa === 'column'
      ? clamp(stageH_m + 1.45, 2.2, maxMountZ)
      : clamp(Hm * paSpecs.flyFactor, Math.max(stageH_m + 1.85, 2.65), maxMountZ);
  const mainZ = clamp(room.manual.mainZM ?? autoMainZ, minMountZ, maxMountZ);

  const earHeightM = audienceLayout === 'standing' ? 1.55 : audienceLayout === 'mixed' ? 1.35 : 1.15;
  const aimTargetY = stageM + throwM * 0.72;
  const aimDistM = Math.max(2.0, aimTargetY - mainY);
  const downtiltDeg = Math.round(radToDeg(Math.atan2(mainZ - earHeightM, aimDistM)));
  const lateralAimOffset = Math.max(0, (Wm / 2 - mainXLeft) * 0.48);
  const toeInDeg = Math.round(radToDeg(Math.atan2(lateralAimOffset, aimDistM)));

  const speakers: SpeakerNodeSpec[] = [
    {
      id: 'PA-L',
      kind: 'main-l',
      role: `${paSpecs.name} (Left)`,
      xM: mainXLeft,
      yM: mainY,
      zM: mainZ,
      panDeg: `+${toeInDeg}° In`,
      tiltDeg: `−${downtiltDeg}°`,
      delayMs: 0,
      note:
        mainY < stageM - 0.1
          ? '⚠ Behind mic line! Drag PA forward of stage edge to prevent feedback.'
          : 'Ahead of stage lip (optimal Gain-Before-Feedback)'
    },
    {
      id: 'PA-R',
      kind: 'main-r',
      role: `${paSpecs.name} (Right)`,
      xM: mainXRight,
      yM: mainY,
      zM: mainZ,
      panDeg: `−${toeInDeg}° In`,
      tiltDeg: `−${downtiltDeg}°`,
      delayMs: 0,
      note: 'Symmetrical trim to Main L; HPF 85–95 Hz with Subs'
    }
  ];

  if (stageFrontWidth > 10.5 || room.shape === 'fan') {
    speakers.push({
      id: 'FF-C',
      kind: 'front-fill',
      role: 'Center Front-Fill (Apron)',
      xM: boundedRoomX(room.manual.fillXM ?? Wm/2, room.manual.fillYM ?? stageM+0.15),
      yM: clamp(room.manual.fillYM ?? stageM + 0.15, 0.5, Lm*0.5),
      zM: stageH_m + 0.25,
      panDeg: '0° C',
      tiltDeg: '−5°',
      delayMs: 3.0,
      note: 'Fills dead stereo center for front 2–3 rows (−6 dB trim)'
    });
  }

  const needsDelay = resolvedPa === 'delay' || room.shape === 'balcony' || throwM > dcM * 2.15;
  if (needsDelay) {
    const delayFrac = room.shape === 'balcony' ? 0.63 : 0.56;
    const autoDelayY = stageM + throwM * delayFrac;
    const delayY = clamp(room.manual.delayYM ?? autoDelayY, mainY + 2.5, Lm - 1.5);
    const delayWidth = roomWidthAtY(Wm, Lm, room.shape, delayY);
    const spreadFrac = clamp(room.manual.delayEdgeFrac ?? 0.22, 0.08, 0.42);
    const dXLeft = (Wm - delayWidth) / 2 + delayWidth * spreadFrac;
    const dXRight = Wm - dXLeft;
    const delayZ =
      room.shape === 'balcony'
        ? clamp(Hm * 0.4, 2.4, 4.2)
        : clamp(Hm * 0.72, 2.7, maxMountZ);

    const pathDiffM = Math.hypot(dXLeft - mainXLeft, delayY - mainY, delayZ - mainZ);
    const haasMs = Number(((pathDiffM / SPEED_OF_SOUND_M) * 1000 + 12).toFixed(1));

    speakers.push({
      id: 'DLY-L/R',
      kind: 'delay-lr',
      role: room.shape === 'balcony' ? 'Under-Balcony Fill L/R' : 'Time-Aligned Delay Fill L/R',
      xM: dXLeft,
      x2M: dXRight,
      yM: delayY,
      zM: delayZ,
      panDeg: '0° Straight',
      tiltDeg: `−${Math.min(28, downtiltDeg + 8)}°`,
      delayMs: haasMs,
      note: `Physical ${((pathDiffM / SPEED_OF_SOUND_M) * 1000).toFixed(1)} ms + 12 ms Haas Precedence`
    });
  }

  const subs: SpeakerNodeSpec[] = [];
  function boundedRoomX(x: number, y: number) {
    const width = roomWidthAtY(Wm, Lm, room.shape, clamp(y, 0, Lm));
    const edge = (Wm-width)/2 + 0.45;
    return clamp(x, edge, Wm-edge);
  }
  const clusterY = clamp(room.manual.subYM ?? stageM - (room.subMode === 'cardioid' ? 0.25 : 0.15),
    room.subMode === 'cardioid' ? 1.52 : 0.5, Lm * 0.5);
  const clusterX = boundedRoomX(room.manual.subXM ?? Wm/2, clusterY);
  if (room.subMode === 'center') {
    subs.push({
      id: 'SUB-C',
      kind: 'sub',
      role: 'Center Mono Sub Cluster',
      xM: clusterX,
      yM: clusterY,
      zM: 0,
      panDeg: 'Omni',
      tiltDeg: 'Floor',
      delayMs: 0,
      note: 'Zero Power Alley comb-filtering; Aux-fed < 90 Hz LPF'
    });
  } else if (room.subMode === 'cardioid') {
    subs.push({
      id: 'SUB-CARD',
      kind: 'sub',
      role: 'Cardioid Center Stack (Front + Rear)',
      xM: clusterX,
      yM: clusterY,
      zM: 0,
      panDeg: 'Fwd Focus',
      tiltDeg: 'Floor',
      delayMs: 3.1,
      note: 'Rear box −1.07m back, +3.1 ms delay & Ø Polarity Invert (−14 dB stage null)'
    });
  } else if (room.subMode === 'lr') {
    const y = clamp(room.manual.splitSubYM ?? stageM - 0.55, 0.5, Lm*0.5);
    const x = Math.min(Wm/2-0.45, boundedRoomX(room.manual.splitSubInsetM ?? mainXLeft, y));
    subs.push({
      id: 'SUB-L/R',
      kind: 'sub',
      role: 'Split L/R Subs (⚠ Comb Filter)',
      xM: x,
      x2M: Wm-x,
      yM: y,
      zM: 0,
      panDeg: 'L/R Split',
      tiltDeg: 'Floor',
      delayMs: 0,
      note: `Spacing ${(Wm-2*x).toFixed(1)} m · mirrored pair`
    });
  }

  const fohPosM = {
    xM: clamp(room.manual.fohXM ?? Wm / 2, 1.2, Wm - 1.2),
    yM: clamp(room.manual.fohYM ?? stageM + throwM * 0.78, stageM + 2.0, Lm - 1.0)
  };

  const reflectY = clamp(mainY + Wm * 0.45 * 0.85, stageM + 1.5, Lm - 2.0);
  const secondReflectY = clamp(reflectY + Math.max(3.5, throwM * 0.28), reflectY + 2.2, Lm - 1.5);

  let grade: RoomAnalysis['grade'] = 'ON TARGET';
  let gradeColor = '#1CE8B5';
  if (environment !== 'indoor') {
    grade = 'OPEN / FREE-FIELD';
    gradeColor = '#38BDF8';
  } else if (rt1k > rtTarget[1] + 0.45 || (throwM > dcM * 2.5 && !needsDelay)) {
    grade = 'HIGH ECHO RISK';
    gradeColor = '#FF556E';
  } else if (rt1k > rtTarget[1]) {
    grade = 'MODERATE REVERB';
    gradeColor = '#F2B233';
  } else if (rt1k < rtTarget[0] * 0.65) {
    grade = 'DRY / OVER-DAMPED';
    gradeColor = '#94A3B8';
  }

  const result: RoomAnalysis = {
    bassSources: [...subs.flatMap(s => {
      const front = { xM: s.xM, yM: s.yM, zM: 0.36, delayMs: 0, polarity: 1 };
      if (s.x2M !== undefined) return [front, { ...front, xM: s.x2M }];
      if (s.id === 'SUB-CARD') return [front, { ...front, yM: s.yM-1.07, delayMs: s.delayMs, polarity: -1 }];
      return [front];
    }), ...(room.extraSpeakers ?? []).filter(s => s.role === 'sub').map(s => ({ xM: clamp(s.xM, 0, Wm), yM: clamp(s.yM, 0, Lm), zM: 0.36, delayMs: 0, polarity: 1 }))],
    Lm,
    Wm,
    Hm,
    stageM,
    Lf,
    Wf,
    Hf,
    stageF,
    shape: room.shape,
    material: room.material,
    mat,
    environment,
    program,
    audienceLayout,
    noiseZone,
    eventPeriod,
    boundaryLimitDbA,
    rtTarget,
    reverbApplicable,
    crowd: room.crowd,
    subMode: room.subMode,
    layers: room.layers,
    volumeM3,
    maxSeats,
    seatedPeople,
    rt125,
    rt1k,
    rt4k,
    dcM,
    throwM,
    throwF,
    resolvedPa,
    autoReason,
    paSpecs,
    modes,
    hasModeStack,
    stageH_m,
    earHeightM,
    mainXLeft,
    mainXRight,
    mainY,
    mainZ,
    downtiltDeg,
    toeInDeg,
    speakers,
    subs,
    fohPosM,
    reflectY,
    secondReflectY,
    needsDelay,
    grade,
    gradeColor,
    extraSpeakers: room.extraSpeakers ?? [],
    coverage: { percent: 0, spreadDb: 0, frontToBackDb: 0, sampleCount: 0, toleranceDb: room.coverageToleranceDb || 6 },
    hasManualEdits: Object.keys(room.manual).length > 0
  };
  result.coverage = evaluateCoverage(result, room.coverageToleranceDb || 6);
  return result;
}

export interface BassSource { xM: number; yM: number; zM: number; delayMs: number; polarity: number }

export function bassPath(s: BassSource, xM: number, yM: number) {
  const distance = Math.max(0.5, Math.hypot(xM-s.xM, yM-s.yM, 1.15-s.zM));
  return { gain: s.polarity / distance, seconds: distance/SPEED_OF_SOUND_M + s.delayMs/1000 };
}

// Direct pressure relative to a single cabinet at 1 m, evaluated at listener height.
export function bassLevelDb(sources: BassSource[], xM: number, yM: number, hz = 70) {
  let real = 0, imag = 0;
  for (const s of sources) {
    const { gain, seconds } = bassPath(s, xM, yM);
    const angle = 2*Math.PI*hz*seconds;
    real += gain*Math.cos(angle);
    imag += gain*Math.sin(angle);
  }
  return 20*Math.log10(Math.max(1e-6, Math.hypot(real, imag)));
}

export function evaluatePointField(ac: RoomAnalysis, xM: number, yM: number) {
  const { dcM, mainXLeft, mainXRight, mainY, mainZ, speakers, resolvedPa } = ac;
  const dxL = xM - mainXLeft;
  const dxR = xM - mainXRight;
  const dy = yM - mainY;
  const dz = ac.earHeightM - mainZ;

  const dL = Math.hypot(dxL, dy, dz);
  const dR = Math.hypot(dxR, dy, dz);
  const nearestMain = Math.min(dL, dR);

  const toeRad = (ac.toeInDeg * Math.PI) / 180;
  const halfHoriz = (ac.paSpecs.hDeg * 0.5 * Math.PI) / 180;

  const angleL = Math.atan2(dxL, Math.max(0.2, dy)) - toeRad;
  const angleR = Math.atan2(-dxR, Math.max(0.2, dy)) - toeRad;

  const halfVert = (ac.paSpecs.vDeg * 0.5 * Math.PI) / 180;
  const aimDown = (ac.downtiltDeg * Math.PI) / 180;
  const downL = Math.atan2(mainZ - ac.earHeightM, Math.max(0.2, Math.hypot(dxL, dy)));
  const downR = Math.atan2(mainZ - ac.earHeightM, Math.max(0.2, Math.hypot(dxR, dy)));
  const verticalL = Math.exp(-Math.pow(Math.abs(downL - aimDown) / (halfVert * 0.95), 2.4));
  const verticalR = Math.exp(-Math.pow(Math.abs(downR - aimDown) / (halfVert * 0.95), 2.4));
  const attenL = verticalL * Math.exp(-Math.pow(Math.abs(angleL) / (halfHoriz * 0.95), 2.4)) / Math.max(1.5, dL);
  const attenR = verticalR * Math.exp(-Math.pow(Math.abs(angleR) / (halfHoriz * 0.95), 2.4)) / Math.max(1.5, dR);

  let directEnergy = attenL + attenR;
  if (resolvedPa === 'column' || resolvedPa === 'linearray') {
    directEnergy *= Math.pow(Math.max(1, nearestMain / 6), 0.35);
  }

  const dly = speakers.find((s) => s.kind === 'delay-lr');
  if (dly && dly.x2M !== undefined && yM > dly.yM + 0.5) {
    const ddL = Math.hypot(xM - dly.xM, yM - dly.yM, ac.earHeightM - dly.zM);
    const ddR = Math.hypot(xM - dly.x2M, yM - dly.yM, ac.earHeightM - dly.zM);
    directEnergy += 0.55 / Math.max(1.8, Math.min(ddL, ddR));
  }

  const fill = speakers.find(s => s.kind === 'front-fill');
  if (fill && yM >= fill.yM) {
    const angle = Math.atan2(xM-fill.xM, yM-fill.yM);
    directEnergy += 0.5 * Math.exp(-((angle / (50*Math.PI/180)) ** 2)) /
      Math.max(1, Math.hypot(xM-fill.xM, yM-fill.yM, ac.earHeightM-fill.zM));
  }
  for (const extra of ac.extraSpeakers) {
    if (extra.role !== 'fill' || yM < extra.yM) continue;
    const angle = Math.atan2(xM - extra.xM, yM - extra.yM);
    directEnergy += 0.5 * Math.exp(-((angle / (50 * Math.PI / 180)) ** 2)) /
      Math.max(1, Math.hypot(xM - extra.xM, yM - extra.yM, ac.earHeightM - 1));
  }

  const clarityScore = clamp((dcM * 1.45) / Math.max(1.5, nearestMain), 0.15, 1.25);
  return { directEnergy, clarityScore, nearestMain };
}

export function evaluateCoverage(ac: RoomAnalysis, toleranceDb = 6): CoverageSummary {
  const points: { level: number; y: number }[] = [];
  const rows = 14;
  const columns = 11;
  const audienceStart = ac.stageM + Math.max(1.2, ac.throwM * 0.05);
  const audienceEnd = ac.Lm - Math.max(0.8, ac.throwM * 0.03);

  for (let row = 0; row < rows; row++) {
    const y = audienceStart + ((audienceEnd - audienceStart) * row) / Math.max(1, rows - 1);
    const width = roomWidthAtY(ac.Wm, ac.Lm, ac.shape, y);
    const left = (ac.Wm - width) / 2 + width * 0.08;
    const right = (ac.Wm + width) / 2 - width * 0.08;
    for (let column = 0; column < columns; column++) {
      const x = left + ((right - left) * column) / Math.max(1, columns - 1);
      const field = evaluatePointField(ac, x, y);
      const level = 20 * Math.log10(Math.max(1e-7, field.directEnergy));
      points.push({ level, y });
    }
  }

  const sorted = points.map((point) => point.level).sort((a, b) => a - b);
  const pick = (ratio: number) => sorted[Math.round((sorted.length - 1) * ratio)] ?? 0;
  const p10 = pick(0.1);
  const median = pick(0.5);
  const p90 = pick(0.9);
  const halfWindow = Math.max(1.5, toleranceDb / 2);
  const covered = points.filter((point) => Math.abs(point.level - median) <= halfWindow).length;
  const splitY = audienceStart + (audienceEnd - audienceStart) * 0.5;
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
  const front = mean(points.filter((point) => point.y <= splitY).map((point) => point.level));
  const rear = mean(points.filter((point) => point.y > splitY).map((point) => point.level));

  return {
    percent: Math.round((covered / Math.max(1, points.length)) * 100),
    spreadDb: Number((p90 - p10).toFixed(1)),
    frontToBackDb: Number((rear - front).toFixed(1)),
    sampleCount: points.length,
    toleranceDb
  };
}

