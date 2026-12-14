import { soundDeskAudio } from './audioEngine';
import type { FxBlockId, InstrumentRole } from '../audio/fxPresets';
import type { MixerTrackState } from '../store/useMixerStore';

interface TrackNodeGraph {
  inputGain: GainNode;
  gateNode: AudioNode;
  gateWorklet: AudioWorkletNode | null;
  eqIn: GainNode;
  hpf: BiquadFilterNode;
  low: BiquadFilterNode;
  lowMid: BiquadFilterNode;
  highMid: BiquadFilterNode;
  high: BiquadFilterNode;
  eqOut: GainNode;
  compNode: DynamicsCompressorNode;
  panNode: StereoPannerNode;
  faderGain: GainNode;
  reverbSend: GainNode;
  delaySend: GainNode;
  analyser: AnalyserNode;
  orderKey: string;
}

function dbToGain(db: number): number {
  if (db <= -59) return 0;
  return Math.pow(10, db / 20);
}

export function extractWaveformPeaks(buffer: AudioBuffer, bins = 64): number[] {
  const data = buffer.getChannelData(0);
  const step = Math.max(1, Math.floor(data.length / bins));
  const peaks: number[] = [];
  for (let i = 0; i < bins; i++) {
    const start = i * step;
    const end = Math.min(data.length, start + step);
    let max = 0;
    for (let j = start; j < end; j++) {
      const abs = Math.abs(data[j]);
      if (abs > max) max = abs;
    }
    peaks.push(Number(Math.max(0.05, Math.min(1, max)).toFixed(3)));
  }
  return peaks;
}

export function buildSyntheticStemBuffer(ctx: AudioContext, role: InstrumentRole, durationSec = 10.9): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * durationSec);
  const buf = ctx.createBuffer(2, len, sr);
  const left = buf.getChannelData(0);
  const right = buf.getChannelData(1);

  const beatSec = 60 / 88;
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const beatPos = (t % beatSec) / beatSec;
    const barPos = (t % (beatSec * 4)) / (beatSec * 4);
    let sample = 0;

    if (role === 'kick') {
      if (beatPos < 0.28) {
        const env = Math.exp(-beatPos * 18);
        const freq = 48 + 90 * Math.exp(-beatPos * 28);
        sample = Math.sin(2 * Math.PI * freq * t) * env * 0.75;
      }
    } else if (role === 'snare') {
      const hit = (t % (beatSec * 2)) / (beatSec * 2);
      if (hit > 0.48 && hit < 0.72) {
        const dt = hit - 0.48;
        const env = Math.exp(-dt * 24);
        const noise = ((Math.sin(i * 12.9898) * 43758.5453) % 1) * 0.5;
        sample = (Math.sin(2 * Math.PI * 195 * t) * 0.4 + noise) * env * 0.6;
      }
    } else if (role === 'bass') {
      const root = barPos < 0.5 ? 55 : 65.41;
      const env = 0.6 + 0.4 * Math.exp(-beatPos * 5);
      sample = (Math.sin(2 * Math.PI * root * t) * 0.7 + Math.sin(2 * Math.PI * root * 2 * t) * 0.25) * env * 0.45;
    } else if (role === 'acoustic') {
      const env = Math.exp(-beatPos * 4.5);
      const freqs = [196, 293.66, 392, 493.88];
      let chord = 0;
      for (const f of freqs) chord += Math.sin(2 * Math.PI * f * t) * 0.14;
      sample = chord * env * 0.65;
    } else if (role === 'keys') {
      const padFreqs = barPos < 0.5 ? [220, 261.63, 329.63] : [196, 246.94, 293.66];
      let pad = 0;
      for (const f of padFreqs) pad += Math.sin(2 * Math.PI * f * t) * 0.16;
      sample = pad * (0.7 + 0.3 * Math.sin(2 * Math.PI * 0.25 * t));
    } else {
      // vocal phrase with pauses so gate & reverb are clearly audible
      const phraseEnv = Math.sin(Math.PI * Math.min(1, (barPos * 1.3) % 1));
      const syllable = beatPos < 0.7 ? 1 : 0.08;
      const f0 = barPos < 0.5 ? 293.66 : 329.63;
      const formant =
        Math.sin(2 * Math.PI * f0 * t) * 0.45 +
        Math.sin(2 * Math.PI * f0 * 2 * t) * 0.28 +
        Math.sin(2 * Math.PI * 950 * t) * 0.12;
      sample = formant * phraseEnv * syllable * 0.48;
    }

    left[i] = sample;
    right[i] = sample;
  }

  return buf;
}

function buildReverbImpulse(ctx: AudioContext, decaySec = 1.6): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * decaySec);
  const ir = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const env = Math.exp((-6.91 * t) / decaySec);
      data[i] = (Math.random() * 2 - 1) * env * 0.45;
    }
  }
  return ir;
}

