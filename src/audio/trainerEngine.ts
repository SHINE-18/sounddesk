import { soundDeskAudio } from '../audio-engine/audioEngine';
import { buildFreeTrackAudioBuffer } from './freeTracks';
import { filterSettings } from './channelEq';
import { INSTRUMENTS, type EqSnapshot } from '../data/instruments';
import type { MixMode, RefMixMode, SkillTier } from '../store/useStationStore';

export type StemKey = 'kick' | 'bass' | 'chords' | 'lead' | 'hats';

export function clamp(v: number, a: number, b: number): number {
  return Math.min(b, Math.max(a, v));
}

export function freqToX(f: number, W: number): number {
  const l = Math.log10(20);
  const h = Math.log10(20000);
  return ((Math.log10(clamp(f, 20, 20000)) - l) / (h - l)) * W;
}

export function xToFreq(x: number, W: number): number {
  const l = Math.log10(20);
  const h = Math.log10(20000);
  return Math.pow(10, l + (x / W) * (h - l));
}

class MixingTrainerAudioEngine {
  private ctx: AudioContext | null = null;
  private safetyLim: DynamicsCompressorNode | null = null;
  private instBuffers: Record<string, AudioBuffer> = {};

  // Instrument Lab
  private instSrc: AudioBufferSourceNode | null = null;
  private instNodes: {
    hpfNode: BiquadFilterNode;
    mudNode: BiquadFilterNode;
    harshNode: BiquadFilterNode;
    airNode: BiquadFilterNode;
    compNode: DynamicsCompressorNode;
    gainNode: GainNode;
    analyser: AnalyserNode;
  } | null = null;

  // Pivot Tone & Quiz
  private pivotSrc: AudioBufferSourceNode | null = null;
  private quizSrc: AudioBufferSourceNode | null = null;
  private quizFilt: BiquadFilterNode | null = null;

  // Reference Mix Bench
  private refSrcs: AudioBufferSourceNode[] = [];
  private refStemGains: Partial<Record<StemKey, { gain: GainNode; baseVol: number }>> = {};
  private refMasterNodes: {
    mudNode: BiquadFilterNode;
    harshNode: BiquadFilterNode;
    subNode: BiquadFilterNode;
    masterGain: GainNode;
    analyser: AnalyserNode;
  } | null = null;
  private refCustomBuf: AudioBuffer | null = null;

  // Feedback Ring-Out Simulator
  private fbOsc: OscillatorNode | null = null;
  private fbNotch: BiquadFilterNode | null = null;

  // Room Acoustics Real-Time Auralizer
  private roomSrc: AudioBufferSourceNode | null = null;
  private roomBass: { gain: GainNode; delay: DelayNode }[] = [];
  private roomMainFilter: BiquadFilterNode | null = null;
  private roomDryGain: GainNode | null = null;
  private roomWetGain: GainNode | null = null;

  private unregisterPause: (() => void) | null = null;

