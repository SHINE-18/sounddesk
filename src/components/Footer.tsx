import { ArrowRight } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { currentPage, pages, path } from '../navigation';

export function Footer() {
  const {pathname,search}=useLocation();
  const current=currentPage(pathname,search);
  const index=current?path.indexOf(current):-1;
  const next=index>=0 ? path[index+1] : undefined;
  return <footer className="footer">
    <div className="footer__inner">
      <Link to="/" className="footer__link">SoundDesk home</Link>
      {next ? <Link className="footer-next" to={pages[next].to}>{current==='analog'?'':'Next · '}{pages[next].label} <ArrowRight size={16}/></Link>
        : <div className="footer__links">
          <Link className="footer__link" to="/signal-flow">Signal flow</Link>
          <Link className="footer__link" to="/equipment">Equipment</Link>
          <Link className="footer__link" to="/tuning-guide">Tuning guide</Link>
        </div>}
    </div>
  </footer>;
}