class MultitrackAudioEngine {
  private ctx: AudioContext | null = null;
  private workletReady = false;
  private nodes = new Map<string, TrackNodeGraph>();
  private buffers = new Map<string, AudioBuffer>();
  private activeSources = new Map<string, AudioBufferSourceNode>();

  private reverbInput: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private delayInput: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private delayFilter: BiquadFilterNode | null = null;

  private isPlaying = false;
  private playStartCtxTime = 0;
  private playStartOffset = 0;
  private unregisterPause: (() => void) | null = null;

  private async ensureReady(): Promise<AudioContext> {
    const ctx = await soundDeskAudio.ensureRunning();
    if (!this.workletReady) {
      try {
        await soundDeskAudio.ensureWorkletModule('/gate-processor.js');
        this.workletReady = true;
      } catch {
        this.workletReady = false;
      }
    }

    if (this.ctx !== ctx) {
      this.ctx = ctx;
      this.nodes.clear();
      this.setupFxBuses(ctx);
    }

    if (!this.unregisterPause) {
      this.unregisterPause = soundDeskAudio.registerPauseHandler('multitrack', () => {
        this.pause();
      });
    }

    return ctx;
  }

  private setupFxBuses(ctx: AudioContext): void {
    const masterIn = soundDeskAudio.getMasterInput();

    this.reverbInput = ctx.createGain();
    this.convolver = ctx.createConvolver();
    this.convolver.buffer = buildReverbImpulse(ctx, 1.6);
    const reverbReturn = ctx.createGain();
    reverbReturn.gain.value = 0.85;
    this.reverbInput.connect(this.convolver);
    this.convolver.connect(reverbReturn);
    reverbReturn.connect(masterIn);

    this.delayInput = ctx.createGain();
    this.delayNode = ctx.createDelay(2.0);
    this.delayNode.delayTime.value = (60 / 88) * 0.5;
    this.delayFeedback = ctx.createGain();
    this.delayFeedback.gain.value = 0.35;
    this.delayFilter = ctx.createBiquadFilter();
    this.delayFilter.type = 'lowpass';
    this.delayFilter.frequency.value = 2800;
    const delayReturn = ctx.createGain();
    delayReturn.gain.value = 0.75;

    this.delayInput.connect(this.delayNode);
    this.delayNode.connect(this.delayFilter);
    this.delayFilter.connect(this.delayFeedback);
    this.delayFeedback.connect(this.delayNode);
    this.delayFilter.connect(delayReturn);
    delayReturn.connect(masterIn);
  }

  private ensureTrackGraph(ctx: AudioContext, track: MixerTrackState): TrackNodeGraph {
    const existing = this.nodes.get(track.id);
    if (existing) return existing;

    const inputGain = ctx.createGain();

    let gateNode: AudioNode;
    let gateWorklet: AudioWorkletNode | null = null;
    if (this.workletReady) {
      try {
        gateWorklet = new AudioWorkletNode(ctx, 'sounddesk-gate');
        gateNode = gateWorklet;
      } catch {
        gateNode = ctx.createGain();
      }
    } else {
      gateNode = ctx.createGain();
    }

    const eqIn = ctx.createGain();
    const hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass';
    const low = ctx.createBiquadFilter();
    low.type = 'lowshelf';
    low.frequency.value = 100;
    const lowMid = ctx.createBiquadFilter();
    lowMid.type = 'peaking';
    lowMid.frequency.value = 320;
    lowMid.Q.value = 1.2;
    const highMid = ctx.createBiquadFilter();
    highMid.type = 'peaking';
    highMid.frequency.value = 2800;
    highMid.Q.value = 1.2;
    const high = ctx.createBiquadFilter();
    high.type = 'highshelf';
    high.frequency.value = 8000;
    const eqOut = ctx.createGain();

    eqIn.connect(hpf);
    hpf.connect(low);
    low.connect(lowMid);
    lowMid.connect(highMid);
    highMid.connect(high);
    high.connect(eqOut);

    const compNode = ctx.createDynamicsCompressor();
    const panNode = ctx.createStereoPanner();
    const faderGain = ctx.createGain();
    const reverbSend = ctx.createGain();
    const delaySend = ctx.createGain();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;

    faderGain.connect(analyser);
    analyser.connect(soundDeskAudio.getMasterInput());
    if (this.reverbInput) {
      faderGain.connect(reverbSend);
      reverbSend.connect(this.reverbInput);
    }
    if (this.delayInput) {
      faderGain.connect(delaySend);
      delaySend.connect(this.delayInput);
    }

    const graph: TrackNodeGraph = {
      inputGain,
      gateNode,
      gateWorklet,
      eqIn,
      hpf,
      low,
      lowMid,
      highMid,
      high,
      eqOut,
      compNode,
      panNode,
      faderGain,
      reverbSend,
      delaySend,
      analyser,
      orderKey: '',
    };

    this.nodes.set(track.id, graph);
    this.rewireChain(graph, track.fxOrder);
    return graph;
  }

