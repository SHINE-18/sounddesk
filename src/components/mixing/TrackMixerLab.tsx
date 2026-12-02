import { useEffect, useRef, useState } from 'react';
import { Download, Pause, Play, RotateCcw, Square, Upload, Volume2 } from 'lucide-react';
import { FREE_TRACKS, downloadFreeTrackWav, type FreeTrackInfo } from '../../audio/freeTracks';
import { sharedSandboxAudio } from '../../audio/sandboxEngine';
import { SANDBOX_PRESETS, type SandboxPreset } from '../../audio/mixerPresets';
import { soundDeskAudio } from '../../audio-engine/audioEngine';
import { useAppStore } from '../../store/useAppStore';
import { MixerEq } from './MixerEq';
import '../../styles/track-mixer.css';

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export default function TrackMixerLab() {
  const sandboxAudio = sharedSandboxAudio;
  const loadedTrackMeta = useAppStore((s) => s.loadedTrackMeta);
  const setLoadedTrackMeta = useAppStore((s) => s.setLoadedTrackMeta);
  const setActiveDeckSelection = useAppStore((s) => s.setActiveDeckSelection);
  const activeDeckSelection = useAppStore((s) => s.activeDeckSelection);

  const [exporting, setExporting] = useState(false);
  const intent = useRef(0);
  const mounted = useRef(false);
  const presetChange = useRef(false);
  const [comp, setComp] = useState<SandboxPreset['comp']>({ ...SANDBOX_PRESETS.flat.comp });
  const [masterVol, setMasterVol] = useState(0.8);
  const [bypass, setBypass] = useState(false);
  const [presetKey, setPresetKey] = useState('flat');

  const initialSlot = soundDeskAudio.getTrackSlot(0);
  const matchedInitialTrack = initialSlot?.sourceKey
    ? FREE_TRACKS.find((t) => t.id === initialSlot.sourceKey)
    : undefined;
  const [playing, setPlaying] = useState(() => sandboxAudio.isPlaying);
  const [fileLabel, setFileLabel] = useState(
    () =>
      matchedInitialTrack?.title ??
      loadedTrackMeta?.title ??
      initialSlot?.title ??
      activeDeckSelection?.title ??
      'Test Signal: Drum Pattern (Ready)',
  );
  const [statusMsg, setStatusMsg] = useState(() =>
    sandboxAudio.isPlaying
      ? 'Playing'
      : initialSlot
        ? 'Loaded track preserved across views — press Play to continue'
        : 'Click Play or choose a signal to begin audio engine',
  );
  const [grDb, setGrDb] = useState(0);
  const [curSec, setCurSec] = useState(() => sandboxAudio.getCurrentSec());
  const [totSec, setTotSec] = useState(() => initialSlot?.duration ?? sandboxAudio.getDuration());
  const [activeTrack, setActiveTrack] = useState<FreeTrackInfo | null>(() => {
    const id = initialSlot?.sourceKey ?? activeDeckSelection?.id;
    return id ? FREE_TRACKS.find((t) => t.id === id) ?? null : null;
  });

  const fileInRef = useRef<HTMLInputElement | null>(null);
  const waveCvRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    mounted.current = true;
    const unsubscribeEq = sandboxAudio.getRuntime()?.on('filtersChanged', () => {
      if (!presetChange.current) setPresetKey('custom');
    });
    const unsubscribeAudio = soundDeskAudio.subscribe(() => {
      if (!mounted.current) return;
      if (!sandboxAudio.isPlaying) {
        setPlaying(false);
      }
    });
    return () => {
      mounted.current = false;
      intent.current++;
      unsubscribeEq?.();
      unsubscribeAudio();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [sandboxAudio]);

  useEffect(() => {
    sandboxAudio.applyDsp(comp, masterVol, bypass);
  }, [sandboxAudio, comp, masterVol, bypass]);

  useEffect(() => {
    let active = true;
    const render = () => {
      if (!active) return;
      setGrDb(sandboxAudio.getReductionDb());
      if (sandboxAudio.isPlaying) {
        setCurSec(sandboxAudio.getCurrentSec());
      }

      const an = sandboxAudio.getAnalyser();
      const wCv = waveCvRef.current;
      if (an && wCv) {
        const wCtx = wCv.getContext('2d');
        if (wCtx) {
          const timeData = new Uint8Array(an.fftSize);
          an.getByteTimeDomainData(timeData);
          const w = Math.max(1, wCv.offsetWidth), h = 80;
          if (wCv.width !== w) wCv.width = w;
          wCtx.fillStyle = '#0B0B10';
          wCtx.fillRect(0, 0, w, h);
          wCtx.strokeStyle = '#36B37E';
          wCtx.lineWidth = 1.5;
          wCtx.beginPath();
          const sw = w / timeData.length;
          for (let i = 0; i < timeData.length; i++) {
            const y = ((timeData[i] / 128) * h) / 2;
            if (i === 0) wCtx.moveTo(0, y);
            else wCtx.lineTo(i * sw, y);
          }
          wCtx.stroke();
        }
      }
      if (playing) rafRef.current = requestAnimationFrame(render);
    };

    render();
    return () => {
      active = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [playing]);

  const stop = () => {
    intent.current++;
    sandboxAudio.stop();
    setPlaying(false);
    setCurSec(0);
  };

  async function playSource(load?: () => number | Promise<number>, label?: string, track: FreeTrackInfo | null = null) {
    const version = ++intent.current;
    if (load) {
      sandboxAudio.stop();
      setPlaying(false);
      setCurSec(0);
    }
    try {
      await sandboxAudio.unlock();
      if (version !== intent.current) return;
      if (load) {
        const duration = await load();
        if (version !== intent.current || !duration) return;
        const slot = soundDeskAudio.getTrackSlot(0);
        const resolvedLabel = label || slot?.title || 'Audio source';
        setFileLabel(resolvedLabel);
        setActiveTrack(track);
        if (slot) {
          setLoadedTrackMeta({
            slotIndex: 0,
            title: track?.title ?? resolvedLabel,
            sourceType: slot.sourceType,
            sourceKey: slot.sourceKey,
            duration: slot.duration,
            loadedAt: slot.loadedAt,
          });
        }
        setActiveDeckSelection({
          kind: track ? 'free-track' : slot?.sourceType === 'upload' ? 'upload' : 'preset',
          id: track?.id ?? slot?.sourceKey ?? resolvedLabel,
          title: track?.title ?? resolvedLabel,
        });
      }
      setTotSec(sandboxAudio.play());
      setPlaying(true);
      setStatusMsg('Playing');
    } catch {
      if (version === intent.current) setStatusMsg('Could not open this audio source. Try a supported file or a built-in track.');
    }
  }
  const togglePlay = () => {
    if (!playing) { void playSource(); return; }
    intent.current++;
    sandboxAudio.pause();
    setCurSec(sandboxAudio.getCurrentSec());
    setPlaying(false);
    setStatusMsg('Paused');
  };
  const triggerSignal = (kind: 'drums' | 'pink' | 'sweep', label: string) =>
    playSource(() => sandboxAudio.loadTestSignal(kind), label);
  const selectFreeTrack = (track: FreeTrackInfo) =>
    playSource(() => sandboxAudio.loadFreeTrack(track.id), track.title, track);
  const handleUpload = (file?: File) => {
    if (file) void playSource(() => sandboxAudio.decodeFile(file), file.name);
  };

  async function exportMix() {
    setExporting(true);
    try {
      const blob = await sandboxAudio.renderMix(comp, masterVol, bypass);
      if (!mounted.current) return;
      const url = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = url; link.download = 'sounddesk-mix.wav'; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatusMsg('Mix WAV exported.');
    } catch { if (mounted.current) setStatusMsg('Could not render the mix WAV.'); }
    finally { if (mounted.current) setExporting(false); }
  }

  const applyPreset = (key: string) => {
    const p = SANDBOX_PRESETS[key];
    if (!p) return;
    setPresetKey(key);
    presetChange.current = true;
    try { sandboxAudio.applyPreset(p); } finally { presetChange.current = false; }
    setComp({ ...p.comp });
    setStatusMsg(`Applied preset: ${key}`);
  };

  const progressPct = totSec > 0 ? (curSec / totSec) * 100 : 0;

  return (
    <div className="track-mixer">
      <div className="mixer-deck">
        <section className="card source-card" style={{ marginBottom: 'var(--sp-3)' }}>
          <div className="source-card__header">
            <h2 className="source-card__title">Track Mixer</h2>
            <div className="source-actions">
              <input
                ref={fileInRef}
                type="file"
                className="file-input-hidden"
                accept="audio/*"
                onChange={e=>{handleUpload(e.target.files?.[0]); e.target.value='';}}
              />
              <button className="btn btn--outline btn--sm" onClick={() => fileInRef.current?.click()}>
                <Upload size={14} aria-hidden="true" /> Upload Track
              </button>
              <button className="btn btn--ghost btn--sm" onClick={() => triggerSignal('pink', 'Test Signal: Pink Noise')}>
                Pink Noise
              </button>
              <button className="btn btn--ghost btn--sm" onClick={() => triggerSignal('sweep', 'Test Signal: 20Hz–20kHz Sweep')}>
                Sine Sweep
              </button>
              <button className="btn btn--ghost btn--sm" onClick={() => triggerSignal('drums', 'Test Signal: Drum Pattern')}>
                Drum Pattern
              </button>
            </div>
          </div>

          <div className="file-name">{fileLabel}</div><small role="status">{statusMsg}</small>

          <div className="transport">
            <button className="transport__btn" title="Stop" aria-label="Stop playback" onClick={stop}>
              <Square size={16} fill="currentColor" aria-hidden="true" />
            </button>
            <button
              className={`transport__btn transport__btn--play${playing ? ' playing' : ''}`}
              aria-label={playing ? 'Pause playback' : 'Play audio'}
              onClick={togglePlay}
            >
              {playing ? <Pause size={20} fill="currentColor" aria-hidden="true" /> : <Play size={20} fill="currentColor" aria-hidden="true" />}
            </button>
          </div>

          <div className="playback-progress">
            <input type="range" aria-label="Playback position" min="0" max="100" step=".1" disabled={!totSec} value={progressPct}
              onChange={e=>{sandboxAudio.seekRatio(+e.target.value/100);setCurSec(sandboxAudio.getCurrentSec());}}/>
            <div className="progress-time">
              <span>{fmtTime(curSec)}</span>
              <span>{fmtTime(totSec)}</span>
            </div>
          </div>

          <div className="volume-control">
            <span className="volume-control__icon"><Volume2 size={16} aria-hidden="true" /></span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              aria-label="Master volume"
              value={masterVol}
              onChange={(e) => setMasterVol(parseFloat(e.target.value))}
            />
            <span className="volume-control__value">{Math.round(masterVol * 100)}%</span>
          </div>

          <details className="free-tracks-section" open><summary>Practice tracks · 6 CC0 stereo mixes</summary>
            <div className="free-tracks-grid" id="freeTrackLibrary">
              {FREE_TRACKS.map((tr) => {
                const isActive = activeTrack?.id === tr.id;
                return (
                  <div key={tr.id} className={`free-track-cell${isActive ? ' active' : ''}`}>
                    <div>
                      <div className="free-track-cell__top">
                        <span className="free-track-cell__name">{tr.title}</span>
                        <span className="free-track-cell__meta">{tr.bpm} BPM</span>
                      </div>
                      <p className="free-track-cell__desc">{tr.subtitle}</p>
                    </div>
                    <div className="free-track-cell__actions">
                      <button
                        className={`btn btn--sm ${isActive ? 'btn--primary' : 'btn--outline'}`}
                        onClick={() => selectFreeTrack(tr)}
                      >
                        <Play size={12} fill="currentColor" aria-hidden="true" />
                        {isActive && playing ? 'Loaded' : 'Mix Track'}
                      </button>
                      <button
                        className="btn btn--ghost btn--sm"
                        title={`Download ${tr.filename}`}
                        onClick={() => downloadFreeTrackWav(tr)}
                      >
                        <Download size={13} aria-hidden="true" /> Source WAV
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            {activeTrack && (
              <div className="free-track-tip">
                <div>
                  <strong style={{ color: 'var(--text)' }}>{activeTrack.focusTag}:</strong> {activeTrack.mixTip}
                </div>
                <button className="btn btn--outline btn--sm" onClick={() => applyPreset(activeTrack.suggestedPresetKey)}>
                  Apply Starter Fix
                </button>
              </div>
            )}
          </details>
        </section>

        <section className="visualizer-wrap" style={{ marginBottom: 'var(--sp-4)' }}>
          <div className="visualizer-label" style={{ padding: '4px 8px' }}>
            <span>Time-Domain Waveform</span>
          </div>
          <canvas ref={waveCvRef} height={80} style={{ width: '100%', display: 'block' }} />
        </section>

      <aside className="controls-bar">
        <div className="controls-bar__inner">
          <button className={`ab-toggle${bypass ? ' bypassed' : ''}`} onClick={() => setBypass((b) => !b)}>
            <span>A/B Compare:</span>
            <span className="ab-toggle__indicator">{bypass ? 'BYPASS (DRY AUDIO)' : 'PROCESSED (WET)'}</span>
          </button>

          <div className="preset-select-wrap">
            <select aria-label="Mixer preset" className="preset-select" value={presetKey} onChange={(e) => applyPreset(e.target.value)}>
              {presetKey === 'custom' && <option value="custom">Manual settings</option>}
              <option value="flat">Preset: Flat (Default)</option>
              <option value="vocal">Preset: Vocal Clarity</option>
              <option value="muddy">Preset: De-Mud Sanctuary</option>
              <option value="acoustic">Preset: Acoustic Guitar</option>
              <option value="kick">Preset: Punchy Kick</option>
              <option value="pastor">Preset: Pastor Speech</option>
            </select>
          </div>

          <button className="btn btn--ghost btn--sm" onClick={() => applyPreset('flat')}>
            <RotateCcw size={13} aria-hidden="true" /> Reset Flat
          </button>
          <button className="btn btn--outline btn--sm" disabled={!totSec || exporting} onClick={exportMix}><Download size={14}/> {exporting?'Rendering…':'Export mix WAV'}</button>
        </div>
      </aside>
        <MixerEq engine={sandboxAudio}/>
          <section className="card comp-card">
            <div className="comp-card__header">
              <div className="comp-card__title">
                Dynamics Compressor
              </div>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--muted)' }}>Dynamics</span>
            </div>

            <div className="comp-params">
              {[
                { k: 'thresh', lbl: 'Threshold', val: `${comp.thresh} dB`, min: -60, max: 0, step: 1 },
                { k: 'ratio', lbl: 'Ratio', val: `${comp.ratio.toFixed(1)} : 1`, min: 1, max: 20, step: 0.5 },
                { k: 'attack', lbl: 'Attack', val: `${comp.attack} ms`, min: 0, max: 100, step: 1 },
                { k: 'release', lbl: 'Release', val: `${comp.release} ms`, min: 10, max: 800, step: 10 },
                { k: 'knee', lbl: 'Knee', val: `${comp.knee} dB`, min: 0, max: 40, step: 1 },
                { k: 'makeup', lbl: 'Makeup Gain', val: `+${comp.makeup} dB`, min: 0, max: 18, step: 0.5 }
              ].map((p) => (
                <div key={p.k} className="param-slider">
                  <div className="param-slider__header">
                    <span className="param-slider__label">{p.lbl}</span>
                    <span className="param-slider__value">{p.val}</span>
                  </div>
                  <input
                    type="range"
                    min={p.min}
                    max={p.max}
                    step={p.step}
                    aria-label={p.lbl}
                    value={comp[p.k as keyof SandboxPreset['comp']]}
                    onChange={(e) => { const value=Number(e.target.value); setPresetKey('custom'); setComp(prev=>({...prev,[p.k]:value})); }}
                  />
                </div>
              ))}
            </div>

            <div className="gr-meter">
              <div className="gr-meter__header">
                <span className="gr-meter__label">Live Gain Reduction (GR)</span>
                <span className="gr-meter__value">
                  {bypass ? 'BYPASSED' : grDb < -0.1 ? `${grDb.toFixed(1)} dB` : '0.0 dB'}
                </span>
              </div>
              <div className="gr-meter__track">
                <div className="gr-meter__fill" style={{ width: `${Math.min(100, (Math.abs(grDb) / 24) * 100)}%` }} />
              </div>
              <div className="gr-meter__ticks">
                <span>-24dB</span><span>-18dB</span><span>-12dB</span><span>-6dB</span><span>-3dB</span><span>0dB</span>
              </div>
            </div>
          </section>
      </div>

      <details className="mixer-resources"><summary>Multitracks and open-source tools</summary>
        <p>Download practice stems from Cambridge and check the terms for each session. Open exported WAVs in a DAW for further editing.</p>
        <div>{[['Cambridge multitracks','https://www.cambridge-mt.com/ms/mtk/'],['Ardour','https://ardour.org/'],['openDAW','https://opendaw.studio/'],['ZL Equalizer','https://github.com/ZL-Audio/ZLEqualizer'],['LSP Plugins','https://lsp-plug.in/']].map(([label,url])=><a key={url} href={url} target="_blank" rel="noreferrer">{label} ↗</a>)}</div>
      </details>
    </div>
  );
}

