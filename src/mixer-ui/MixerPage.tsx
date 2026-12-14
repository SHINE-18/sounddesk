import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Columns,
  Layers,
  Pause,
  Play,
  Plus,
  Repeat,
  Sparkles,
  Square,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { StudioAudioNoticeBar } from '../components/StudioAudioNoticeBar';
import { multitrackAudio } from '../audio-engine/multitrackEngine';
import { ConsoleView } from './ConsoleView';
import { TrackView } from './TrackView';
import { TrackFxPanel } from './TrackFxPanel';
import { useT, type TranslationKey } from '../i18n';
import { useAppStore } from '../store/useAppStore';
import { useMixerStore } from '../store/useMixerStore';
import '../styles/mixing-station.css';

function formatSec(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const tenths = Math.floor((sec % 1) * 10);
  return `${m}:${s < 10 ? '0' : ''}${s}.${tenths}`;
}

export default function MixerPage() {
  const { t } = useT();
  const mixerPromptLessonId = useAppStore((s) => s.mixerPromptLessonId);
  const clearMixerPrompt = useAppStore((s) => s.clearMixerPrompt);

  const viewMode = useMixerStore((s) => s.viewMode);
  const setViewMode = useMixerStore((s) => s.setViewMode);
  const tracks = useMixerStore((s) => s.tracks);
  const selectedTrackId = useMixerStore((s) => s.selectedTrackId);
  const isPlaying = useMixerStore((s) => s.isPlaying);
  const playheadSec = useMixerStore((s) => s.playheadSec);
  const bpm = useMixerStore((s) => s.bpm);
  const loopEnabled = useMixerStore((s) => s.loopEnabled);
  const loopStartSec = useMixerStore((s) => s.loopStartSec);
  const loopEndSec = useMixerStore((s) => s.loopEndSec);
  const zoomPxPerSec = useMixerStore((s) => s.zoomPxPerSec);
  const setTransport = useMixerStore((s) => s.setTransport);
  const addTrack = useMixerStore((s) => s.addTrack);

  const [meters, setMeters] = useState<Record<string, number>>({});
  const [selectedGrDb, setSelectedGrDb] = useState(0);

  useEffect(() => {
    function stop() {
      multitrackAudio.stop();
      setTransport({ isPlaying:false, playheadSec:0 });
    }
    function onVisibility() { if (document.hidden) stop(); }
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      stop();
    };
  }, [setTransport]);

  // Sync live audio parameters whenever tracks or BPM change
  useEffect(() => {
    multitrackAudio.syncTracks(tracks, bpm);
  }, [tracks, bpm]);

  // Animation loop for playhead & meters while playing
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    const tick = () => {
      if (!multitrackAudio.playing) {
        setTransport({isPlaying:false,playheadSec:0});
        setMeters({});
        setSelectedGrDb(0);
        return;
      }
      const pos = multitrackAudio.getPlayheadSec(loopEnabled, loopStartSec, loopEndSec);
      setTransport({ playheadSec: pos });

      const nextMeters: Record<string, number> = {};
      for (const tr of tracks) {
        const m = multitrackAudio.getTrackMeter(tr.id);
        nextMeters[tr.id] = m.levelNorm;
        if (tr.id === selectedTrackId) {
          setSelectedGrDb(m.grDb);
        }
      }
      setMeters(nextMeters);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, loopEnabled, loopStartSec, loopEndSec, tracks, selectedTrackId, setTransport]);

  const [audioError,setAudioError] = useState(false);
  const startPlayback = async (from:number, loop=loopEnabled) => {
    setAudioError(false);
    try {
      await multitrackAudio.play(tracks, from, bpm, loop, loopStartSec, loopEndSec);
      if (multitrackAudio.playing) setTransport({ isPlaying: true });
    } catch {
      multitrackAudio.stop();
      setTransport({isPlaying:false});
      setAudioError(true);
    }
  };

  const handlePlayPause = async () => {
    if (isPlaying) {
      const pos = multitrackAudio.pause();
      setTransport({ isPlaying: false, playheadSec: pos });
    } else {
      await startPlayback(playheadSec);
    }
  };

  const handleStop = () => {
    const pos = multitrackAudio.stop();
    setTransport({ isPlaying: false, playheadSec: pos });
    setMeters({});
    setSelectedGrDb(0);
  };

  const handleSeek = async (sec: number) => {
    setTransport({ playheadSec: sec });
    if (isPlaying) {
      await startPlayback(sec);
    }
  };

  return (
    <main className="page-shell">
      <div className="container">
        <StudioAudioNoticeBar />

        <header className="workflow-header workflow-header--compact">
          <div>
            <h1>{t('mixer.workspaceTitle')}</h1>
            <details><summary>About your tracks</summary>{t('mixer.trackPersistenceInfo')}</details>
          </div>
          <div className="workflow-header__actions">
            <Link to="/analog" className="btn btn--outline btn--sm">Analog mixer</Link>
            <div className="view-toggle-group" role="group" aria-label="Mixer view mode">
              <button
                type="button"
                className={`btn btn--sm${viewMode === 'console' ? ' btn--primary' : ' btn--ghost'}`}
                onClick={() => setViewMode('console')}
              >
                <Columns size={14} aria-hidden="true" />
                {t('trackView.viewToggleConsole')}
              </button>
              <button
                type="button"
                className={`btn btn--sm${viewMode === 'track' ? ' btn--primary' : ' btn--ghost'}`}
                onClick={() => setViewMode('track')}
              >
                <Layers size={14} aria-hidden="true" />
                {t('trackView.viewToggleTrack')}
              </button>
            </div>
            <Link to="/learn" className="btn btn--ghost btn--sm">
              <ArrowLeft size={14} aria-hidden="true" />
              {t('mixer.goBackLearn')}
            </Link>
            <Link to="/room" className="btn btn--outline btn--sm">
              {t('mixer.nextStepRoom')}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </header>

        {mixerPromptLessonId && (
          <div className="lesson-prompt-banner" role="region" aria-label={t('nav.mixer')}>
            <div className="lesson-prompt-banner__copy">
              <Sparkles size={16} aria-hidden="true" />
              <span>
                {t('mixer.lessonBanner', {
                  lessonTitle: t(
                    `learn.lessons.${mixerPromptLessonId}.title` as TranslationKey,
                  ),
                  takeaway: t(
                    `learn.lessons.${mixerPromptLessonId}.takeaway` as TranslationKey,
                  ),
                })}
              </span>
            </div>
            <div className="lesson-prompt-banner__actions">
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                aria-label={t('mixer.clearLessonBanner')}
                onClick={clearMixerPrompt}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {audioError && <p role="alert">Playback failed. Check your browser audio settings and try again.</p>}
        <section className="card transport-bar" aria-label="Multitrack transport">
          <div className="transport-bar__left">
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => void handlePlayPause()}
            >
              {isPlaying ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
              {isPlaying ? t('trackView.pause') : t('trackView.play')}
            </button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={handleStop}>
              <Square size={14} aria-hidden="true" />
              {t('trackView.stop')}
            </button>
            <button
              type="button"
              className={`btn btn--sm${loopEnabled ? ' btn--outline' : ' btn--ghost'}`}
              aria-pressed={loopEnabled}
              onClick={() => {
                setTransport({ loopEnabled: !loopEnabled });
                if (isPlaying) void startPlayback(playheadSec,!loopEnabled);
              }}
            >
              <Repeat size={13} aria-hidden="true" />
              {t('trackView.loop')}
            </button>
            <span className="transport-bar__time">{formatSec(playheadSec)}</span>
          </div>

          <div className="transport-bar__right">
            <label className="transport-bar__bpm">
              <span>{t('trackView.bpmLabel')}</span>
              <input
                type="number"
                min={40}
                max={200}
                value={bpm}
                onChange={(e) => setTransport({ bpm: Math.max(40, Math.min(200, Number(e.target.value) || 88)) })}
              />
            </label>
            {viewMode === 'track' && (
              <>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  aria-label={t('trackView.zoomOut')}
                  onClick={() => setTransport({ zoomPxPerSec: Math.max(24, zoomPxPerSec - 12) })}
                >
                  <ZoomOut size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  aria-label={t('trackView.zoomIn')}
                  onClick={() => setTransport({ zoomPxPerSec: Math.min(120, zoomPxPerSec + 12) })}
                >
                  <ZoomIn size={14} aria-hidden="true" />
                </button>
              </>
            )}
            <button
              type="button"
              className="btn btn--outline btn--sm"
              disabled={tracks.length >= 16}
              onClick={() => addTrack('vocal')}
            >
              <Plus size={14} aria-hidden="true" />
              {t('trackView.addTrack')}
            </button>
          </div>
        </section>

        {viewMode === 'track' ? (
          <TrackView onSeek={(sec) => void handleSeek(sec)} />
        ) : (
          <ConsoleView meters={meters} />
        )}

        <TrackFxPanel grDb={selectedGrDb} />
      </div>
    </main>
  );
}
