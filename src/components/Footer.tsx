import { Link } from 'react-router-dom';
import { useT } from '../i18n';

export function Footer() {
  const { t } = useT();
  return (
    <footer className="footer">
      <div className="footer__inner">
        <div>
          <p className="footer__copyright">{t('footer.tagline')}</p>
          <p className="footer__copyright" style={{ marginTop: 4, fontSize: '0.72rem' }}>
            {t('footer.meta')}
          </p>
        </div>
        <div className="footer__links">
          <Link to="/learn" className="footer__link">{t('nav.learn')}</Link>
          <Link to="/mixer" className="footer__link">{t('nav.mixer')}</Link>
          <Link to="/room" className="footer__link">{t('nav.room')}</Link>
          <Link to="/challenges" className="footer__link">{t('nav.challenges')}</Link>
          <Link to="/measure" className="footer__link">{t('nav.measure')}</Link>
          <Link to="/tuning-guide" className="footer__link">{t('nav.tuningGuide')}</Link>
        </div>
      </div>
    </footer>
  );
}

