export interface FreeTrackInfo {
  id: string;
  title: string;
  subtitle: string;
  bpm: number;
  bars: number;
  durationSec: number;
  license: string;
  focusTag: string;
  mixTip: string;
  suggestedPresetKey: string;
  filename: string;
}

export const FREE_TRACKS: FreeTrackInfo[] = [
  {
    id: 'worship-raw-band',
    title: 'Graceful Horizon (Raw Band)',
    subtitle: 'Full kit, bass, acoustic guitar & pad with room mud',
    bpm: 88,
    bars: 4,
    durationSec: (60 / 88) * 16,
    license: 'CC0 Free',
    focusTag: '250 Hz Mud & Bus Comp',
    mixTip: 'Cut Low Shelf 80 Hz (-3.5 dB) and Low Mid 250 Hz (-4 dB), then glue with 4:1 comp (~12 ms attack).',
    suggestedPresetKey: 'muddy',
    filename: 'SoundDesk-Graceful-Horizon-Raw-88bpm.wav'
  },
  {
    id: 'calvary-pro-ref',
    title: 'Calvary Morning (Balanced Ref)',
    subtitle: 'Sub-clean bass, warm Rhodes chords & crisp percussion',
    bpm: 76,
    bars: 4,
    durationSec: (60 / 76) * 16,
    license: 'CC0 Free',
    focusTag: 'Calibrated Reference',
    mixTip: 'Use with A/B Bypass to benchmark balanced low-end weight and smooth 4–10 kHz top-end sheen.',
    suggestedPresetKey: 'flat',
    filename: 'SoundDesk-Calvary-Morning-Ref-76bpm.wav'
  },
  {
    id: 'sunday-acoustic-set',
    title: 'Sunday Acoustic (Fingerstyle)',
    subtitle: 'Plucked acoustic guitar, felt keys & brushed shaker',
    bpm: 92,
    bars: 4,
    durationSec: (60 / 92) * 16,
    license: 'CC0 Free',
    focusTag: '185 Hz Body & Air',
    mixTip: 'Attenuate acoustic body bloom near 190 Hz (-2.5 dB) and gently lift High Mid 4.8 kHz (+2.5 dB) for finger clarity.',
    suggestedPresetKey: 'acoustic',
    filename: 'SoundDesk-Sunday-Acoustic-92bpm.wav'
  },
  {
    id: 'overdrive-edge',
    title: 'Awakening Drive (Harsh 3.2kHz)',
    subtitle: 'Driving kick/bass, crunched rhythm guitar & bright tops',
    bpm: 116,
    bars: 4,
    durationSec: (60 / 116) * 16,
    license: 'CC0 Free',
    focusTag: '3.2 kHz De-Harshing',
    mixTip: 'Tame upper-mid guitar bite at 3.2 kHz (-3.5 dB) and clamp drum peaks with 5 ms fast attack compression.',
    suggestedPresetKey: 'kick',
    filename: 'SoundDesk-Awakening-Drive-116bpm.wav'
  },
  {
    id: 'sub-pocket-groove',
    title: 'Deep Foundation (Sub 55Hz)',
    subtitle: 'Tuned sub-bass, tight transient kick & warm chord stabs',
    bpm: 104,
    bars: 4,
    durationSec: (60 / 104) * 16,
    license: 'CC0 Free',
    focusTag: 'Sub & Kick Pocket',
    mixTip: 'Check Low Shelf 60–80 Hz balance and dial 70–100 ms release so the sub breathes in pocket with the kick.',
    suggestedPresetKey: 'kick',
    filename: 'SoundDesk-Deep-Foundation-104bpm.wav'
  },
  {
    id: 'sermon-room-boom',
    title: 'Sanctuary Voice (Boom Drill)',
    subtitle: 'Formant voice cadence with 230 Hz proximity buildup',
    bpm: 100,
    bars: 4,
    durationSec: (60 / 100) * 16,
    license: 'CC0 Free',
    focusTag: 'Voice Presence & HPF',
    mixTip: 'Drop Low Shelf 80 Hz (-5 dB), scoop 240 Hz proximity mud (-3 dB), and push 2.2–3.2 kHz for crisp diction.',
    suggestedPresetKey: 'pastor',
    filename: 'SoundDesk-Sanctuary-Voice-100bpm.wav'
  }
];

