import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { LiveSoundPage } from './LiveSoundPage';
import { useT } from '../i18n';

export default function MeasurePage() {
  const { t } = useT();

  return (
    <>
      <div className="measure-top-banner">
        <div className="container measure-top-banner__inner">
          <div>
            <strong>{t('measure.bannerTitle')}</strong>
            <span className="measure-top-banner__sub">{t('measure.bannerSubtitle')}</span>
          </div>
          <Link to="/room" className="btn btn--ghost btn--sm">
            <ArrowLeft size={14} aria-hidden="true" />
            {t('measure.backHome')}
          </Link>
        </div>
      </div>
      <LiveSoundPage />
    </>
  );
}
