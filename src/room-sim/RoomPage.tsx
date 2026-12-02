import { Link } from 'react-router-dom';
import { Activity, ArrowLeft, Info } from 'lucide-react';
import { StudioAudioNoticeBar } from '../components/StudioAudioNoticeBar';
import { AcousticsPlanner } from '../components/mixing/AcousticsPlanner';
import { useT } from '../i18n';
import '../styles/mixing-station.css';

export default function RoomPage() {
  const { t } = useT();

  return (
    <main className="page-shell">
      <div className="container">
        <StudioAudioNoticeBar />

        <header className="workflow-header workflow-header--compact">
          <div>
            <div className="approx-row">
              <span className="approx-pill">
                <Info size={13} aria-hidden="true" />
                {t('common.approximationNote')}
              </span>
            </div>
            <h1>{t('room.workspaceTitle')}</h1>
            <p className="workflow-header__sub">{t('room.workspaceSubtitle')}</p>
          </div>
          <div className="workflow-header__actions">
            <Link to="/mixer" className="btn btn--ghost btn--sm">
              <ArrowLeft size={14} aria-hidden="true" />
              {t('room.goToMixer')}
            </Link>
            <Link to="/measure" className="btn btn--outline btn--sm">
              <Activity size={14} aria-hidden="true" />
              {t('nav.measure')}
            </Link>
          </div>
        </header>

        <AcousticsPlanner />
      </div>
    </main>
  );
}