  private ensureAudio(): AudioContext | null {
    const sharedCtx = soundDeskAudio.ensureContextSync();
    if (!sharedCtx) return null;

    if (!this.unregisterPause) {
      this.unregisterPause = soundDeskAudio.registerPauseHandler('trainer', () => this.stopAll());
    }

    if (this.ctx !== sharedCtx || !this.safetyLim) {
      this.ctx = sharedCtx;
      this.instBuffers = {};
      this.safetyLim = sharedCtx.createDynamicsCompressor();
      this.safetyLim.threshold.value = -2.0;
      this.safetyLim.knee.value = 2.0;
      this.safetyLim.ratio.value = 20.0;
      this.safetyLim.attack.value = 0.002;
      this.safetyLim.release.value = 0.08;
      this.safetyLim.connect(soundDeskAudio.getMasterInput());
    }
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume().catch(() => {});
    }
    soundDeskAudio.pauseOthers('trainer');
    return sharedCtx;
  }

  public getSampleRate(): number {
    return this.ctx?.sampleRate || soundDeskAudio.peekContext()?.sampleRate || 48000;
  }

  public stopAll(): void {
    this.stopInstrument();
    this.stopPivotTone();
    this.stopQuizAudio();
    this.stopReference();
    this.stopFeedbackSim();
    this.stopRoomAuralizer();
  }

  public synthInstrumentBuffer(id: string): AudioBuffer | null {
    const ctx = this.ensureAudio();
    if (!ctx) return null;
    if (this.instBuffers[id]) return this.instBuffers[id];

    const sr = ctx.sampleRate;
    const dur = 4.0;
    const len = Math.floor(sr * dur);
    const buf = ctx.createBuffer(2, len, sr);
    const L = buf.getChannelData(0);
    const R = buf.getChannelData(1);

    let seed = 1337 + id.length * 97;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return ((seed - 1) / 2147483646) * 2 - 1;
    };

    if (id === 'vocal') {
      const notes = [392.0, 440.0, 493.88, 587.33, 493.88, 440.0, 392.0, 329.63];
      let ph = 0;
      let subPh = 0;
      let lp = 0;
      let bpMud = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const step = Math.floor(t * 2);
        const f0 = notes[step % notes.length] * (1 + 0.005 * Math.sin(2 * Math.PI * 5.2 * t));
        const notePos = (t * 2) % 1;
        const env = Math.min(1, notePos / 0.06) * Math.min(1, (1 - notePos) / 0.08 + 0.25);

        ph = (ph + f0 / sr) % 1;
        subPh = (subPh + (f0 * 0.5) / sr) % 1;
        const glottal = 2 * ph - 1 + 0.45 * Math.sin(2 * Math.PI * subPh);
        const sibilance = notePos < 0.07 ? rnd() * 0.42 * (1 - notePos / 0.07) : rnd() * 0.025;

        lp += 0.16 * (glottal - lp);
        const chest = 0.55 * Math.sin(2 * Math.PI * (f0 * 0.5) * t);
        const formant = 0.45 * lp + 0.35 * Math.sin(2 * Math.PI * f0 * 2.0 * t) + 0.22 * Math.sin(2 * Math.PI * f0 * 4.0 * t);
        const stageRumble = 0.22 * Math.sin(2 * Math.PI * 52 * t + 0.4 * Math.sin(2 * Math.PI * 1.5 * t));
        bpMud += 0.045 * (glottal + stageRumble - bpMud);

        const sig = ((formant + chest) * env * 0.42 + bpMud * 0.52 * env + sibilance * 0.45) * 0.72;
        L[i] = clamp(sig, -0.95, 0.95);
        R[i] = clamp(sig * 0.98 + rnd() * 0.004, -0.95, 0.95);
      }
    } else if (id === 'acoustic') {
      const chords = [
        [196.0, 246.94, 293.66, 392.0, 587.33],
        [146.83, 220.0, 293.66, 369.99, 587.33],
        [164.81, 246.94, 329.63, 392.0, 493.88],
        [130.81, 196.0, 261.63, 329.63, 523.25]
      ];
      const strumTimes = [0, 0.375, 0.75, 1.0, 1.375, 1.75, 2.0, 2.375, 2.75, 3.0, 3.375, 3.75];
      for (const st of strumTimes) {
        const chord = chords[Math.floor(st) % 4];
        chord.forEach((f, nIdx) => {
          const offset = Math.floor((st + nIdx * 0.011) * sr);
          const nLen = Math.min(len - offset, Math.floor(sr * 1.1));
          for (let j = 0; j < nLen; j++) {
            const tt = j / sr;
            const env = Math.exp(-tt * (3.0 + nIdx * 0.6)) * Math.min(1, tt / 0.004);
            const bodyBoom = 0.32 * Math.sin(2 * Math.PI * 188 * tt) * Math.exp(-tt * 7);
            const harm =
              Math.sin(2 * Math.PI * f * tt) +
              0.5 * Math.sin(2 * Math.PI * f * 2 * tt) * Math.exp(-tt * 2) +
              0.28 * Math.sin(2 * Math.PI * f * 3 * tt) * Math.exp(-tt * 4);
            const pick = tt < 0.015 ? rnd() * 0.35 * Math.exp(-tt * 220) : 0;
            const v = (harm * 0.14 * env + bodyBoom * 0.35 + pick) * 0.85;
            const idx = (offset + j) % len;
            L[idx] += v * (0.95 - nIdx * 0.05);
            R[idx] += v * (0.75 + nIdx * 0.06);
          }
        });
      }
    } else if (id === 'kick') {
      [0, 0.5, 1.0, 1.5, 2.0, 2.375, 2.5, 3.0, 3.5].forEach((ht) => {
        const start = Math.floor(ht * sr);
        const kLen = Math.floor(0.45 * sr);
        let ph = 0;
        for (let j = 0; j < kLen; j++) {
          const tt = j / sr;
          const fSweep = 52 + 125 * Math.exp(-tt * 38);
          ph += (2 * Math.PI * fSweep) / sr;
          const sub = Math.sin(ph) * Math.exp(-tt * 6.8);
          const boxRes = Math.sin(2 * Math.PI * 335 * tt) * Math.exp(-tt * 16) * 0.35;
          const click = rnd() * Math.exp(-tt * 160) * 0.45;
          const v = (sub * 0.72 + boxRes + click) * 0.9;
          const idx = (start + j) % len;
          L[idx] += v;
          R[idx] += v;
        }
      });
    } else if (id === 'snare') {
      [0.5, 1.5, 2.5, 3.5, 3.875].forEach((ht) => {
        const start = Math.floor(ht * sr);
        const sLen = Math.floor(0.36 * sr);
        let lp = 0;
        for (let j = 0; j < sLen; j++) {
          const tt = j / sr;
          const shell = Math.sin(2 * Math.PI * 192 * tt) * Math.exp(-tt * 14) * 0.55;
          const ring = Math.sin(2 * Math.PI * 665 * tt) * Math.exp(-tt * 8.5) * 0.36;
          const rumble = Math.sin(2 * Math.PI * 62 * tt) * Math.exp(-tt * 10) * 0.25;
          const n = rnd();
          lp += 0.55 * (n - lp);
          const wire = (n - lp * 0.3) * Math.exp(-tt * 13) * 0.65;
          const v = (shell + ring + wire + rumble) * 0.8;
          const idx = (start + j) % len;
          L[idx] += v;
          R[idx] += v * 0.96;
        }
      });
    } else if (id === 'bass') {
      const bassLine: [number, number, number][] = [
        [98.0, 0, 0.95], [98.0, 1.0, 0.45], [110.0, 1.5, 0.45],
        [82.41, 2.0, 0.95], [82.41, 3.0, 0.45], [130.81, 3.5, 0.45]
      ];
      bassLine.forEach(([f, startS, durS]) => {
        const s0 = Math.floor(startS * sr);
        const bLen = Math.floor(durS * sr);
        for (let j = 0; j < bLen; j++) {
          const tt = j / sr;
          const env = Math.min(1, tt / 0.015) * Math.exp(-tt * 2.1);
          const sig =
            (0.72 * Math.sin(2 * Math.PI * f * tt) +
              0.36 * Math.sin(2 * Math.PI * f * 2 * tt) +
              0.22 * Math.sin(2 * Math.PI * f * 3 * tt) +
              0.12 * Math.sin(2 * Math.PI * f * 5 * tt)) *
            env *
            0.55;
          const idx = (s0 + j) % len;
          L[idx] += sig;
          R[idx] += sig;
        }
      });
    } else if (id === 'eguitar') {
      const riff = [293.66, 392.0, 440.0, 587.33, 392.0, 440.0, 587.33, 440.0, 392.0, 329.63, 392.0];
      const stepDur = dur / riff.length;
      riff.forEach((f, rIdx) => {
        const s0 = Math.floor(rIdx * stepDur * sr);
        const nLen = Math.floor(stepDur * 1.15 * sr);
        for (let j = 0; j < nLen; j++) {
          const tt = j / sr;
          const env = Math.min(1, tt / 0.012) * Math.exp(-tt * 4.0);
          const raw =
            Math.sin(2 * Math.PI * f * tt) +
            0.55 * Math.sin(2 * Math.PI * f * 1.498 * tt) +
            0.35 * Math.sin(2 * Math.PI * f * 0.5 * tt);
          const driven = Math.tanh(raw * 2.8) * 0.42 * env;
          const fizz = rnd() * 0.07 * env;
          const idx = (s0 + j) % len;
          L[idx] += driven + fizz;
          R[idx] += driven * 0.92 - fizz;
        }
      });
    } else if (id === 'keys') {
      const chords = [
        [196.0, 293.66, 392.0, 493.88, 587.33],
        [164.81, 246.94, 329.63, 392.0, 493.88]
      ];
      chords.forEach((ch, cIdx) => {
        const s0 = Math.floor(cIdx * 2.0 * sr);
        const cLen = Math.floor(2.0 * sr);
        for (let j = 0; j < cLen; j++) {
          const tt = j / sr;
          const env = Math.min(1, tt / 0.08) * Math.min(1, (2.0 - tt) / 0.15);
          let sumL = 0;
          let sumR = 0;
          ch.forEach((f, k) => {
            const p = Math.sin(2 * Math.PI * f * tt) + 0.35 * Math.sin(2 * Math.PI * f * 2 * tt) * Math.exp(-tt * 1.6);
            sumL += p * (0.85 - k * 0.06);
            sumR += p * (0.65 + k * 0.07);
          });
          const idx = (s0 + j) % len;
          L[idx] += sumL * env * 0.16;
          R[idx] += sumR * env * 0.16;
        }
      });
    } else if (id === 'overhead') {
      for (let sIdx = 0; sIdx < 16; sIdx++) {
        const s0 = Math.floor(sIdx * 0.25 * sr);
        const isCrash = sIdx === 0 || sIdx === 8;
        const hLen = Math.floor((isCrash ? 0.95 : 0.16) * sr);
        let prevN = 0;
        for (let j = 0; j < hLen; j++) {
          const tt = j / sr;
          const env = Math.exp(-tt * (isCrash ? 3.8 : 26));
          const n = rnd();
          const hp = n - prevN;
          prevN = n;
          const metallic =
            0.25 *
            (Math.sin(2 * Math.PI * 3100 * tt) +
              Math.sin(2 * Math.PI * 4650 * tt) +
              Math.sin(2 * Math.PI * 6900 * tt));
          const stageBleed = sIdx % 4 === 0 ? 0.28 * Math.sin(2 * Math.PI * 108 * tt) * Math.exp(-tt * 12) : 0;
          const sigL = (hp * 0.48 + metallic * 0.24) * env * (isCrash ? 0.8 : 0.55) + stageBleed;
          const sigR = (hp * 0.44 - metallic * 0.22) * env * (isCrash ? 0.78 : 0.55) + stageBleed;
          const idx = (s0 + j) % len;
          L[idx] += sigL;
          R[idx] += sigR;
        }
      }
    }

    let maxP = 0.001;
    for (let i = 0; i < len; i++) {
      maxP = Math.max(maxP, Math.abs(L[i]), Math.abs(R[i]));
    }
    const normG = 0.7 / maxP;
    for (let i = 0; i < len; i++) {
      L[i] *= normG;
      R[i] *= normG;
    }
    this.instBuffers[id] = buf;
    return buf;
  }

  // ── Module 1: Instrument Lab ──
  public startInstrument(id: string, params: EqSnapshot, mode: MixMode): void {
    this.stopAll();
    const ctx = this.ensureAudio();
    if (!ctx || !this.safetyLim) return;
    const buf = this.synthInstrumentBuffer(id);
    if (!buf) return;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const hpfNode = ctx.createBiquadFilter();
    hpfNode.type = 'highpass';
    const mudNode = ctx.createBiquadFilter();
    mudNode.type = 'peaking';
    const harshNode = ctx.createBiquadFilter();
    harshNode.type = 'peaking';

    const inst = INSTRUMENTS.find((x) => x.id === id);
    const airNode = ctx.createBiquadFilter();
    airNode.type = inst && inst.pro.airF < 500 ? 'lowshelf' : 'highshelf';

    const compNode = ctx.createDynamicsCompressor();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.82;
    const gainNode = ctx.createGain();

    src.connect(hpfNode);
    hpfNode.connect(mudNode);
    mudNode.connect(harshNode);
    harshNode.connect(airNode);
    airNode.connect(compNode);
    compNode.connect(gainNode);
    gainNode.connect(analyser);
    analyser.connect(this.safetyLim);

    this.instSrc = src;
    this.instNodes = { hpfNode, mudNode, harshNode, airNode, compNode, gainNode, analyser };
    this.updateInstrumentParams(params, mode);
    src.start(0);
  }

  public updateInstrumentParams(p: EqSnapshot, mode: MixMode, bypass = false): void {
    if (!this.instNodes || !this.ctx) return;
    const now = this.ctx.currentTime;
    const { hpfNode, mudNode, harshNode, airNode, compNode, gainNode } = this.instNodes;

    const nodes = [hpfNode, mudNode, harshNode, airNode];
    filterSettings(p, airNode.type === 'lowshelf', bypass).forEach((setting, index) => {
      const node = nodes[index];
      node.frequency.setTargetAtTime(setting.frequency, now, 0.012);
      node.Q.setTargetAtTime(setting.q, now, 0.012);
      node.gain.setTargetAtTime(setting.gain, now, 0.012);
    });

    if (mode === 'pro' || mode === 'custom') {
      compNode.threshold.setTargetAtTime(-20, now, 0.02);
      compNode.ratio.setTargetAtTime(3.5, now, 0.02);
      gainNode.gain.setTargetAtTime(0.95, now, 0.02);
    } else if (mode === 'worst') {
      compNode.threshold.setTargetAtTime(0, now, 0.02);
      compNode.ratio.setTargetAtTime(1, now, 0.02);
      gainNode.gain.setTargetAtTime(0.75, now, 0.02);
    } else {
      compNode.threshold.setTargetAtTime(0, now, 0.02);
      compNode.ratio.setTargetAtTime(1, now, 0.02);
      gainNode.gain.setTargetAtTime(0.88, now, 0.02);
    }
  }

  public stopInstrument(): void {
    if (this.instSrc) {
      try {
        this.instSrc.stop();
        this.instSrc.disconnect();
      } catch {
        // ignore stopped source
      }
      this.instSrc = null;
      this.instNodes?.analyser.disconnect();
      this.instNodes = null;
    }
  }

  public getInstrumentAnalyser(): AnalyserNode | null {
    return this.instNodes?.analyser ?? null;
  }

  // ── Module 2: Pivot Tone & Blind Quiz ──
  public startPivotTone(hz: number): void {
    this.stopAll();
    const ctx = this.ensureAudio();
    if (!ctx || !this.safetyLim) return;

    const buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < ch.length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      ch[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.06;
      b6 = w * 0.115926;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const boost = ctx.createBiquadFilter();
    boost.type = 'peaking';
    boost.frequency.value = Math.min(hz, ctx.sampleRate * 0.42);
    boost.Q.value = 3.2;
    boost.gain.value = 11;

    const g = ctx.createGain();
    g.gain.value = 0.65;
    src.connect(boost);
    boost.connect(g);
    g.connect(this.safetyLim);
    src.start(0);
    this.pivotSrc = src;
  }

  public stopPivotTone(): void {
    if (this.pivotSrc) {
      try {
        this.pivotSrc.stop();
        this.pivotSrc.disconnect();
      } catch {
        // ignore
      }
      this.pivotSrc = null;
    }
  }

  public startQuizAudio(targetHz: number, tier: SkillTier, bypass: boolean): void {
    this.stopAll();
    const ctx = this.ensureAudio();
    if (!ctx || !this.safetyLim) return;
    const buf = this.synthInstrumentBuffer('acoustic');
    if (!buf) return;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filt = ctx.createBiquadFilter();
    filt.type = 'peaking';
    filt.frequency.value = targetHz;
    filt.Q.value = tier === 'pro' ? 4.5 : 3.0;
    filt.gain.value = bypass ? 0 : 9.5;

    const g = ctx.createGain();
    g.gain.value = 0.85;
    src.connect(filt);
    filt.connect(g);
    g.connect(this.safetyLim);
    src.start(0);
    this.quizSrc = src;
    this.quizFilt = filt;
  }

  public setQuizBypass(bypass: boolean): void {
    if (this.quizFilt && this.ctx) {
      this.quizFilt.gain.setTargetAtTime(bypass ? 0 : 9.5, this.ctx.currentTime, 0.02);
    }
  }

  public stopQuizAudio(): void {
    if (this.quizSrc) {
      try {
        this.quizSrc.stop();
        this.quizSrc.disconnect();
      } catch {
        // ignore
      }
      this.quizSrc = null;
    }
    this.quizFilt = null;
  }

  // ── Module 3: Reference Mix Bench ──
  public async decodeUserTrack(file: File): Promise<boolean> {
    const ctx = this.ensureAudio();
    if (!ctx) return false;
    const arr = await file.arrayBuffer();
    this.refCustomBuf = await ctx.decodeAudioData(arr);
    return true;
  }

  public clearCustomTrack(): void {
    this.refCustomBuf = null;
  }

  public loadCustomFreeTrack(trackId: string): boolean {
    const ctx = this.ensureAudio();
    if (!ctx) return false;
    this.refCustomBuf = buildFreeTrackAudioBuffer(ctx, trackId);
    return true;
  }

  public startReference(
    mode: RefMixMode,
    mutedStems: Record<StemKey, boolean>,
    useCustom: boolean
  ): void {
    this.stopAll();
    const ctx = this.ensureAudio();
    if (!ctx || !this.safetyLim) return;

    const mudNode = ctx.createBiquadFilter();
    mudNode.type = 'peaking';
    mudNode.frequency.value = 260;
    mudNode.Q.value = 1.2;

    const harshNode = ctx.createBiquadFilter();
    harshNode.type = 'peaking';
    harshNode.frequency.value = 3300;
    harshNode.Q.value = 1.6;

    const subNode = ctx.createBiquadFilter();
    subNode.type = 'lowshelf';
    subNode.frequency.value = 95;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.8;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.85;

    mudNode.connect(harshNode);
    harshNode.connect(subNode);
    subNode.connect(masterGain);
    masterGain.connect(analyser);
    analyser.connect(this.safetyLim);

    this.refMasterNodes = { mudNode, harshNode, subNode, masterGain, analyser };
    this.updateRefMaster(mode);
    this.refSrcs = [];
    this.refStemGains = {};

    if (useCustom && this.refCustomBuf) {
      const src = ctx.createBufferSource();
      src.buffer = this.refCustomBuf;
      src.loop = true;
      src.connect(mudNode);
      src.start(0);
      this.refSrcs.push(src);
    } else {
      const stemMap: { k: StemKey; id: string; vol: number }[] = [
        { k: 'kick', id: 'kick', vol: 0.72 },
        { k: 'bass', id: 'bass', vol: 0.65 },
        { k: 'chords', id: 'keys', vol: 0.55 },
        { k: 'lead', id: 'vocal', vol: 0.75 },
        { k: 'hats', id: 'overhead', vol: 0.35 }
      ];
      const t0 = ctx.currentTime + 0.03;
      stemMap.forEach((s) => {
        const buf = this.synthInstrumentBuffer(s.id);
        if (!buf) return;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const g = ctx.createGain();
        g.gain.value = mutedStems[s.k] ? 0 : s.vol;
        src.connect(g);
        g.connect(mudNode);
        src.start(t0);
        this.refSrcs.push(src);
        this.refStemGains[s.k] = { gain: g, baseVol: s.vol };
      });
    }
  }

  public updateRefMaster(mode: RefMixMode): void {
    if (!this.refMasterNodes || !this.ctx) return;
    const now = this.ctx.currentTime;
    const { mudNode, harshNode, subNode } = this.refMasterNodes;
    if (mode === 'pro') {
      mudNode.gain.setTargetAtTime(-2.5, now, 0.03);
      harshNode.gain.setTargetAtTime(1.0, now, 0.03);
      subNode.gain.setTargetAtTime(0.5, now, 0.03);
    } else if (mode === 'muddy') {
      mudNode.gain.setTargetAtTime(8.0, now, 0.03);
      harshNode.gain.setTargetAtTime(-3.5, now, 0.03);
      subNode.gain.setTargetAtTime(1.0, now, 0.03);
    } else if (mode === 'harsh') {
      mudNode.gain.setTargetAtTime(-2.0, now, 0.03);
      harshNode.gain.setTargetAtTime(8.5, now, 0.03);
      subNode.gain.setTargetAtTime(-3.0, now, 0.03);
    } else {
      mudNode.gain.setTargetAtTime(3.0, now, 0.03);
      harshNode.gain.setTargetAtTime(-2.0, now, 0.03);
      subNode.gain.setTargetAtTime(8.5, now, 0.03);
    }
  }

  public setRefStemMute(key: StemKey, muted: boolean): void {
    const sg = this.refStemGains[key];
    if (sg && this.ctx) {
      sg.gain.gain.setTargetAtTime(muted ? 0 : sg.baseVol, this.ctx.currentTime, 0.02);
    }
  }

  public stopReference(): void {
    this.refSrcs.forEach((s) => {
      try {
        s.stop();
        s.disconnect();
      } catch {
        // ignore
      }
    });
    this.refSrcs = [];
  }

  public getRefAnalyser(): AnalyserNode | null {
    return this.refMasterNodes?.analyser ?? null;
  }

  // ── Module 4: Real-Time Room Acoustics Auralization (Convolver Impulse Response) ──
  public startRoomAuralizer(
    rt125: number,
    rt1k: number,
    rt4k: number,
    sourceId: 'vocal' | 'acoustic' | 'snare' | 'bass'
  ): void {
    this.stopAll();
    const ctx = this.ensureAudio();
    if (!ctx || !this.safetyLim) return;

    const srcBuf = this.synthInstrumentBuffer(sourceId);
    if (!srcBuf) return;

    const sr = ctx.sampleRate;
    const irLen = Math.min(sr * 3.5, Math.floor(sr * Math.max(0.5, rt1k * 1.35)));
    const irBuf = ctx.createBuffer(2, irLen, sr);
    const L = irBuf.getChannelData(0);
    const R = irBuf.getChannelData(1);

    const kLow = -6.91 / Math.max(0.2, rt125);
    const kMid = -6.91 / Math.max(0.2, rt1k);
    const kHigh = -6.91 / Math.max(0.2, rt4k);

    let lpL = 0, lpR = 0;
    let seed = 4201;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return ((seed - 1) / 2147483646) * 2 - 1;
    };

    // Synthesize pre-delayed specular early reflections + decaying RT60 diffuse tail
    const preDelaySamp = Math.floor(0.018 * sr);
    for (let i = preDelaySamp; i < irLen; i++) {
      const t = i / sr;
      const envMid = Math.exp(kMid * t);
      const envHigh = Math.exp(kHigh * t);
      const envLow = Math.exp(kLow * t);

      const nL = rnd() * envHigh;
      const nR = rnd() * envHigh;
      lpL += 0.12 * (rnd() * envLow - lpL);
      lpR += 0.12 * (rnd() * envLow - lpR);

      L[i] = (nL * 0.45 + rnd() * envMid * 0.35 + lpL * 0.38) * 0.35;
      R[i] = (nR * 0.45 + rnd() * envMid * 0.35 + lpR * 0.38) * 0.35;
    }

    const src = ctx.createBufferSource();
    src.buffer = srcBuf;
    src.loop = true;

    const conv = ctx.createConvolver();
    conv.buffer = irBuf;

    const dryGain = ctx.createGain();
    const wetGain = ctx.createGain();
    const main = ctx.createBiquadFilter();
    main.type = 'highpass';
    main.frequency.value = 0;
    this.roomMainFilter = main;
    src.connect(main).connect(dryGain);
    const bass = ctx.createBiquadFilter();
    bass.type = 'lowpass';
    bass.frequency.value = 90;
    src.connect(bass);
    this.roomBass = Array.from({length: 2}, () => {
      const delay = ctx.createDelay(2), gain = ctx.createGain();
      gain.gain.value = 0;
      bass.connect(delay).connect(gain).connect(dryGain);
      return { gain, delay };
    });
    src.connect(conv);
    conv.connect(wetGain);
    dryGain.connect(this.safetyLim);
    wetGain.connect(this.safetyLim);

    src.start(0);
    this.roomSrc = src;
    this.roomDryGain = dryGain;
    this.roomWetGain = wetGain;
  }

  public stopRoomAuralizer(): void {
    if (this.roomSrc) {
      try {
        this.roomSrc.stop();
        this.roomSrc.disconnect();
      } catch {
        // ignore
      }
      this.roomSrc = null;
    }
    this.roomBass = [];
    this.roomMainFilter = null;
    this.roomDryGain?.disconnect();
    this.roomWetGain?.disconnect();
    this.roomDryGain = null;
    this.roomWetGain = null;
  }

  public setRoomListener(dryCompare: boolean, dcM: number, mainDistance: number, bass: { gain: number; seconds: number }[]): void {
    if (!this.ctx || !this.roomDryGain || !this.roomWetGain) return;
    const now = this.ctx.currentTime;
    this.roomMainFilter?.frequency.setTargetAtTime(bass.length ? 90 : 0, now, 0.025);
    this.roomBass.forEach((node, i) => {
      const path = bass[i];
      node.gain.gain.setTargetAtTime(path ? clamp(path.gain * 4, -2, 2) : 0, now, 0.025);
      node.delay.delayTime.setTargetAtTime(path?.seconds ?? 0, now, 0.025);
    });
    const ratio = clamp(dcM / Math.max(1.5, mainDistance), 0.2, 1.35);
    const wetAmount = dryCompare ? 0.14 : clamp(0.95 - ratio * 0.48, 0.2, 0.88);
    const dryAmount = dryCompare ? 0.92 : clamp(0.42 + ratio * 0.45, 0.35, 0.92);
    this.roomDryGain.gain.setTargetAtTime(dryAmount, this.ctx.currentTime, 0.04);
    this.roomWetGain.gain.setTargetAtTime(wetAmount, this.ctx.currentTime, 0.04);
  }

  // ── Module 5: Live Feedback Ring-Out Simulator ──
  public startFeedbackSim(targetHz: number, notchHz: number): void {
    this.stopAll();
    const ctx = this.ensureAudio();
    if (!ctx || !this.safetyLim) return;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = targetHz;

    const notch = ctx.createBiquadFilter();
    notch.type = 'notch';
    notch.Q.value = 8.0;
    notch.frequency.value = notchHz;

    const g = ctx.createGain();
    g.gain.value = 0.08;

    osc.connect(notch);
    notch.connect(g);
    g.connect(this.safetyLim);
    osc.start(0);

    this.fbOsc = osc;
    this.fbNotch = notch;
  }

  public setFeedbackTarget(targetHz: number): void {
    if (this.fbOsc && this.ctx) {
      this.fbOsc.frequency.setTargetAtTime(targetHz, this.ctx.currentTime, 0.02);
    }
  }

  public setFeedbackNotch(notchHz: number): void {
    if (this.fbNotch && this.ctx) {
      this.fbNotch.frequency.setTargetAtTime(notchHz, this.ctx.currentTime, 0.01);
    }
  }

  public stopFeedbackSim(): void {
    if (this.fbOsc) {
      try {
        this.fbOsc.stop();
        this.fbOsc.disconnect();
      } catch {
        // ignore
      }
      this.fbOsc = null;
    }
    this.fbNotch = null;
  }
}

export const trainerAudio = new MixingTrainerAudioEngine();

