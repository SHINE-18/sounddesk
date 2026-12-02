/**
 * Shared singleton Web Audio runtime for SoundDesk (lives outside React).
 *
 * Responsibilities:
 * - Own ONE lazy AudioContext across all pages (Learn, Mixer, Room, Challenges, Measure)
 * - Enforce click-to-start rule (never instantiates AudioContext prior to explicit unlock)
 * - Route all sound engines through one brickwall safety limiter (-1.5 dBFS, 20:1)
 * - Persist decoded track buffers and active transport deck state across route changes
 * - Pause active playback cleanly when browser tab loses focus
 * - Deduplicate AudioWorklet module registration on the shared context
 */

export type AudioEngineStatus = 'uninitialized' | 'suspended' | 'running' | 'closed';

export interface LoadedTrackBuffer {
  id: string;
  slotIndex: number;
  title: string;
  sourceType: 'builtin' | 'upload' | 'synth';
  sourceKey: string;
  buffer: AudioBuffer;
  duration: number;
  sampleRate: number;
  channels: number;
  loadedAt: number;
}

export interface PersistentMixerDeckState {
  activeSourceType: 'preset' | 'file';
  activePresetId: string;
  activeFileName: string;
  playing: boolean;
  positionSec: number;
  loop: boolean;
}

type PauseHandler = () => void;
type StatusListener = (status: AudioEngineStatus, pausedByHidden: boolean) => void;

class SoundDeskAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private safetyLimiter: DynamicsCompressorNode | null = null;
  private masterAnalyser: AnalyserNode | null = null;

  private readonly loadedWorklets = new WeakMap<AudioContext, Set<string>>();
  private readonly trackSlots = new Map<number, LoadedTrackBuffer>();
  private readonly pauseHandlers = new Map<string, PauseHandler>();
  private readonly statusListeners = new Set<StatusListener>();

  private pausedByVisibility = false;
  private visibilityBound = false;

  private deckState: PersistentMixerDeckState = {
    activeSourceType: 'preset',
    activePresetId: '',
    activeFileName: '',
    playing: false,
    positionSec: 0,
    loop: true,
  };

  constructor() {
    this.bindVisibilityListener();
  }

  private bindVisibilityListener(): void {
    if (this.visibilityBound || typeof document === 'undefined') return;
    this.visibilityBound = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        const hadActiveAudio = this.ctx !== null && this.ctx.state === 'running';
        if (hadActiveAudio) {
          this.pauseAll();
          this.pausedByVisibility = true;
          this.notifyListeners();
        }
      }
    });
  }

  private notifyListeners(): void {
    const status = this.getStatus();
    for (const listener of this.statusListeners) {
      listener(status, this.pausedByVisibility);
    }
  }

  /**
   * Returns current AudioContext lifecycle state without triggering creation.
   */
  public getStatus(): AudioEngineStatus {
    if (!this.ctx) return 'uninitialized';
    return this.ctx.state;
  }

  /**
   * Non-allocating peek at the shared AudioContext (returns null before user gesture).
   */
  public peekContext(): AudioContext | null {
    return this.ctx;
  }

  /**
   * Synchronous helper for Web Audio modules called inside click handlers or React effects
   * right after user interaction. Reuses the single shared AudioContext cleanly.
   */
  public ensureContextSync(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      this.masterGain = null;
      this.safetyLimiter = null;
      this.masterAnalyser = null;
      this.ensureMasterBus(this.ctx);
      this.ctx.addEventListener('statechange', () => {
        this.notifyListeners();
      });
    }

    this.ensureMasterBus(this.ctx);
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    this.pausedByVisibility = false;
    this.notifyListeners();
    return this.ctx;
  }

  /**
   * Lazily initializes (only from a user gesture path) and resumes the single shared AudioContext.
   */
  public async ensureRunning(): Promise<AudioContext> {
    if (typeof window === 'undefined') {
      throw new Error('Web Audio API is unavailable outside the browser.');
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      throw new Error('This browser does not support Web Audio API.');
    }

    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      this.masterGain = null;
      this.safetyLimiter = null;
      this.masterAnalyser = null;
      this.ensureMasterBus(this.ctx);
      this.ctx.addEventListener('statechange', () => {
        this.notifyListeners();
      });
    }

    this.ensureMasterBus(this.ctx);

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    this.pausedByVisibility = false;
    this.notifyListeners();
    return this.ctx;
  }

  private ensureMasterBus(ctx: AudioContext): void {
    if (this.masterGain && this.safetyLimiter && this.masterAnalyser) return;

    const gain = ctx.createGain();
    gain.gain.value = 1;

    // Hearing safety brickwall limiter permanently sits ahead of destination.
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -1.5;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.001;
    limiter.release.value = 0.06;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.8;

    gain.connect(limiter);
    limiter.connect(analyser);
    analyser.connect(ctx.destination);

    this.masterGain = gain;
    this.safetyLimiter = limiter;
    this.masterAnalyser = analyser;
  }

  /**
   * Returns the shared safety-limited master input node. Must be called after ensureRunning().
   */
  public getMasterInput(): GainNode {
    if (!this.ctx || !this.masterGain) {
      throw new Error('AudioContext not unlocked yet. Call ensureRunning() on user gesture.');
    }
    return this.masterGain;
  }

  public getMasterAnalyser(): AnalyserNode | null {
    return this.masterAnalyser;
  }

  /**
   * Registers an AudioWorklet processor URL at most once per shared AudioContext.
   */
  public async ensureWorkletModule(moduleUrl: string): Promise<AudioContext> {
    const ctx = await this.ensureRunning();
    let registered = this.loadedWorklets.get(ctx);
    if (!registered) {
      registered = new Set<string>();
      this.loadedWorklets.set(ctx, registered);
    }
    if (!registered.has(moduleUrl)) {
      await ctx.audioWorklet.addModule(moduleUrl);
      registered.add(moduleUrl);
    }
    return ctx;
  }

  /**
   * Decodes uploaded or fetched audio bytes using the shared AudioContext and stores in a channel slot.
   */
  public async decodeAndStoreTrack(
    slotIndex: number,
    arrayBuffer: ArrayBuffer,
    meta: { title: string; sourceType: 'builtin' | 'upload' | 'synth'; sourceKey: string },
  ): Promise<LoadedTrackBuffer> {
    const ctx = await this.ensureRunning();
    const buffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const entry: LoadedTrackBuffer = {
      id: `${meta.sourceType}:${meta.sourceKey}`,
      slotIndex,
      title: meta.title,
      sourceType: meta.sourceType,
      sourceKey: meta.sourceKey,
      buffer,
      duration: buffer.duration,
      sampleRate: buffer.sampleRate,
      channels: buffer.numberOfChannels,
      loadedAt: Date.now(),
    };
    this.trackSlots.set(slotIndex, entry);
    return entry;
  }

  public setTrackSlot(slotIndex: number, track: LoadedTrackBuffer): void {
    this.trackSlots.set(slotIndex, track);
  }

  public getTrackSlot(slotIndex = 0): LoadedTrackBuffer | null {
    return this.trackSlots.get(slotIndex) ?? null;
  }

  public getAllTracks(): LoadedTrackBuffer[] {
    return Array.from(this.trackSlots.values()).sort((a, b) => a.slotIndex - b.slotIndex);
  }

  public clearTrackSlot(slotIndex: number): void {
    this.trackSlots.delete(slotIndex);
  }

  public getDeckState(): PersistentMixerDeckState {
    return { ...this.deckState };
  }

  public updateDeckState(partial: Partial<PersistentMixerDeckState>): void {
    this.deckState = { ...this.deckState, ...partial };
  }

  public registerPauseHandler(idOrHandler: string | PauseHandler, maybeHandler?: PauseHandler): () => void {
    const id = typeof idOrHandler === 'string' ? idOrHandler : `anon-${this.pauseHandlers.size + 1}`;
    const handler = typeof idOrHandler === 'string' ? maybeHandler! : idOrHandler;
    this.pauseHandlers.set(id, handler);
    return () => {
      if (this.pauseHandlers.get(id) === handler) {
        this.pauseHandlers.delete(id);
      }
    };
  }

  public pauseOthers(exceptId: string): void {
    for (const [id, handler] of this.pauseHandlers.entries()) {
      if (id === exceptId) continue;
      try {
        handler();
      } catch {
        // Ignore handler failure.
      }
    }
  }

  public subscribe(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    listener(this.getStatus(), this.pausedByVisibility);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  public pauseAll(): void {
    for (const handler of this.pauseHandlers.values()) {
      try {
        handler();
      } catch {
        // Ignore handler cleanup failure so all engines still stop cleanly.
      }
    }
    this.deckState.playing = false;
  }

  public getDebugStats(): {
    status: AudioEngineStatus;
    loadedTrackCount: number;
    hasMasterLimiter: boolean;
    pausedByVisibility: boolean;
  } {
    return {
      status: this.getStatus(),
      loadedTrackCount: this.trackSlots.size,
      hasMasterLimiter: this.safetyLimiter !== null,
      pausedByVisibility: this.pausedByVisibility,
    };
  }
}

export const soundDeskAudio = new SoundDeskAudioEngine();