function createSeededRng(seedStart: number): () => number {
  let seed = seedStart % 2147483647;
  if (seed <= 0) seed += 2147483646;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return ((seed - 1) / 2147483646) * 2 - 1;
  };
}

function addPluckedString(
  L: Float32Array,
  R: Float32Array,
  sr: number,
  startSec: number,
  freq: number,
  durSec: number,
  amp: number,
  pan: number,
  bright: number,
  rng: () => number
): void {
  const s0 = Math.floor(startSec * sr);
  const totalSamples = Math.floor(durSec * sr);
  const delayLen = Math.max(8, Math.round(sr / freq));
  const ring = new Float32Array(delayLen);
  for (let k = 0; k < delayLen; k++) {
    ring[k] = rng() * 0.7 + Math.sin((2 * Math.PI * k) / delayLen) * 0.3;
  }

  const panL = Math.cos(((pan + 1) * Math.PI) / 4);
  const panR = Math.sin(((pan + 1) * Math.PI) / 4);
  const damp = 0.45 + 0.045 * bright;
  let idx = 0;
  let bodyState = 0;

  for (let i = 0; i < totalSamples; i++) {
    const outIdx = s0 + i;
    if (outIdx >= L.length) break;

    const nextIdx = (idx + 1) % delayLen;
    const filtered = (ring[idx] * damp + ring[nextIdx] * (1 - damp)) * 0.996;
    ring[idx] = filtered;
    idx = nextIdx;

    // Subtle wooden soundhole body bloom
    bodyState += 0.03 * (filtered - bodyState);
    const env = i < 120 ? i / 120 : Math.exp(-(i / sr) * 1.15);
    const sample = (filtered * 0.85 + bodyState * 0.25) * env * amp;
    L[outIdx] += sample * panL;
    R[outIdx] += sample * panR;
  }
}

function addKick(
  L: Float32Array,
  R: Float32Array,
  sr: number,
  startSec: number,
  subHz: number,
  amp: number,
  boxyMud = 0
): void {
  const s0 = Math.floor(startSec * sr);
  const len = Math.floor(0.42 * sr);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const idx = s0 + i;
    if (idx >= L.length) break;
    const t = i / sr;
    const f = subHz + 135 * Math.exp(-t * 42);
    phase += (2 * Math.PI * f) / sr;
    const punch = Math.sin(phase) * Math.exp(-t * 6.5);
    const click = Math.sin(2 * Math.PI * 2400 * t) * Math.exp(-t * 170) * 0.28;
    const box = boxyMud > 0 ? Math.sin(2 * Math.PI * 265 * t) * Math.exp(-t * 14) * boxyMud : 0;
    const s = (punch * 0.8 + click + box) * amp;
    L[idx] += s;
    R[idx] += s;
  }
}

function addSnare(
  L: Float32Array,
  R: Float32Array,
  sr: number,
  startSec: number,
  amp: number,
  harshness: number,
  rng: () => number
): void {
  const s0 = Math.floor(startSec * sr);
  const len = Math.floor(0.32 * sr);
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const idx = s0 + i;
    if (idx >= L.length) break;
    const t = i / sr;
    const body = Math.sin(2 * Math.PI * 195 * t) * Math.exp(-t * 16) * 0.5;
    const n = rng();
    lp += 0.42 * (n - lp);
    const wire = (n - lp * 0.35) * Math.exp(-t * 13.5) * 0.72;
    const bite = Math.sin(2 * Math.PI * 3200 * t) * Math.exp(-t * 36) * harshness;
    const s = (body + wire + bite) * amp;
    L[idx] += s;
    R[idx] += s * 0.96;
  }
}

