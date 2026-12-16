import { Account } from './Account';
﻿import { useEffect, useRef, useState } from 'react';
import { AudioLines, ChevronDown, Menu, X, Activity } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { currentPage, groups, pages } from '../navigation';
import { useT } from '../i18n';

export function Navbar() {
  const [mobile,setMobile]=useState(false);
  const [expanded,setExpanded]=useState('');
  const nav=useRef<HTMLElement>(null);
  const menuButton=useRef<HTMLButtonElement>(null);
  const location=useLocation();
  const current=currentPage(location.pathname,location.search);
  const { t }=useT();
  function close(){setExpanded('');setMobile(false);}
  function visit(){
    close();
    window.scrollTo({top:0,behavior:'instant'});
  }
  useEffect(close,[location.key]);
  useEffect(()=>{
    function outside(e:Event){if(!nav.current?.contains(e.target as Node)) close();}
    const narrow=window.matchMedia('(max-width: 740px)');
    narrow.addEventListener('change',close);
    document.addEventListener('pointerdown',outside);
    document.addEventListener('focusin',outside);
    return ()=>{
      narrow.removeEventListener('change',close);
      document.removeEventListener('pointerdown',outside);
      document.removeEventListener('focusin',outside);
    };
  },[]);
  return <nav className="nav" aria-label="Main navigation" ref={nav}
    onKeyDown={e=>{
      if(e.key!=='Escape') return;
      if(mobile) menuButton.current?.focus();
      else nav.current?.querySelector<HTMLButtonElement>('.nav__group button[aria-expanded=true]')?.focus();
      close();
    }}>
    <div className="nav__inner">
      <Link to="/" className="nav__logo" aria-label={t('nav.homeAria')} onClick={visit}>
        <span className="nav__logo-icon"><AudioLines size={20}/></span>{t('brand')}
      </Link>
      <button type="button" className="nav__toggle" ref={menuButton} aria-label={t('nav.menuToggle')}
        aria-expanded={mobile} aria-controls="site-links" onClick={()=>setMobile(!mobile)}>
        {mobile?<X size={21}/>:<Menu size={21}/>}
      </button>
      <div id="site-links" className={'nav__links'+(mobile?' open':'')}>
        {groups.map(({title,items})=>{
          const show=expanded===title;
          return <div className="nav__group" key={title} onBlur={e=>{
            if(!e.currentTarget.contains(e.relatedTarget)) setExpanded(previous=>previous===title?'':previous);
          }}>
            <button type="button" className={'nav__link'+(items.some(key=>key===current)?' active':'')}
              aria-expanded={show} aria-controls={'links-'+title}
              onClick={()=>setExpanded(show?'':title)}>{title}<ChevronDown size={14}/></button>
            <div id={'links-'+title} className={'nav__list'+(show?' open':'')}>
              <strong>{title}</strong>
              {items.map(key=><Link key={key} to={pages[key].to} onClick={visit}
                aria-current={current===key?'page':undefined}>{pages[key].label}</Link>)}
            </div>
          </div>;
        })}
        <Link to="/measure" className="nav__measure" onClick={visit} aria-current={current==='measure'?'page':undefined}>
          <Activity size={16}/> Measure
        </Link>
      </div>
      <Account/>
    </div>
  </nav>;
}
