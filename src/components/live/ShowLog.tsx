import { useState } from 'react';
import { Circle, Printer, Square } from 'lucide-react';
import type { Measurement } from '../../audio/useMeasurement';
import { displayDb, duration, energyDb, peakDb, showCsv, type Show } from '../../audio/showLog';

function Trend({ show }: { show: Show }) {
  const points = show.minutes.map(m=>({at:m.at, db:energyDb(m.energy[0],m.samples)+(show.offset || 0)}));
  const values = points.map(p=>p.db).filter(Number.isFinite);
  if (!values.length) return <p>Waiting for measurable signal.</p>;
  const max=Math.ceil(Math.max(...values)/5)*5+5, min=Math.min(max-15,Math.floor(Math.min(...values)/5)*5);
  const end = Math.max(1,points.at(-1)!.at+1);
  const x=(at:number)=>38+at/end*584, y=(db:number)=>16+(max-db)/(max-min)*80;
  return <svg viewBox="0 0 650 122" className="lc-trend" role="img" aria-label="One-minute A-weighted equivalent levels over the show">
    {[max,(min+max)/2,min].map(v=><g key={v}><line x1="38" x2="624" y1={y(v)} y2={y(v)}/><text x="30" y={y(v)+3} textAnchor="end">{v.toFixed(0)}</text></g>)}
    {points.map(p=>Number.isFinite(p.db) && <line key={p.at} x1={x(p.at)} x2={x(p.at+1)} y1={y(p.db)} y2={y(p.db)} style={{stroke:'#44aa95',strokeWidth:3}}/>)}
    <text x="38" y="116">0 min</text><text x="623" y="116" textAnchor="end">{end} min</text>
  </svg>;
}
export function ShowLog({desk}: {desk:Measurement}) {
  const [title,setTitle]=useState(''), [selected,setSelected]=useState<number | null>(null);
  const [position, setPosition] = useState('');
  const show=desk.shows.find(s=>s.started===selected) || desk.shows[0];
  const unit=show?.offset != null?'dB SPL':'dBFS';
  const reportValue=(i:number,peak:boolean)=>displayDb(!show || !show.samples ? NaN : (peak?peakDb(show.peaks[i]):energyDb(show.energy[i],show.samples))+(show.offset || 0));
  return <div className="lc-stack"><section className="lc-panel lc-pad"><div className="lc-panel-head"><div><span className="lc-kicker"><Circle size={12}/> Session recorder</span><h2>Show log</h2></div></div>
    <p>Keep this page open and the device awake during the show. Each minute is saved locally with its measured duration. Calibrate the input before starting an SPL report.</p>
    <div className="lc-actions lc-form"><label className="lc-field">Show name<input type="text" maxLength={80} value={title} disabled={desk.recording} placeholder="Venue or event" onChange={e=>setTitle(e.target.value)}/></label>
    <label className="lc-field">Microphone position<input type="text" maxLength={120} value={position} disabled={desk.recording} placeholder="Rear center, 1.5 m high" onChange={event => setPosition(event.target.value)} /></label>
    <button className="lc-btn lc-primary" disabled={!desk.recording && desk.status!=='live'} onClick={()=>{if(desk.recording)desk.endShow();else{setSelected(null);desk.beginShow(title, position);}}}>{desk.recording?<Square size={14}/>:<Circle size={14}/>} {desk.recording?'Finish show':'Start show log'}</button></div>
    {desk.status!=='live' && <small>Connect an input to start logging.</small>}
    </section>
    {show && <><div className="lc-actions lc-report-actions"><label className="lc-field">Saved shows<select value={show.started} onChange={e=>setSelected(Number(e.target.value))}>{desk.shows.map(s=><option key={s.started} value={s.started}>{s.title} · {new Date(s.started).toLocaleString()}</option>)}</select></label><button className="lc-btn" disabled={!show.samples} onClick={()=>window.print()}><Printer size={15}/> Print one-page report</button></div>
    {show.samples > 0 && <a className="lc-btn lc-csv-download" download={`sounddesk-show-${show.started}.csv`} href={`data:text/csv;charset=utf-8,${encodeURIComponent(showCsv(show))}`}>Download minute levels CSV</a>}
    <article className="lc-panel lc-pad lc-report"><span className="lc-kicker">SoundDesk / Show report</span><h2>{show.title}</h2>
    <p>{new Date(show.started).toLocaleString()} – {new Date(show.ended).toLocaleString()}</p>
    <div className="lc-report-stats">{['A','C','Z'].flatMap((w,i)=>[false,true].map(pk=><div key={w+pk}><span>L{w}{pk?'peak':'eq'}</span><b>{reportValue(i,pk)}</b><small>{unit}</small></div>))}</div>
    <h3>One-minute A-weighted level</h3><Trend show={show}/>
    <dl className="lc-facts"><div><dt>Captured audio</dt><dd>{duration(show.samples/show.rate)}</dd></div><div><dt>Elapsed time</dt><dd>{duration((show.ended-show.started)/1000)}</dd></div>
    <div><dt>Input</dt><dd>{show.source}</dd></div><div><dt>Calibration</dt><dd>{show.offset===null?'Uncalibrated · relative levels':`User reference · offset ${show.offset.toFixed(1)} dB`}</dd></div>
    <div><dt>Input overload</dt><dd>{show.clipped?'Clipping detected':'None detected'}</dd></div>
    {show.microphonePosition && <div><dt>Microphone position</dt><dd>{show.microphonePosition}</dd></div>}</dl>
    <p className="lc-note">Leq uses captured sample energy. Gaps reduce captured duration. Peaks are weighted sample peaks.</p>
    </article></>}
  </div>;
}

