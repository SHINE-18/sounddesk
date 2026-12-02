import { useEffect, useRef, useState } from 'react';
import { Disc, Download, Guitar, Mic, Piano, Play, Radio, Square, Upload } from 'lucide-react';
import { FREE_TRACKS, downloadFreeTrackWav, type FreeTrackInfo } from '../../audio/freeTracks';
import { REF_BANDS_SPEC, REF_TRACKS } from '../../data/pivotsAndRefs';
import { clamp, freqToX, trainerAudio, xToFreq, type StemKey } from '../../audio/trainerEngine';
import { useStationStore, type RefMixMode } from '../../store/useStationStore';

const STEMS: { k: StemKey; n: string }[] = [
  { k: 'kick', n: 'Kick' },
  { k: 'bass', n: 'Bass' },
  { k: 'chords', n: 'Keys / Gtr' },
  { k: 'lead', n: 'Lead Vocal' },
  { k: 'hats', n: 'Cymbals' }
];

function StemGlyph({ k }: { k: StemKey }) {
  const p = { size: 13, strokeWidth: 1.8 };
  if (k === 'kick') return <Disc {...p} />;
  if (k === 'bass') return <Guitar {...p} />;
  if (k === 'chords') return <Piano {...p} />;
  if (k === 'lead') return <Mic {...p} />;
  return <Radio {...p} />;
}