function addHat(
  L: Float32Array,
  R: Float32Array,
  sr: number,
  startSec: number,
  open: boolean,
  amp: number,
  pan: number,
  rng: () => number
): void {
  const s0 = Math.floor(startSec * sr);
  const len = Math.floor((open ? 0.35 : 0.085) * sr);
  let prev = 0;
  const gL = pan < 0 ? 1 : 0.75;
  const gR = pan > 0 ? 1 : 0.75;
  for (let i = 0; i < len; i++) {
    const idx = s0 + i;
    if (idx >= L.length) break;
    const t = i / sr;
    const n = rng();
    const hp = n - prev;
    prev = n;
    const ring =
      0.22 *
      (Math.sin(2 * Math.PI * 4400 * t) +
        Math.sin(2 * Math.PI * 6350 * t) +
        Math.sin(2 * Math.PI * 8200 * t));
    const s = (hp * 0.55 + ring * 0.2) * Math.exp(-t * (open ? 8.5 : 38)) * amp;
    L[idx] += s * gL;
    R[idx] += s * gR;
  }
}

function addBassNote(
  L: Float32Array,
  R: Float32Array,
  sr: number,
  startSec: number,
  freq: number,
  durSec: number,
  amp: number,
  drive = 1.4
): void {
  const s0 = Math.floor(startSec * sr);
  const len = Math.floor(durSec * sr);
  for (let i = 0; i < len; i++) {
    const idx = s0 + i;
    if (idx >= L.length) break;
    const t = i / sr;
    const env = Math.min(1, t / 0.012) * Math.exp(-t * 2.2) * Math.min(1, (durSec - t) / 0.025);
    const wave =
      0.72 * Math.sin(2 * Math.PI * freq * t) +
      0.38 * Math.sin(2 * Math.PI * freq * 2 * t) * Math.exp(-t * 2.8) +
      0.18 * Math.sin(2 * Math.PI * freq * 3 * t) * Math.exp(-t * 5.0);
    const s = Math.tanh(wave * drive) * env * amp;
    L[idx] += s;
    R[idx] += s;
  }
}

function addRhodesPadChord(
  L: Float32Array,
  R: Float32Array,
  sr: number,
  startSec: number,
  freqs: number[],
  durSec: number,
  amp: number,
  warmMud = 0
): void {
  const s0 = Math.floor(startSec * sr);
  const len = Math.floor(durSec * sr);
  for (let i = 0; i < len; i++) {
    const idx = s0 + i;
    if (idx >= L.length) break;
    const t = i / sr;
    const env = Math.min(1, t / 0.05) * Math.min(1, (durSec - t) / 0.14) * Math.exp(-t * 0.45);
    let sumL = 0;
    let sumR = 0;
    for (let c = 0; c < freqs.length; c++) {
      const f = freqs[c];
      const tine = Math.sin(2 * Math.PI * f * 4 * t) * Math.exp(-t * 14) * 0.16;
      const bodyL = Math.sin(2 * Math.PI * (f * 0.9985) * t);
      const bodyR = Math.sin(2 * Math.PI * (f * 1.0015) * t);
      const mud = warmMud > 0 && f < 280 ? Math.sin(2 * Math.PI * 245 * t) * warmMud * 0.18 : 0;
      sumL += (bodyL * 0.34 + tine + mud) * (0.9 - c * 0.05);
      sumR += (bodyR * 0.34 + tine + mud) * (0.7 + c * 0.05);
    }
    L[idx] += sumL * env * amp;
    R[idx] += sumR * env * amp;
  }
}

