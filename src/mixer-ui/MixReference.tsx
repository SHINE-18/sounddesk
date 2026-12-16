import { AudioLines } from 'lucide-react';
import '../styles/level-guide.css';

const examples = [
  ['Kick', -6], ['808', -8], ['Snare', -8], ['Bass', -10], ['Clap', -10], ['Vocal', -10],
  ['Synth lead', -12], ['Percussion', -14], ['Open hat', -15], ['Piano', -15], ['Guitar', -15],
  ['Hi-hat', -18], ['Shaker', -18], ['Strings', -18], ['Pad', -20],
] as const;

export function MixReference() {
  return <section id="instrument-levels" className="mix-example" aria-labelledby="mix-example-title">
    <div>
      <h2 id="mix-example-title"><AudioLines size={20} aria-hidden="true"/> Instrument level examples</h2>
      <p>Compare the instruments in one example mix. Use the faders to find a balance that fits your tracks.</p>
      <p>These are relative mix levels. Watch the master meter as channels add together.</p>
    </div>
    <ul className="mix-bars">
      {examples.map(([name, db]) => <li key={name}>
        <span>{name}</span>
        <div aria-hidden="true"><i style={{width: (30 + db) / 30 * 100 + '%'}}/></div>
        <b>{db} dB</b>
      </li>)}
    </ul>
  </section>;
}
