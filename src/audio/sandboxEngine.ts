import { WEQ8Runtime } from 'weq8';
import type { WEQ8Spec } from 'weq8/spec';
import { soundDeskAudio } from '../audio-engine/audioEngine';
import { buildFreeTrackAudioBuffer, encodeWavBytes } from './freeTracks';
import { mixerSpec, SANDBOX_PRESETS, type SandboxPreset } from './mixerPresets';

function processingChain(ctx: BaseAudioContext, spec: WEQ8Spec) {
  const eq = new WEQ8Runtime(ctx, spec);
  const comp = ctx.createDynamicsCompressor(), makeup = ctx.createGain();
  eq.connect(comp);
  comp.connect(makeup);
  return { eq, comp, makeup };
}

function setDynamics(chain: ReturnType<typeof processingChain>, p: SandboxPreset['comp']) {
  chain.comp.threshold.value = p.thresh;
  chain.comp.ratio.value = p.ratio;
  chain.comp.attack.value = p.attack / 1000;
  chain.comp.release.value = p.release / 1000;
  chain.comp.knee.value = p.knee;
  chain.makeup.gain.value = 10 ** (p.makeup / 20);
}

export class SandboxAudioEngine {
  private ctx: AudioContext | null = null;
  private buffer: AudioBuffer | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private chain: ReturnType<typeof processingChain> | null = null;
  private previewRuntime: WEQ8Runtime | null = null;
  private runtimeListeners = new Set<() => void>();
  private sourceVersion = 0;
  private wetGain: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;

  private unregisterPause: (() => void) | null = null;
  public isPlaying = false;
  public startTime = 0;
  public pauseOffset = 0;
  public trackTitle = 'Test Signal: Drum Pattern (Ready)';
  public activeTrackId = 'drums';
  public activeSourceType: 'synth' | 'builtin' | 'upload' = 'synth';

  private ensure(): AudioContext | null {
    const sharedCtx = soundDeskAudio.ensureContextSync();
    if (!sharedCtx) return null;

    if (!this.unregisterPause) {
      this.unregisterPause = soundDeskAudio.registerPauseHandler('sandbox', () => this.pause());
    }

    if (this.ctx !== sharedCtx || !this.chain) {
      this.ctx = sharedCtx;
      const initialSpec = this.previewRuntime
        ? structuredClone(this.previewRuntime.spec)
        : mixerSpec(SANDBOX_PRESETS.flat);
      this.chain = processingChain(sharedCtx, initialSpec);
      this.previewRuntime = null;
      this.wetGain = sharedCtx.createGain();
      this.dryGain = sharedCtx.createGain();
      this.dryGain.gain.value = 0;

      this.chain.makeup.connect(this.wetGain);

      this.masterGain = sharedCtx.createGain();
      this.masterGain.gain.value = 0.8;

      this.analyser = sharedCtx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.85;

      this.wetGain.connect(this.masterGain);
      this.dryGain.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(soundDeskAudio.getMasterInput());

      const persisted = soundDeskAudio.getTrackSlot(0);
      if (persisted && persisted.buffer.sampleRate === sharedCtx.sampleRate && !this.buffer) {
        this.buffer = persisted.buffer;
        this.trackTitle = persisted.title;
        this.activeTrackId = persisted.sourceKey;
        this.activeSourceType = persisted.sourceType === 'upload' ? 'upload' : persisted.sourceType === 'builtin' ? 'builtin' : 'synth';
      }
      this.notifyRuntimeListeners();
    }
    return sharedCtx;
  }

  private notifyRuntimeListeners(): void {
    for (const fn of this.runtimeListeners) fn();
  }

  public subscribeRuntime(listener: () => void): () => void {
    this.runtimeListeners.add(listener);
    return () => {
      this.runtimeListeners.delete(listener);
    };
  }

  private ensurePreviewRuntime(): WEQ8Runtime | undefined {
    if (this.previewRuntime) return this.previewRuntime;
    if (typeof window === 'undefined' || typeof OfflineAudioContext === 'undefined') return undefined;
    const offline = new OfflineAudioContext(1, 128, 48000);
    this.previewRuntime = new WEQ8Runtime(offline, mixerSpec(SANDBOX_PRESETS.flat));
    return this.previewRuntime;
  }

  private persistTrackSlot(buffer: AudioBuffer, title: string, sourceType: 'synth' | 'builtin' | 'upload', sourceKey: string): void {
    this.trackTitle = title;
    this.activeSourceType = sourceType;
    this.activeTrackId = sourceKey;
    soundDeskAudio.setTrackSlot(0, {
      id: `${sourceType}:${sourceKey}`,
      slotIndex: 0,
      title,
      sourceType,
      sourceKey,
      buffer,
      duration: buffer.duration,
      sampleRate: buffer.sampleRate,
      channels: buffer.numberOfChannels,
      loadedAt: Date.now(),
    });
  }