/** Synthesize one of the free royalty-free stereo practice tracks directly into Float32 PCM channels. */
export function renderTrackChannels(
  trackId: string,
  sr: number
): { left: Float32Array; right: Float32Array; durationSec: number } {
  const spec = FREE_TRACKS.find((t) => t.id === trackId) ?? FREE_TRACKS[0];
  const beat = 60 / spec.bpm;
  const bar = beat * 4;
  const dur = bar * spec.bars;
  const len = Math.floor(sr * dur);
  const L = new Float32Array(len);
  const R = new Float32Array(len);
  const rng = createSeededRng(1000 + spec.id.length * 131 + spec.bpm);

  const chordProgWorship = [
    [164.81, 246.94, 329.63, 392.0], // Em7
    [130.81, 196.0, 246.94, 329.63], // Cmaj7
    [196.0, 293.66, 392.0, 493.88], // G
    [146.83, 220.0, 293.66, 369.99] // D
  ];

  const bassRootsWorship = [82.41, 65.41, 98.0, 73.42];

  if (spec.id === 'worship-raw-band') {
    for (let b = 0; b < 4; b++) {
      const off = b * bar;
      addRhodesPadChord(L, R, sr, off, chordProgWorship[b], bar * 0.98, 0.34, 0.75);
      addBassNote(L, R, sr, off, bassRootsWorship[b], beat * 1.9, 0.42, 1.8);
      addBassNote(L, R, sr, off + beat * 2, bassRootsWorship[b], beat * 1.9, 0.38, 1.8);
      addKick(L, R, sr, off, 56, 0.65, 0.34);
      addKick(L, R, sr, off + beat * 2, 56, 0.6, 0.3);
      addKick(L, R, sr, off + beat * 2.5, 56, 0.48, 0.25);
      addSnare(L, R, sr, off + beat, 0.52, 0.08, rng);
      addSnare(L, R, sr, off + beat * 3, 0.54, 0.08, rng);
      for (let e = 0; e < 8; e++) {
        addHat(L, R, sr, off + e * (beat * 0.5), e === 7, e % 2 === 0 ? 0.24 : 0.14, 0.25, rng);
      }
      // Acoustic strums with untamed low-mid resonance
      for (let st = 0; st < 4; st++) {
        const ch = chordProgWorship[b];
        ch.forEach((f, ni) =>
          addPluckedString(L, R, sr, off + st * beat + ni * 0.012, f, 0.85, 0.15, -0.35, 0.35, rng)
        );
      }
    }
  } else if (spec.id === 'calvary-pro-ref') {
    for (let b = 0; b < 4; b++) {
      const off = b * bar;
      addRhodesPadChord(L, R, sr, off, chordProgWorship[b], bar * 0.98, 0.3, 0);
      addBassNote(L, R, sr, off, bassRootsWorship[b], beat * 1.9, 0.35, 1.2);
      addBassNote(L, R, sr, off + beat * 2, bassRootsWorship[b], beat * 1.85, 0.32, 1.2);
      addKick(L, R, sr, off, 52, 0.58, 0);
      addKick(L, R, sr, off + beat * 2.5, 52, 0.52, 0);
      addSnare(L, R, sr, off + beat, 0.46, 0.16, rng);
      addSnare(L, R, sr, off + beat * 3, 0.48, 0.18, rng);
      for (let e = 0; e < 8; e++) {
        addHat(L, R, sr, off + e * (beat * 0.5), false, e % 2 === 0 ? 0.22 : 0.12, -0.3, rng);
      }
      chordProgWorship[b].forEach((f, ni) => {
        addPluckedString(L, R, sr, off + ni * 0.14, f * 2, 1.2, 0.13, 0.45, 0.8, rng);
        addPluckedString(L, R, sr, off + beat * 2 + ni * 0.14, f * 2, 1.2, 0.12, -0.45, 0.8, rng);
      });
    }
  } else if (spec.id === 'sunday-acoustic-set') {
    const chords = [
      [196.0, 246.94, 293.66, 392.0, 587.33],
      [146.83, 220.0, 293.66, 369.99, 587.33],
      [164.81, 246.94, 329.63, 392.0, 493.88],
      [130.81, 196.0, 261.63, 329.63, 523.25]
    ];
    for (let b = 0; b < 4; b++) {
      const off = b * bar;
      addRhodesPadChord(L, R, sr, off, chords[b].slice(0, 4), bar * 0.96, 0.26, 0.25);
      for (let step = 0; step < 8; step++) {
        const f = chords[b][step % chords[b].length];
        addPluckedString(
          L,
          R,
          sr,
          off + step * (beat * 0.5),
          f,
          0.95,
          0.26,
          step % 2 === 0 ? -0.35 : 0.35,
          0.7,
          rng
        );
        if (step % 2 === 1) addHat(L, R, sr, off + step * (beat * 0.5), false, 0.11, 0.2, rng);
      }
    }
  } else if (spec.id === 'overdrive-edge') {
    const rockRoots = [110.0, 98.0, 87.31, 98.0]; // A - G - F - G
    for (let b = 0; b < 4; b++) {
      const off = b * bar;
      for (let e = 0; e < 8; e++) {
        addBassNote(L, R, sr, off + e * (beat * 0.5), rockRoots[b], beat * 0.45, 0.42, 2.5);
        addHat(L, R, sr, off + e * (beat * 0.5), e === 0 || e === 4, 0.26, e % 2 === 0 ? -0.4 : 0.4, rng);
      }
      addKick(L, R, sr, off, 58, 0.65, 0.1);
      addKick(L, R, sr, off + beat * 1.5, 58, 0.58, 0.1);
      addKick(L, R, sr, off + beat * 2, 58, 0.62, 0.1);
      addSnare(L, R, sr, off + beat, 0.58, 0.45, rng);
      addSnare(L, R, sr, off + beat * 3, 0.6, 0.48, rng);
      // Crunched power-chord rhythm pulse with 3.2 kHz upper bite
      for (let st = 0; st < 4; st++) {
        const s0 = Math.floor((off + st * beat) * sr);
        const cLen = Math.floor(beat * 0.72 * sr);
        const f0 = rockRoots[b] * 2;
        for (let i = 0; i < cLen && s0 + i < len; i++) {
          const t = i / sr;
          const raw =
            Math.sin(2 * Math.PI * f0 * t) +
            0.7 * Math.sin(2 * Math.PI * (f0 * 1.498) * t) +
            0.4 * Math.sin(2 * Math.PI * (f0 * 2) * t);
          const grit = Math.tanh(raw * 3.4) * 0.26;
          const bite = Math.sin(2 * Math.PI * 3250 * t) * grit * 0.35;
          const env = Math.min(1, t / 0.008) * Math.exp(-t * 2.5);
          L[s0 + i] += (grit + bite) * env;
          R[s0 + i] += (grit * 0.92 - bite * 0.85) * env;
        }
      }
    }
  } else if (spec.id === 'sub-pocket-groove') {
    const subNotes = [55.0, 55.0, 65.41, 61.74]; // A1 - C2 - B1
    for (let b = 0; b < 4; b++) {
      const off = b * bar;
      addRhodesPadChord(L, R, sr, off, [220.0, 261.63, 329.63, 392.0], beat * 1.5, 0.28, 0);
      addRhodesPadChord(L, R, sr, off + beat * 2.5, [196.0, 246.94, 293.66, 392.0], beat * 1.2, 0.25, 0);
      addBassNote(L, R, sr, off, subNotes[b], beat * 1.75, 0.62, 1.15);
      addBassNote(L, R, sr, off + beat * 2, subNotes[b], beat * 1.8, 0.58, 1.15);
      addKick(L, R, sr, off, 49, 0.68, 0);
      addKick(L, R, sr, off + beat * 1.5, 49, 0.52, 0);
      addKick(L, R, sr, off + beat * 2.75, 49, 0.6, 0);
      addSnare(L, R, sr, off + beat, 0.48, 0.14, rng);
      addSnare(L, R, sr, off + beat * 3, 0.5, 0.14, rng);
      for (let e = 0; e < 8; e++) {
        addHat(L, R, sr, off + e * (beat * 0.5), false, e % 2 === 0 ? 0.18 : 0.1, 0.2, rng);
      }
    }
  } else {
    // 'sermon-room-boom': expressive vocal formant cadence + light chord + 230 Hz boom
    const phraseHz = [155.56, 174.61, 196.0, 174.61, 220.0, 196.0, 164.81, 146.83];
    let ph = 0;
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const step = Math.floor(t / (beat * 0.5));
      const f0 = phraseHz[step % phraseHz.length] * (1 + 0.005 * Math.sin(2 * Math.PI * 4.8 * t));
      const pos = (t % (beat * 0.5)) / (beat * 0.5);
      const env = Math.min(1, pos / 0.06) * Math.min(1, (1 - pos) / 0.1 + 0.18);
      ph = (ph + f0 / sr) % 1;
      const saw = 2 * ph - 1;
      lp += 0.16 * (saw - lp);
      const boom = Math.sin(2 * Math.PI * 232 * t) * 0.28 + Math.sin(2 * Math.PI * 58 * t) * 0.14;
      const formants =
        0.5 * lp + 0.3 * Math.sin(2 * Math.PI * 950 * t) * saw + 0.2 * Math.sin(2 * Math.PI * 2400 * t) * saw;
      const v = (formants * 0.42 + boom) * env;
      L[i] += v;
      R[i] += v * 0.98;
    }
    for (let b = 0; b < 4; b++) {
      addPluckedString(L, R, sr, b * bar, 220.0, 1.4, 0.14, -0.4, 0.6, rng);
      addPluckedString(L, R, sr, b * bar + beat * 2, 329.63, 1.4, 0.12, 0.4, 0.6, rng);
    }
  }

  // Peak normalize safely to -1.5 dBFS (0.84) with subtle fade-in/out to prevent clicks on loop
  let maxPeak = 0.001;
  for (let i = 0; i < len; i++) {
    const a = Math.abs(L[i]);
    const b = Math.abs(R[i]);
    if (a > maxPeak) maxPeak = a;
    if (b > maxPeak) maxPeak = b;
  }
  const scale = 0.84 / maxPeak;
  const fadeSamples = Math.min(240, Math.floor(len * 0.02));
  for (let i = 0; i < len; i++) {
    let f = 1;
    if (i < fadeSamples) f = i / fadeSamples;
    else if (i > len - fadeSamples) f = (len - i) / fadeSamples;
    L[i] = L[i] * scale * f;
    R[i] = R[i] * scale * f;
  }

  return { left: L, right: R, durationSec: dur };
}