  private getFxEndpoints(graph: TrackNodeGraph, id: FxBlockId): { inNode: AudioNode; outNode: AudioNode } {
    if (id === 'gate') return { inNode: graph.gateNode, outNode: graph.gateNode };
    if (id === 'eq') return { inNode: graph.eqIn, outNode: graph.eqOut };
    return { inNode: graph.compNode, outNode: graph.compNode };
  }

  private rewireChain(graph: TrackNodeGraph, order: FxBlockId[]): void {
    const key = order.join('>');
    if (graph.orderKey === key) return;

    try {
      graph.inputGain.disconnect();
      graph.gateNode.disconnect();
      graph.eqOut.disconnect();
      graph.compNode.disconnect();
    } catch {
      // ignore disconnect on fresh nodes
    }

    let prev: AudioNode = graph.inputGain;
    for (const fxId of order) {
      const { inNode, outNode } = this.getFxEndpoints(graph, fxId);
      prev.connect(inNode);
      prev = outNode;
    }
    prev.connect(graph.panNode);
    graph.panNode.connect(graph.faderGain);
    graph.orderKey = key;
  }

  public syncTracks(tracks: MixerTrackState[], bpm: number): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const hasSolo = tracks.some((t) => t.solo);

    if (this.delayNode) {
      const eighthSec = Math.max(0.05, Math.min(1.5, (60 / Math.max(40, bpm)) * 0.5));
      this.delayNode.delayTime.setTargetAtTime(eighthSec, ctx.currentTime, 0.02);
    }

