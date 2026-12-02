import { useState } from 'react';
import { AudioLines, Menu, X } from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';

export function Navbar() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const close = () => setOpen(false);

  return (
    <nav className="nav">
      <div className="nav__inner">
        <NavLink to="/" className="nav__logo" onClick={close}>
          <span className="nav__logo-icon">
            <AudioLines size={20} strokeWidth={2.3} />
          </span>
          SoundDesk
        </NavLink>
        <button
          className="nav__toggle"
          aria-label="Toggle menu"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
        <div className={`nav__links${open ? ' open' : ''}`}>
          <NavLink to="/" end className={({ isActive }) => `nav__link${isActive || pathname === '/live-sound' ? ' active' : ''}`} onClick={close}>
            Live console
          </NavLink>
          <NavLink to="/studio" className="nav__link" onClick={close}>
            Studio
          </NavLink>
          <NavLink to="/mixing-station" className={({ isActive }) => `nav__link${isActive ? ' active' : ''}`} onClick={close}>
            Mixing Station
          </NavLink>
          <NavLink to="/learn" className={({ isActive }) => `nav__link${isActive ? ' active' : ''}`} onClick={close}>
            Curriculum
          </NavLink>
          <NavLink to="/signal-flow" className={({ isActive }) => `nav__link${isActive ? ' active' : ''}`} onClick={close}>
            Signal Flow
          </NavLink>
          <NavLink to="/equipment" className={({ isActive }) => `nav__link${isActive ? ' active' : ''}`} onClick={close}>
            Equipment
          </NavLink>
        </div>
      </div>
    </nav>
  );
}