  public loadTestSignal(kind: 'drums' | 'pink' | 'sweep'): number {
    const ctx = this.ensure();
    if (!ctx) return 0;
    this.sourceVersion++;
    const sr = ctx.sampleRate;

    if (kind === 'pink') {
      const len = sr * 6;
      const buf = ctx.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + w * 0.0555179;
          b1 = 0.99332 * b1 + w * 0.0750759;
          b2 = 0.969 * b2 + w * 0.153852;
          b3 = 0.8665 * b3 + w * 0.3104856;
          b4 = 0.55 * b4 + w * 0.5329522;
          b5 = -0.7616 * b5 - w * 0.016898;
          d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.05;
          b6 = w * 0.115926;
        }
      }
      this.buffer = buf;
    } else if (kind === 'sweep') {
      const dur = 5.0;
      const len = Math.floor(sr * dur);
      const buf = ctx.createBuffer(2, len, sr);
      const fStart = 20;
      const fEnd = 20000;
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          const prog = i / sr / dur;
          const phase = (2 * Math.PI * dur * fStart * (Math.pow(fEnd / fStart, prog) - 1)) / Math.log(fEnd / fStart);
          let win = 1;
          if (i < 500) win = i / 500;
          else if (i > len - 500) win = (len - i) / 500;
          d[i] = Math.sin(phase) * 0.3 * win;
        }
      }
      this.buffer = buf;
    } else {
      const beatSec = 60 / 110;
      const barSec = beatSec * 4;
      const len = Math.floor(sr * barSec * 2);
      const buf = ctx.createBuffer(2, len, sr);
      const L = buf.getChannelData(0);
      const R = buf.getChannelData(1);

      const addKick = (st: number) => {
        const s0 = Math.floor(st * sr);
        const kLen = Math.floor(0.35 * sr);
        for (let i = 0; i < kLen && s0 + i < len; i++) {
          const t = i / sr;
          const f = 130 * Math.exp(-t * 22) + 45;
          const smp = Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 8) * 0.8;
          L[s0 + i] += smp;
          R[s0 + i] += smp;
        }
      };
      const addSnare = (st: number) => {
        const s0 = Math.floor(st * sr);
        const sLen = Math.floor(0.25 * sr);
        for (let i = 0; i < sLen && s0 + i < len; i++) {
          const t = i / sr;
          const smp = (Math.random() * 2 - 1) * Math.exp(-t * 18) * 0.45 + Math.sin(2 * Math.PI * 180 * t) * Math.exp(-t * 25) * 0.35;
          L[s0 + i] += smp;
          R[s0 + i] += smp;
        }
      };
      const addHat = (st: number, acc: boolean) => {
        const s0 = Math.floor(st * sr);
        const hLen = Math.floor(0.08 * sr);
        const g = acc ? 0.2 : 0.1;
        for (let i = 0; i < hLen && s0 + i < len; i++) {
          const t = i / sr;
          const smp = (Math.random() * 2 - 1) * Math.exp(-t * 60) * g;
          L[s0 + i] += smp;
          R[s0 + i] += smp;
        }
      };
      for (let bar = 0; bar < 2; bar++) {
        const off = bar * barSec;
        addKick(off);
        addKick(off + beatSec * 2);
        addKick(off + beatSec * 2.5);
        addSnare(off + beatSec * 1);
        addSnare(off + beatSec * 3);
        for (let s = 0; s < 8; s++) addHat(off + s * (beatSec / 2), s % 2 === 0);
      }
      this.buffer = buf;
    }
    if (this.buffer) {
      const label =
        kind === 'pink'
          ? 'Test Signal: Pink Noise'
          : kind === 'sweep'
            ? 'Test Signal: Frequency Sweep'
            : 'Test Signal: Drum Pattern';
      this.persistTrackSlot(this.buffer, label, 'synth', kind);
    }
    return this.buffer.duration;
  }

  public async decodeFile(file: File): Promise<number> {
    const ctx = this.ensure();
    if (!ctx) return 0;
    const version = ++this.sourceVersion;
    const decoded = await ctx.decodeAudioData(await file.arrayBuffer());
    if (this.sourceVersion !== version) return 0;
    this.buffer = decoded;
    this.pauseOffset = 0;
    this.persistTrackSlot(decoded, file.name, 'upload', file.name);
    return this.buffer.duration;
  }

  public loadFreeTrack(trackId: string): number {
    const ctx = this.ensure();
    if (!ctx) return 0;
    this.pauseOffset = 0;
    this.sourceVersion++;
    this.buffer = buildFreeTrackAudioBuffer(ctx, trackId);
    this.persistTrackSlot(this.buffer, trackId, 'builtin', trackId);
    return this.buffer.duration;
  }

  public play(): number {
    const ctx = this.ensure();
    if (!ctx) return 0;
    soundDeskAudio.pauseOthers('sandbox');
    if (!this.buffer) this.loadTestSignal('drums');
    if (!this.buffer) return 0;

    if (this.sourceNode) {
      try {
        this.sourceNode.stop();
        this.sourceNode.disconnect();
      } catch {
        // ignore
      }
    }

    const src = ctx.createBufferSource();
    src.buffer = this.buffer;
    src.loop = true;
    src.connect(this.chain!.eq.input);
    if (this.dryGain) src.connect(this.dryGain);

    const offset = this.pauseOffset % this.buffer.duration;
    src.start(0, offset);
    this.startTime = ctx.currentTime - offset;
    this.sourceNode = src;
    this.isPlaying = true;
    return this.buffer.duration;
  }

  public pause(): void {
    if (!this.ctx || !this.isPlaying) return;
    this.pauseOffset = this.getCurrentSec();
    if (this.sourceNode) {
      try {
        this.sourceNode.stop();
        this.sourceNode.disconnect();
      } catch {
        // ignore
      }
      this.sourceNode = null;
    }
    this.isPlaying = false;
  }

  public stop(): void {
    this.sourceVersion++;
    if (this.sourceNode) {
      try {
        this.sourceNode.stop();
        this.sourceNode.disconnect();
      } catch {
        // ignore
      }
      this.sourceNode = null;
    }
    this.isPlaying = false;
    this.pauseOffset = 0;
  }

  public seekRatio(ratio: number): void {
    if (!this.buffer) return;
    this.pauseOffset = Math.max(0, Math.min(1, ratio)) * this.buffer.duration;
    if (this.isPlaying) this.play();
  }

  public getCurrentSec(): number {
    if (!this.ctx || !this.buffer) return 0;
    if (!this.isPlaying) return this.pauseOffset;
    return (this.ctx.currentTime - this.startTime) % this.buffer.duration;
  }

  public getDuration(): number {
    return this.buffer?.duration ?? 0;
  }

  public getRuntime() {
    return this.chain?.eq ?? this.ensurePreviewRuntime();
  }

  public async unlock() {
    const ctx = await soundDeskAudio.ensureRunning();
    this.ensure();
    if (!ctx) throw Error('This browser does not support Web Audio.');
  }

  public applyPreset(preset: SandboxPreset) {
    const eq = this.getRuntime();
    if (!eq) return;
    mixerSpec(preset).forEach((b, i) => {
      eq.setFilterType(i, b.type);
      eq.toggleBypass(i, false);
      eq.setFilterFrequency(i, b.frequency);
      eq.setFilterQ(i, b.Q);
      eq.setFilterGain(i, b.gain);
    });
  }

  public applyDsp(comp: SandboxPreset['comp'], master: number, bypass: boolean) {
    if (!this.chain || !this.ctx || !this.masterGain || !this.wetGain || !this.dryGain) return;
    setDynamics(this.chain, comp);
    this.masterGain.gain.value = master;
    this.wetGain.gain.setTargetAtTime(bypass ? 0 : 1, this.ctx.currentTime, 0.003);
    this.dryGain.gain.setTargetAtTime(bypass ? 1 : 0, this.ctx.currentTime, 0.003);
  }

  public async renderMix(comp: SandboxPreset['comp'], master: number, bypass: boolean) {
    const buffer = this.buffer;
    if (!buffer || !this.chain) throw Error('Load a source before exporting.');
    const offline = new OfflineAudioContext(2, buffer.length, buffer.sampleRate);
    const source = offline.createBufferSource(), volume = offline.createGain();
    source.buffer = buffer;
    volume.gain.value = master;
    volume.connect(offline.destination);
    if (bypass) source.connect(volume);
    else {
      const chain = processingChain(offline, structuredClone(this.chain.eq.spec));
      setDynamics(chain, comp);
      source.connect(chain.eq.input);
      chain.makeup.connect(volume);
    }
    source.start();
    const mix = await offline.startRendering();
    return new Blob([new Uint8Array(encodeWavBytes(mix.getChannelData(0), mix.getChannelData(1), mix.sampleRate)).buffer], { type: 'audio/wav' });
  }

  public dispose() {
    this.pause();
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  public getReductionDb(): number {
    return this.chain?.comp.reduction ?? 0;
  }
}

export const sharedSandboxAudio = new SandboxAudioEngine();