export function ReferenceBenchLab() {
  const { refMode, setRefMode } = useStationStore();
  const [playing, setPlaying] = useState(false);
  const [customTrackName, setCustomTrackName] = useState<string | null>(null);
  const [mutedStems, setMutedStems] = useState<Record<StemKey, boolean>>({
    kick: false,
    bass: false,
    chords: false,
    lead: false,
    hats: false
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (playing) trainerAudio.updateRefMaster(refMode);
  }, [refMode, playing]);

  useEffect(() => {
    return () => {
      trainerAudio.stopReference();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const drawFrame = () => {
      const cv = canvasRef.current;
      if (!cv) return;
      const W = Math.max(320, Math.floor(cv.parentElement?.clientWidth || 640));
      const H = 250;
      if (cv.width !== W || cv.height !== H) {
        cv.width = W;
        cv.height = H;
      }
      const cx = cv.getContext('2d');
      if (!cx) return;

      cx.fillStyle = '#080B10';
      cx.fillRect(0, 0, W, H);
      [50, 100, 250, 500, 1000, 2500, 5000, 10000].forEach((f) => {
        const x = freqToX(f, W);
        cx.strokeStyle = '#141B29';
        cx.lineWidth = 1;
        cx.beginPath();
        cx.moveTo(x, 0);
        cx.lineTo(x, H - 18);
        cx.stroke();
        cx.fillStyle = '#5C677E';
        cx.font = '9.5px "JetBrains Mono", monospace';
        cx.textAlign = 'center';
        cx.fillText(f >= 1000 ? `${f / 1000}k` : String(f), x, H - 5);
      });

      cx.beginPath();
      for (let x = 0; x <= W; x += 4) {
        const f = xToFreq(x, W);
        const tNorm = clamp(0.72 - 0.12 * Math.log10(f / 80), 0.25, 0.82);
        const y = (H - 18) * (1 - tNorm);
        if (x === 0) cx.moveTo(x, y);
        else cx.lineTo(x, y);
      }
      cx.strokeStyle = 'rgba(243, 211, 140, 0.65)';
      cx.lineWidth = 2;
      cx.setLineDash([6, 4]);
      cx.stroke();
      cx.setLineDash([]);
      cx.fillStyle = '#F3D38C';
      cx.font = '9px "JetBrains Mono", monospace';
      cx.textAlign = 'right';
      cx.fillText('IDEAL REFERENCE TARGET ENVELOPE (-4.5 dB/oct)', W - 10, 18);

      const an = playing ? trainerAudio.getRefAnalyser() : null;
      if (an) {
        const bins = new Uint8Array(an.frequencyBinCount);
        an.getByteFrequencyData(bins);
        const sr = trainerAudio.getSampleRate();
        const bars = 88;
        for (let i = 0; i < bars; i++) {
          const x1 = (i / bars) * W;
          const x2 = ((i + 1) / bars) * W;
          const fc = xToFreq((x1 + x2) * 0.5, W);
          const bin = clamp(Math.round((fc / (sr / 2)) * bins.length), 0, bins.length - 1);
          const bH = (bins[bin] / 255) * (H - 22);
          cx.fillStyle = refMode === 'pro' ? 'rgba(28, 232, 181, 0.32)' : 'rgba(255, 77, 109, 0.32)';
          cx.fillRect(x1 + 1, H - 18 - bH, Math.max(2, x2 - x1 - 2), bH);
        }
      }

      if (playing && active) rafRef.current = requestAnimationFrame(drawFrame);
    };

    drawFrame();
    const onResize = () => { if (!playing) drawFrame(); };
    window.addEventListener('resize', onResize);
    return () => {
      active = false;
      window.removeEventListener('resize', onResize);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, refMode]);

  const togglePlay = () => {
    if (playing) {
      trainerAudio.stopReference();
      setPlaying(false);
    } else {
      trainerAudio.startReference(refMode, mutedStems, Boolean(customTrackName));
      setPlaying(true);
    }
  };

  const toggleStem = (k: StemKey) => {
    const nextMuted = !mutedStems[k];
    setMutedStems((prev) => ({ ...prev, [k]: nextMuted }));
    trainerAudio.setRefStemMute(k, nextMuted);
  };

  const onFileSelect = async (file?: File) => {
    if (!file) return;
    try {
      await trainerAudio.decodeUserTrack(file);
      setCustomTrackName(file.name);
      trainerAudio.startReference(refMode, mutedStems, true);
      setPlaying(true);
    } catch (e) {
      alert(`Could not decode audio file: ${(e as Error).message}`);
    }
  };

  const selectFreeRefTrack = (track: FreeTrackInfo) => {
    const ok = trainerAudio.loadCustomFreeTrack(track.id);
    if (!ok) return;
    setCustomTrackName(`${track.title} (CC0)`);
    trainerAudio.startReference(refMode, mutedStems, true);
    setPlaying(true);
  };

  return (
    <div className="ref-grid">
      <div className="ms-box">
        <div className="ms-box__hdr">
          <div>
            <span className="ms-box__title">Full-Band Mix Reference Bench</span>
            <div className="ms-box__sub">Compare Pro Target vs Common Live Mix Mistakes — or Drop Your Own Track</div>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              hidden
              onChange={(e) => void onFileSelect(e.target.files?.[0])}
            />
            {customTrackName && (
              <button
                className="btn btn--ghost btn--sm"
                onClick={() => {
                  trainerAudio.clearCustomTrack();
                  setCustomTrackName(null);
                  if (playing) trainerAudio.startReference(refMode, mutedStems, false);
                }}
              >
                Use Built-In Stems
              </button>
            )}
            <button className="btn btn--outline btn--sm" onClick={() => fileInputRef.current?.click()}>
              <Upload size={14} /> Load WAV / MP3
            </button>
          </div>
        </div>

        <div className="audition-bar">
          <div className="audition-transport">
            <button
              className={`play-fab${playing ? ' playing' : ''}`}
              id="refPlayBtn"
              onClick={togglePlay}
            >
              {playing ? <><Square size={13} fill="currentColor" /> STOP MIX</> : <><Play size={13} fill="currentColor" /> PLAY REFERENCE</>}
            </button>
            <span className="ms-box__sub">
              {customTrackName ? `Custom Track: ${customTrackName}` : 'Built-In 5-Stem Worship Band'}
            </span>
          </div>
          <div className="mode-switch" role="group" aria-label="Mix master comparison">
            {(
              [
                ['pro', 'Pro Target'],
                ['muddy', 'Muddy (250Hz)'],
                ['harsh', 'Harsh (3.2kHz)'],
                ['boomy', 'Boomy Subs']
              ] as [RefMixMode, string][]
            ).map(([m, label]) => (
              <button
                key={m}
                className={`mode-btn${refMode === m ? ' active' : ''}`}
                data-refmode={m}
                onClick={() => setRefMode(m)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="eq-canvas-wrap">
          <canvas ref={canvasRef} height={250} />
        </div>

        <div className="ms-box__body">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span className="ms-box__title" style={{ color: 'var(--ms-mint)' }}>Live Band Stem Separation</span>
            <span className="ms-box__sub">Mute stems to hear how instruments pocket cleanly</span>
          </div>
          <div className="stem-mixer" id="refStemMixer">
            {STEMS.map((s) => (
              <div key={s.k} className="stem-strip">
                <span className="stem-strip__name" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <StemGlyph k={s.k} /> {s.n}
                </span>
                <button
                  className={`stem-mute-btn${mutedStems[s.k] ? ' muted' : ''}`}
                  onClick={() => toggleStem(s.k)}
                >
                  {mutedStems[s.k] ? 'MUTED' : 'ACTIVE'}
                </button>
              </div>
            ))}
          </div>

          <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid var(--ms-border)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' }}>
              <span className="ms-box__title" style={{ color: 'var(--ms-gold)' }}>Free CC0 Practice Tracks (Load or Export WAV)</span>
              <span className="ms-box__sub">Audition any free arrangement against the −4.5 dB/oct curve</span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }} id="refFreeTrackBar">
              {FREE_TRACKS.map((tr) => {
                const labelName = `${tr.title} (CC0)`;
                const active = customTrackName === labelName;
                return (
                  <div
                    key={tr.id}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      border: `1px solid ${active ? 'var(--ms-gold)' : 'var(--ms-border)'}`,
                      borderRadius: '4px',
                      background: active ? 'var(--ms-gold-dim)' : 'var(--ms-bay)',
                      overflow: 'hidden'
                    }}
                  >
                    <button
                      className="btn btn--ghost btn--sm"
                      style={{ fontSize: '0.72rem', padding: '5px 9px', color: active ? 'var(--ms-gold)' : 'var(--ms-text)' }}
                      onClick={() => selectFreeRefTrack(tr)}
                    >
                      <Play size={11} fill="currentColor" aria-hidden="true" /> {tr.title}
                    </button>
                    <button
                      className="btn btn--ghost btn--sm"
                      title={`Download ${tr.filename}`}
                      aria-label={`Download ${tr.title} WAV`}
                      style={{ fontSize: '0.68rem', padding: '5px 7px', borderLeft: '1px solid var(--ms-border)' }}
                      onClick={() => downloadFreeTrackWav(tr)}
                    >
                      <Download size={12} aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="coach-stack">
        <div className="ms-box">
          <div className="ms-box__hdr">
            <span className="ms-box__title">Target Spectral Balance</span>
            <span className="ms-box__sub">Target: −14 LUFS · DR 9</span>
          </div>
          <div className="ms-box__body" id="refBandBars">
            {REF_BANDS_SPEC.map((b) => {
              const val = b[refMode];
              const diff = Math.abs(val - b.target);
              const col = diff < 8 ? 'var(--ms-mint)' : val > b.target ? 'var(--ms-red)' : 'var(--ms-gold)';
              return (
                <div key={b.lbl} style={{ marginBottom: '9px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)', fontSize: '0.7rem', marginBottom: '4px' }}>
                    <span style={{ color: 'var(--ms-sub)' }}>{b.lbl}</span>
                    <span style={{ color: col }}>
                      {val}% {diff >= 8 ? (val > b.target ? '(OVERLOADED)' : '(THIN)') : '(BALANCED)'}
                    </span>
                  </div>
                  <div style={{ height: '6px', background: 'var(--ms-bay)', borderRadius: '3px', overflow: 'hidden', border: '1px solid var(--ms-border)' }}>
                    <div style={{ width: `${val}%`, height: '100%', background: col, transition: 'width 0.25s' }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="ms-box">
          <div className="ms-box__hdr">
            <span className="ms-box__title" style={{ color: 'var(--ms-mint)' }}>Pro Reference Tracks · What to Listen For</span>
          </div>
          <div className="ms-box__body">
            <div className="ref-bench-list" id="refSongList">
              {REF_TRACKS.map((t) => (
                <div key={t.song} className="ref-track-card">
                  <div className="ref-track-card__top">
                    <span className="ref-track-card__song">{t.song}</span>
                    <span className="ref-track-card__focus">{t.focus}</span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--ms-sub)', lineHeight: 1.45 }}>{t.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

