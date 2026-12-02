import { useEffect, useState } from 'react';
import { Headphones, Volume2, ShieldCheck } from 'lucide-react';
import { soundDeskAudio, type AudioEngineStatus } from '../audio-engine/audioEngine';
import { useT } from '../i18n';
import { useAppStore } from '../store/useAppStore';

export function StudioAudioNoticeBar() {
  const { t } = useT();
  const loadedTrackMeta = useAppStore((s) => s.loadedTrackMeta);
  const [status, setStatus] = useState<AudioEngineStatus>(() => soundDeskAudio.getStatus());
  const [pausedHidden, setPausedHidden] = useState(false);

  useEffect(() => {
    return soundDeskAudio.subscribe((nextStatus, hiddenPaused) => {
      setStatus(nextStatus);
      setPausedHidden(hiddenPaused);
    });
  }, []);

  const handleUnlock = () => {
    void soundDeskAudio.ensureRunning().catch(() => {});
  };

  return (
    <div className="studio-safety-bar" role="region" aria-label={t('common.headphonesNotice')}>
      <div className="studio-safety-bar__group">
        <span className="studio-safety-pill">
          <Headphones size={13} aria-hidden="true" />
          <span>{t('common.headphonesNotice')}</span>
        </span>
        <span className="studio-safety-pill studio-safety-pill--muted">
          <ShieldCheck size={13} aria-hidden="true" />
          <span>{t('common.limiterActive')}</span>
        </span>
        {loadedTrackMeta && (
          <span className="studio-safety-pill studio-safety-pill--accent">
            {t('common.loadedTrackBadge', { title: loadedTrackMeta.title })}
          </span>
        )}
      </div>

      <div className="studio-safety-bar__actions">
        {pausedHidden && (
          <span className="studio-safety-note">{t('common.audioPausedHidden')}</span>
        )}
        {status === 'running' ? (
          <span className="studio-safety-ready">
            <Volume2 size={13} aria-hidden="true" />
            <span>{t('common.audioReady')}</span>
          </span>
        ) : (
          <button type="button" className="btn btn--outline btn--sm" onClick={handleUnlock}>
            <Volume2 size={13} aria-hidden="true" />
            {t('common.unlockAudio')}
          </button>
        )}
      </div>
    </div>
  );
}

