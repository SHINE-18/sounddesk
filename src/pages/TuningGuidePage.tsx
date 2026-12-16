import { RoomCurve } from '../components/live/RoomCurve';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AudioLines, ListChecks, Search } from 'lucide-react';
import { measureLink, tuningPaths, tuningTools } from '../data/tuningGuide';
import '../styles/tuning-guide.css';

const progressKey = 'sounddesk-tuning-progress';

function readProgress(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(progressKey) ?? '[]');
    return Array.isArray(saved) ? saved.filter((value): value is string => typeof value === 'string') : [];
  } catch {
    return [];
  }
}

export default function TuningGuidePage() {
  useEffect(()=>{
    if(window.location.hash==='#room-curve') document.getElementById('room-curve')?.scrollIntoView();
  },[]);
  const [params, setParams] = useSearchParams();
  const [checked, setChecked] = useState(readProgress);
  const [query, setQuery] = useState('');
  const path = tuningPaths.find(item => item.id === params.get('setup')) ?? tuningPaths[0];
  const completed = path.steps.filter((_, index) => checked.includes(`${path.id}:${index}`)).length;
  const matches = tuningTools.filter(tool =>
    `${tool.title} ${tool.purpose} ${tool.setup}`.toLowerCase().includes(query.trim().toLowerCase())
  );

  function toggleStep(id: string) {
    const next = checked.includes(id) ? checked.filter(value => value !== id) : [...checked, id];
    setChecked(next);
    try { localStorage.setItem(progressKey, JSON.stringify(next)); } catch { /* Keep progress in memory. */ }
  }

  return (
    <main className="tune-guide">
      <header className="tune-guide__hero">
        <div>
          <p className="tune-guide__eyebrow"><AudioLines size={18} aria-hidden="true" /> Sound system tuning</p>
          <h1>Get your sound system working together.</h1>
          <p className="tune-guide__intro">Choose what you’re tuning. Follow the measurements, learn what each reading means and check your work at real listening positions.</p>
          <div className="tune-guide__actions">
            <a href="#tuning-steps" className="tune-guide__primary">Choose your setup</a>
            <a href="#room-curve">Room EQ curve</a>
            <Link to={measureLink('alignment', 'auto-eq')}>Try the EQ example</Link>
          </div>
        </div>
        <aside className="tune-guide__setup" aria-labelledby="tune-setup-title">
          <h2 id="tune-setup-title">What you’ll need</h2>
          <dl>
            <div><dt>For practice</dt><dd>Open an example in Spectrum, System alignment or Room decay. You can use the examples without a microphone.</dd></div>
            <div><dt>For live measurements</dt><dd>Use a measurement mic and interface. For arrival delay, send the reference signal to the left input and the mic to the right.</dd></div>
            <div><dt>For absolute SPL</dt><dd>Calibrate the measurement chain with a known sound level and keep the input gain fixed.</dd></div>
          </dl>
        </aside>
      </header>

      <RoomCurve/>
      <section id="tuning-steps" className="tune-guide__workflow">
        <div className="tune-guide__inner">
          <h2>Choose your setup</h2>
          <div className="tune-guide__choices" role="group" aria-label="Tuning setup">
            {tuningPaths.map(item => (
              <button key={item.id} type="button" aria-pressed={item.id === path.id}
                onClick={() => setParams({ setup: item.id }, { replace: true })}>{item.label}</button>
            ))}
          </div>
          <div className="tune-guide__progress">
            <h3>{path.title}</h3>
            <span aria-live="polite"><ListChecks size={18} aria-hidden="true" /> {completed} of {path.steps.length} checked</span>
          </div>
          <ol className="tune-guide__steps">
            {path.steps.map(([title, action, check, link], index) => {
              const id = `${path.id}:${index}`;
              return (
                <li key={id}>
                  <div>
                    <h4>{title}</h4>
                    <p>{action}</p>
                    <p><strong>Look for</strong> {check}</p>
                  </div>
                  <div className="tune-guide__step-actions">
                    <Link to={link}>Open tool</Link>
                    <label><input type="checkbox" checked={checked.includes(id)} onChange={() => toggleStep(id)} aria-label={`Complete ${title}`} /> Done</label>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <section className="tune-guide__inner tune-guide__tools" aria-labelledby="tune-tools-title">
        <div className="tune-guide__tools-header">
          <h2 id="tune-tools-title">Measurement tools</h2>
          <label><Search size={18} aria-hidden="true" /><input type="search" aria-label="Search measurement tools" placeholder="Search by tool or task" value={query} onChange={event => setQuery(event.target.value)} /></label>
        </div>
        <div className="tune-guide__catalog">
          {matches.map(tool => (
            <Link key={tool.title} to={tool.link}>
              <h3>{tool.title}</h3>
              <p>{tool.purpose}</p>
              <small>{tool.setup}</small>
            </Link>
          ))}
        </div>
        {matches.length === 0 && <p role="status">No tools match “{query}”. Try a term such as delay, SPL or EQ.</p>}
      </section>
    </main>
  );
}
