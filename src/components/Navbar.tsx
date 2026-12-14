import { useState } from 'react';
import { AudioLines, Menu, X } from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import { useT } from '../i18n';

export function Navbar() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const { t } = useT();
  const close = () => setOpen(false);

  const isMixerActive = pathname === '/analog' || pathname === '/mixer' || pathname === '/mixing-station';
  const isMeasureActive = pathname === '/measure' || pathname === '/live-sound';

  return (
    <nav className="nav" aria-label="Main navigation">
      <div className="nav__inner">
        <NavLink to="/" end className="nav__logo" aria-label={t('nav.homeAria')} onClick={close}>
          <span className="nav__logo-icon" aria-hidden="true">
            <AudioLines size={20} strokeWidth={2.3} />
          </span>
          <span>{t('brand')}</span>
        </NavLink>
        <button
          type="button"
          className="nav__toggle"
          aria-label={t('nav.menuToggle')}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
        <div className={`nav__links${open ? ' open' : ''}`}>
          <NavLink
            to="/learn"
            className={({ isActive }) => `nav__link${isActive ? ' active' : ''}`}
            onClick={close}
          >
            {t('nav.learn')}
          </NavLink>
          <NavLink
            to="/mixer"
            className={`nav__link${isMixerActive ? ' active' : ''}`}
            onClick={close}
          >
            {t('nav.mixer')}
          </NavLink>
          <NavLink
            to="/room"
            className={({ isActive }) => `nav__link${isActive ? ' active' : ''}`}
            onClick={close}
          >
            {t('nav.room')}
          </NavLink>
          <NavLink
            to="/challenges"
            className={({ isActive }) => `nav__link${isActive ? ' active' : ''}`}
            onClick={close}
          >
            {t('nav.challenges')}
          </NavLink>
          <span className="nav__sep" aria-hidden="true" />
          <NavLink
            to="/tuning-guide"
            className={({ isActive }) => `nav__link${isActive ? ' active' : ''}`}
            onClick={close}
          >
            {t('nav.tuningGuide')}
          </NavLink>
          <NavLink
            to="/measure"
            className={`nav__link nav__link--measure${isMeasureActive ? ' active' : ''}`}
            onClick={close}
          >
            {t('nav.measure')}
          </NavLink>
        </div>
      </div>
    </nav>
  );
}