const bufferCache = new Map<string, AudioBuffer>();

export function buildFreeTrackAudioBuffer(ctx: AudioContext, trackId: string): AudioBuffer {
  const key = `${ctx.sampleRate}:${trackId}`;
  const cached = bufferCache.get(key);
  if (cached) return cached;
  const { left, right } = renderTrackChannels(trackId, ctx.sampleRate);
  const buf = ctx.createBuffer(2, left.length, ctx.sampleRate);
  buf.copyToChannel(new Float32Array(left), 0);
  buf.copyToChannel(new Float32Array(right), 1);
  bufferCache.set(key, buf);
  return buf;
}

/** Encode stereo PCM arrays into a standard downloadable 16-bit WAV binary Blob. */
export function encodeWavBytes(left: Float32Array, right: Float32Array, sampleRate: number): Uint8Array {
  const numFrames = left.length;
  const numChannels = 2;
  const bytesPerSample = 2;
  const dataBytes = numFrames * numChannels * bytesPerSample;
  const out = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(out);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);

  let off = 44;
  for (let i = 0; i < numFrames; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(off, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    view.setInt16(off + 2, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    off += 4;
  }

  return new Uint8Array(out);
}

export function downloadFreeTrackWav(track: FreeTrackInfo, sampleRate = 44100): void {
  const { left, right } = renderTrackChannels(track.id, sampleRate);
  const bytes = encodeWavBytes(left, right, sampleRate);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: 'audio/wav' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = track.filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

