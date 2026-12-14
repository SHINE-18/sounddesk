import { ArrowRight, AudioLines, Building2, SlidersHorizontal, Trophy, Waves } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ORDERED_LESSON_IDS, useAppStore } from '../store/useAppStore';
import { pages, resumePage } from '../navigation';

const practice=[
  {key:'analog',icon:SlidersHorizontal,detail:'Hear how gain and EQ change a sound.'},
  {key:'mixer',icon:AudioLines,detail:'Balance a band and shape each track.'},
  {key:'room',icon:Building2,detail:'Lay out your room and place speakers.'},
  {key:'lab',icon:Waves,detail:'Try delay and EQ without a microphone.'},
  {key:'challenges',icon:Trophy,detail:'Test your ears and solve live sound problems.'},
] as const;

export default function HomeRolePage() {
  const last=useAppStore(s=>s.lastRoute);
  const done=useAppStore(s=>s.completedLessons.length);
  const reset=useAppStore(s=>s.resetSession);
  const resume=resumePage(last);
  return <main className="page-shell start-page">
    <div className="container start-layout">
      <header className="start-intro">
        <span className="start-label">SoundDesk / Training</span>
        <h1>Learn live sound.</h1>
        <p>Train your ears, mix a band and tune a room. Start with four short lessons or jump into a tool.</p>
        <Link className="btn btn--primary" to={resume?.to ?? '/learn'}>
          {resume?'Resume '+resume.label:'Start the lessons'} <ArrowRight size={17}/>
        </Link>
        {resume && <div className="start-progress">
          {resume.to!=='/learn' && <Link to="/learn">Guided lessons</Link>}
          <span>{done} of {ORDERED_LESSON_IDS.length} complete</span>
          <button type="button" onClick={()=>{if(window.confirm('Reset your saved lesson progress and last page?')) reset();}}>Reset progress</button>
        </div>}
      </header>
      <section className="start-tools" aria-labelledby="practice-title">
        <h2 id="practice-title" className="start-label">Hands-on practice</h2>
        {practice.map(({key,detail,icon:Icon})=><Link key={key} to={pages[key].to}>
          <Icon size={21} aria-hidden="true"/>
          <span><b>{pages[key].label}</b><small>{detail}</small></span>
          <ArrowRight size={17} aria-hidden="true"/>
        </Link>)}
      </section>
    </div>
  </main>;
}
