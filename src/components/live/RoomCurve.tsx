import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AudioLines, Mic, SlidersHorizontal } from 'lucide-react';
import { targetLevel } from '../../audio/roomTarget';
import { labUrl } from '../../navigation';

const x = (hz: number) => 100 * Math.log10(hz / 20) / 3;
const ticks = [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const regions = [
  [63, 'Bass'], [250, 'Low mids'], [1000, 'Mids'], [3000, 'Presence'], [10000, 'Highs']
] as const;

// Trace the two visual references independently in the supplied plot's coordinates.
// Only targetLevel drives the tuning model. The pink contour is illustrative.
const loudness = [
  'M305 182 C380 250 494 323 562 351',
  'S695 399 774 412 C861 426 879 374 933 372',
  'C978 370 1007 445 1080 445',
  'C1172 445 1230 267 1292 267',
  'C1320 267 1334 304 1361 332',
].join(' ');

export function RoomCurve() {
  const [cursor, setCursor] = useState<number | null>(null);
  const [view, setView] = useState('both');
  const position = cursor ?? x(3000) * 10;
  const hz = Math.round(20 * 1000 ** (position / 1000));
  const db = targetLevel(hz, 'worship');
  const readout = (hz >= 1000 ? +(hz / 1000).toFixed(2) + ' kHz' : hz + ' Hz')
    + ' · ' + (db > 0 ? '+' : '') + db.toFixed(1) + ' dB';

  return <section id="room-curve" className="tune-guide__inner room-curve">
    <p className="tune-guide__eyebrow">Collaborate Worship · Room EQ Cheat Sheet</p>
    <h2>Read the room curve</h2>
    <p>This curve aims for a warm, full low end and clear vocals. Follow the shaded band, with a small dip near 3 kHz where the pink line falls below it.</p>

    <div className="room-scope">
      <div className="room-grid">
        {[18,15,12,9,6,3,0,-3,-6,-9].map(n =>
          <span key={n} className={n === 0 ? 'room-zero' : ''} style={{top:(18-n)/27*100+'%'}}><b>{n}</b></span>
        )}
        {ticks.map(n =>
          <i key={n} style={{left:x(n)+'%'}}><b>{n >= 1000 ? n/1000+'K' : n}</b></i>
        )}
        <svg viewBox="58 182 1381 344" preserveAspectRatio="none" role="img"
          aria-label="Log frequency from 20 Hz to 20 kHz, magnitude from −9 to +18 dB">
          {view !== 'loudness' && <path d="M58 145 L424 264 L701 399 H1439 V424 H701 L424 290 L58 170 Z"
            fill="#597d2b" fillOpacity=".35" stroke="#778859" strokeOpacity=".4" vectorEffect="non-scaling-stroke"/>}
          {view !== 'target' && <path d={loudness} fill="none" stroke="#ff0067" strokeWidth="1.6" vectorEffect="non-scaling-stroke"/>}
        </svg>
        {cursor !== null && <div className="room-probe" style={{left:position/10+'%'}}/>}
        <input aria-label="Inspect room target frequency" aria-valuetext={readout} type="range" min="0" max="1000"
          value={Math.round(position)} onChange={e=>setCursor(+e.target.value)}/>
        <select aria-label="Room curve display" value={view} onChange={e=>setView(e.target.value)}>
          <option value="both">Magnitude</option>
          <option value="target">Target band</option>
          <option value="loudness">Equal loudness</option>
        </select>
      </div>
    </div>

    <div className="room-read">
      <span>Room target band</span><span>Equal-loudness reference</span>
      <output>Lab target · {readout}</output>
    </div>
    <div className="room-regions">{regions.map(([f,title])=>
      <button key={f} aria-pressed={hz===f} onClick={()=>setCursor(x(f)*10)}>{title}</button>
    )}</div>
    <p className="room-note">{hz<500?'The bass slope adds warmth. Check sub placement and level before considering a large boost.':hz>=2000 && hz<=5000?'A shallow dip near 3 kHz softens the presence region. Check that speech stays clear.':'The target stays near the 1 kHz reference here. Compare the sound at the front and back of the room.'} The lab uses estimated levels relative to 1 kHz.</p>
    <ol>
      <li><AudioLines/>Play pink noise through the main system at a low level.</li>
      <li><Mic/>Check the response with a measurement mic and real-time analyzer at several seats.</li>
      <li><SlidersHorizontal/>Compare broad trends. Try small cuts on repeatable peaks, then measure again.</li>
    </ol>
    <div className="tune-guide__actions">
      <Link className="tune-guide__primary" to={labUrl.replace('#','&target=worship#')}>Try this target in the lab</Link>
      <Link to="/analog?practice=gain">Practice input gain</Link>
    </div>
  </section>;
}
