import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer__inner">
        <p className="footer__copyright">
          © 2026 SoundDesk — Mixing Station, Studio DSP &amp; 3D Acoustics CAD. Built for volunteer &amp; pro sound engineers.
        </p>
        <div className="footer__links">
          <Link to="/live-sound" className="footer__link">Live console</Link>
          <Link to="/learn" className="footer__link">Learn</Link>
          <Link to="/mixing-station" className="footer__link">Mixing Station</Link>
          <Link to="/signal-flow" className="footer__link">Signal Flow</Link>
          <Link to="/equipment" className="footer__link">Equipment</Link>
        </div>
      </div>
    </footer>
  );
}

