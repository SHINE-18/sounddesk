import { Link } from 'react-router-dom';
import { ArrowRight, Info } from 'lucide-react';
import { labUrl } from '../navigation';
import { AcousticsPlanner } from '../components/mixing/AcousticsPlanner';
import { useT } from '../i18n';
import '../styles/mixing-station.css';

export default function RoomPage() {
  const { t } = useT();

  return (
    <main className="page-shell">
      <div className="container">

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
            <Link to={labUrl} className="btn btn--outline btn--sm">Virtual tuning lab <ArrowRight size={15}/></Link>
          </div>
        </header>

        <AcousticsPlanner />
      </div>
    </main>
  );
}