    for (const track of tracks) {
      const graph = this.ensureTrackGraph(ctx, track);
      this.rewireChain(graph, track.fxOrder);

      graph.inputGain.gain.setTargetAtTime(dbToGain(track.gainDb), ctx.currentTime, 0.015);
      graph.panNode.pan.setTargetAtTime(track.pan, ctx.currentTime, 0.015);

      const audible = !track.mute && (!hasSolo || track.solo);
      graph.faderGain.gain.setTargetAtTime(audible ? dbToGain(track.faderDb) : 0, ctx.currentTime, 0.015);

      // Gate params
      if (graph.gateWorklet) {
        const params = graph.gateWorklet.parameters as unknown as Map<string, AudioParam>;
        params.get('thresholdDb')?.setValueAtTime(track.gate.thresholdDb, ctx.currentTime);
        params.get('rangeDb')?.setValueAtTime(track.gate.rangeDb, ctx.currentTime);
        params.get('attackMs')?.setValueAtTime(track.gate.attackMs, ctx.currentTime);
        params.get('releaseMs')?.setValueAtTime(track.gate.releaseMs, ctx.currentTime);
        params.get('bypass')?.setValueAtTime(track.chainBypass || track.gate.bypass ? 1 : 0, ctx.currentTime);
      }

      // EQ params (bypassed -> flat)
      const eqBypass = track.chainBypass || track.eq.bypass;
      graph.hpf.frequency.setTargetAtTime(eqBypass ? 0 : track.eq.hpfHz, ctx.currentTime, 0.015);
      graph.low.frequency.setTargetAtTime(track.eq.lowHz, ctx.currentTime, 0.015);
      graph.low.gain.setTargetAtTime(eqBypass ? 0 : track.eq.lowGainDb, ctx.currentTime, 0.015);
      graph.lowMid.frequency.setTargetAtTime(track.eq.lowMidHz, ctx.currentTime, 0.015);
      graph.lowMid.gain.setTargetAtTime(eqBypass ? 0 : track.eq.lowMidGainDb, ctx.currentTime, 0.015);
      graph.lowMid.Q.setTargetAtTime(track.eq.lowMidQ, ctx.currentTime, 0.015);
      graph.highMid.frequency.setTargetAtTime(track.eq.highMidHz, ctx.currentTime, 0.015);
      graph.highMid.gain.setTargetAtTime(eqBypass ? 0 : track.eq.highMidGainDb, ctx.currentTime, 0.015);
      graph.highMid.Q.setTargetAtTime(track.eq.highMidQ, ctx.currentTime, 0.015);
      graph.high.frequency.setTargetAtTime(track.eq.highHz, ctx.currentTime, 0.015);
      graph.high.gain.setTargetAtTime(eqBypass ? 0 : track.eq.highGainDb, ctx.currentTime, 0.015);

      // Comp params
      const compBypass = track.chainBypass || track.comp.bypass;
      graph.compNode.threshold.setTargetAtTime(compBypass ? 0 : track.comp.thresholdDb, ctx.currentTime, 0.015);
      graph.compNode.ratio.setTargetAtTime(compBypass ? 1 : track.comp.ratio, ctx.currentTime, 0.015);
      graph.compNode.attack.setTargetAtTime(track.comp.attackMs / 1000, ctx.currentTime, 0.015);
      graph.compNode.release.setTargetAtTime(track.comp.releaseMs / 1000, ctx.currentTime, 0.015);

      // Sends
      const revVal = track.chainBypass || track.sends.reverbBypass ? 0 : track.sends.reverb;
      const delVal = track.chainBypass || track.sends.delayBypass ? 0 : track.sends.delay;
      graph.reverbSend.gain.setTargetAtTime(revVal, ctx.currentTime, 0.015);
      graph.delaySend.gain.setTargetAtTime(delVal, ctx.currentTime, 0.015);
    }
  }

  public async loadTrackFile(trackId: string, file: File): Promise<{ durationSec: number; peaks: number[] }> {
    const ctx = await this.ensureReady();
    const bytes = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(bytes.slice(0));
    this.buffers.set(trackId, decoded);
    return {
      durationSec: decoded.duration,
      peaks: extractWaveformPeaks(decoded, 64),
    };
  }

  get playing() { return this.isPlaying; }

  private playRequest = 0;

  public async play(
    tracks: MixerTrackState[],
    fromSec: number,
    bpm: number,
    loopEnabled: boolean,
    loopStartSec: number,
    loopEndSec: number,
  ): Promise<void> {
    const request = ++this.playRequest;
    const ctx = await this.ensureReady();
    if (request !== this.playRequest) return;
    this.stopSourcesOnly();
    this.syncTracks(tracks, bpm);

    const safeFrom = Math.max(0, fromSec);
    const pending: [AudioBufferSourceNode, number][] = [];
    this.playStartOffset = safeFrom;
    this.isPlaying = true;

    for (const track of tracks) {
      let buf = this.buffers.get(track.id);
      if (!buf) {
        buf = buildSyntheticStemBuffer(ctx, track.role, 10.9);
        this.buffers.set(track.id, buf);
      }

      const graph = this.ensureTrackGraph(ctx, track);
      const src = ctx.createBufferSource();
      src.buffer = buf;

      if (loopEnabled && loopEndSec > loopStartSec) {
        src.loop = true;
        src.loopStart = Math.max(0, loopStartSec);
        src.loopEnd = Math.min(buf.duration, loopEndSec);
      }

      src.connect(graph.inputGain);
      const offset = (safeFrom + track.clip.offsetSec) % Math.max(0.1, buf.duration);
      pending.push([src,offset]);
      src.onended = () => {
        if (this.activeSources.get(track.id) !== src) return;
        src.disconnect();
        this.activeSources.delete(track.id);
        if (!this.activeSources.size) this.stop();
      };
      this.activeSources.set(track.id, src);
    }
    this.playStartCtxTime = ctx.currentTime + .02;
    for (const [src,offset] of pending) src.start(this.playStartCtxTime, offset);
  }

  private stopSourcesOnly(): void {
    this.playRequest++;
    for (const src of this.activeSources.values()) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // ignore already-stopped sources
      }
    }
    this.activeSources.clear();
  }

  public pause(): number {
    const current = this.getPlayheadSec(false, 0, 10.9);
    this.stopSourcesOnly();
    this.playStartOffset = current;
    this.isPlaying = false;
    return current;
  }

  public stop(): number {
    this.stopSourcesOnly();
    this.playStartOffset = 0;
    this.isPlaying = false;
    return 0;
  }

  public getPlayheadSec(loopEnabled: boolean, loopStartSec: number, loopEndSec: number): number {
    if (!this.isPlaying || !this.ctx) return this.playStartOffset;
    const elapsed = Math.max(0, this.ctx.currentTime - this.playStartCtxTime);
    const raw = this.playStartOffset + elapsed;
    if (loopEnabled && loopEndSec > loopStartSec) {
      const span = loopEndSec - loopStartSec;
      if (raw >= loopStartSec) {
        return loopStartSec + ((raw - loopStartSec) % span);
      }
    }
    return raw;
  }

  public getTrackMeter(trackId: string): { levelNorm: number; grDb: number } {
    const graph = this.nodes.get(trackId);
    if (!graph || !this.isPlaying) return { levelNorm: 0, grDb: 0 };
    const data = new Uint8Array(graph.analyser.frequencyBinCount);
    graph.analyser.getByteTimeDomainData(data);
    let peak = 0;
    for (let i = 0; i < data.length; i++) {
      const v = Math.abs(data[i] - 128) / 128;
      if (v > peak) peak = v;
    }
    return {
      levelNorm: Math.min(1, peak * 1.4),
      grDb: graph.compNode.reduction ?? 0,
    };
  }
}

export const multitrackAudio = new MultitrackAudioEngine();

