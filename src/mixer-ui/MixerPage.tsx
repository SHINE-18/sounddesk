import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Play, Sparkles, X } from 'lucide-react';
import { StudioAudioNoticeBar } from '../components/StudioAudioNoticeBar';
import TrackMixerLab from '../components/mixing/TrackMixerLab';
import { FREE_TRACKS } from '../audio/freeTracks';
import { sharedSandboxAudio } from '../audio/sandboxEngine';
import { soundDeskAudio } from '../audio-engine/audioEngine';
import { useT, type TranslationKey } from '../i18n';
import { useAppStore } from '../store/useAppStore';
import '../styles/mixing-station.css';

export default function MixerPage() {
  const { t } = useT();
  const mixerPromptLessonId = useAppStore((s) => s.mixerPromptLessonId);
  const activeDeckSelection = useAppStore((s) => s.activeDeckSelection);
  const setLoadedTrackMeta = useAppStore((s) => s.setLoadedTrackMeta);
  const clearMixerPrompt = useAppStore((s) => s.clearMixerPrompt);

  const recTrack = activeDeckSelection?.id
    ? FREE_TRACKS.find((tr) => tr.id === activeDeckSelection.id)
    : undefined;

  const handleLoadSuggested = async () => {
    if (!recTrack) return;
    await sharedSandboxAudio.unlock();
    const dur = sharedSandboxAudio.loadFreeTrack(recTrack.id);
    if (dur > 0) {
      const slot = soundDeskAudio.getTrackSlot(0);
      if (slot) {
        setLoadedTrackMeta({
          slotIndex: 0,
          title: recTrack.title,
          sourceType: 'builtin',
          sourceKey: recTrack.id,
          duration: dur,
          loadedAt: slot.loadedAt,
        });
      }
      sharedSandboxAudio.play();
    }
  };

  return (
    <main className="page-shell">
      <div className="container">
        <StudioAudioNoticeBar />

        <header className="workflow-header workflow-header--compact">
          <div>
            <h1>{t('mixer.workspaceTitle')}</h1>
            <p className="workflow-header__sub">{t('mixer.trackPersistenceInfo')}</p>
          </div>
          <div className="workflow-header__actions">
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
              {recTrack && (
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  onClick={() => void handleLoadSuggested()}
                >
                  <Play size={13} fill="currentColor" aria-hidden="true" />
                  {recTrack.title}
                </button>
              )}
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

        <TrackMixerLab />
      </div>
    </main>
  );
}

