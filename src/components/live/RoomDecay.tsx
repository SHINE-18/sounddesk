import { useMemo, useState } from 'react';
import { analyzeImpulse, exampleImpulse, impulseOnset } from '../../audio/roomImpulse';

interface Impulse {
  name: string;
  rate: number;
  samples: Float32Array;
}

const exampleRate = 48000;

export function RoomDecay() {
  const [impulse, setImpulse] = useState<Impulse | null>(null);
  const [arrival, setArrival] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const analysis = useMemo(() => {
    if (!impulse) return null;
    try {
      if (arrival.trim() === '') throw Error('Enter the direct-arrival time.');
      return { result: analyzeImpulse(impulse.samples, impulse.rate, Math.round(Number(arrival) * impulse.rate / 1000)) };
    } catch (cause) {
      return { error: cause instanceof Error ? cause.message : 'Could not analyze this impulse.' };
    }
  }, [impulse, arrival]);

  function loadImpulse(next: Impulse) {
    const onset = impulseOnset(next.samples);
    setArrival((onset * 1000 / next.rate).toFixed(3));
    setImpulse(next);
    setError('');
  }

  async function importWav(file: File) {
    setBusy(true);
    setError('');
    try {
      if (!/\.wav$/i.test(file.name) || file.size > 16 * 1024 ** 2) throw Error('Select a mono WAV smaller than 16 MB.');
      const bytes = await file.arrayBuffer();
      const header = new TextDecoder().decode(bytes.slice(8, 12));
      if (header !== 'WAVE') throw Error('The selected file does not contain a WAV header.');
      const context = new OfflineAudioContext(1, 1, exampleRate);
      const buffer = await context.decodeAudioData(bytes);
      if (buffer.numberOfChannels !== 1 || buffer.duration > 12) throw Error('Use a mono impulse WAV up to 12 seconds long.');
      loadImpulse({ name: file.name, rate: buffer.sampleRate, samples: buffer.getChannelData(0) });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not read the WAV.');
    } finally {
      setBusy(false);
    }
  }

  const result = analysis?.result;
  const end = result?.curve.at(-1)?.seconds ?? 1;
  const readings = result && [
    ['EDT', result.edt, 's', '0 to −10 dB'],
    ['T20', result.t20, 's', '−5 to −25 dB'],
    ['T30', result.t30, 's', '−5 to −35 dB'],
    ['C50', result.c50, 'dB', 'Early to late energy at 50 ms'],
    ['C80', result.c80, 'dB', 'Early to late energy at 80 ms'],
  ] as const;

  return (
    <section className="lc-panel lc-pad lc-stack" id="room-decay">
      <div>
        <h2>Room decay</h2>
        <p>Load a mono impulse response WAV that has already been deconvolved from a sweep. Adjust the direct-arrival time if the detected point lands on a reflection.</p>
        <p className="lc-note">In REW, select your measurement, choose File → Export → Export impulse response as WAV, then choose Mono and the measured impulse. <a className="lc-source" href="https://www.roomeqwizard.com/help/help_en-GB/html/file.html" target="_blank" rel="noreferrer">REW export instructions</a></p>
      </div>
      <div className="lc-actions lc-impulse-controls">
        <button type="button" className="lc-btn" disabled={busy} onClick={() => loadImpulse({ name: 'Synthetic room example', rate: exampleRate, samples: exampleImpulse(exampleRate) })}>Load room example</button>
        <label className="lc-field">Import impulse WAV
          <input type="file" accept=".wav,audio/wav" disabled={busy} onChange={event => {
            const file = event.target.files?.[0];
            if (file) void importWav(file);
            event.target.value = '';
          }} />
        </label>
        {impulse && <label className="lc-field">Direct arrival (ms)<input type="number" min="0" max={impulse.samples.length * 1000 / impulse.rate} step="0.001" value={arrival} onChange={event => setArrival(event.target.value)} /></label>}
      </div>
      {busy && <p role="status">Reading impulse WAV…</p>}
      {(error || analysis?.error) && <p role="alert" className="lc-alert">{error || analysis?.error}</p>}
      {impulse && <p className="lc-note">Loaded {impulse.name}</p>}
      {result && (
        <>
          <svg className="lc-response" viewBox="0 0 660 176" role="img" aria-label="Integrated impulse energy decay in decibels versus time">
            {[0, -10, -20, -30, -40, -50, -60].map(db => {
              const y = 14 - db * 2.1;
              return <g key={db}><line x1="45" x2="635" y1={y} y2={y} /><text x="38" y={y + 4} textAnchor="end">{db}</text></g>;
            })}
            {[0, 0.25, 0.5, 0.75, 1].map(fraction => {
              const x = 45 + fraction * 590;
              return <g key={fraction}><line x1={x} x2={x} y1="14" y2="140" /><text x={x} y="160" textAnchor="middle">{+(end * fraction).toFixed(2)} s</text></g>;
            })}
            <polyline points={result.curve.map(p => `${45 + p.seconds / end * 590},${14 - Math.max(-60, p.db) * 2.1}`).join(' ')} fill="none" stroke="#9be4cc" strokeWidth="2" />
          </svg>
          <dl className="lc-decay-readings">
            {readings?.map(([label, value, unit, meaning]) => (
              <div key={label}><dt>{label}</dt><dd>{value === null ? 'Unavailable' : `${value.toFixed(2)} ${unit}`}</dd><p>{meaning}</p></div>
            ))}
          </dl>
          <p className="lc-note">These are broadband estimates. EDT, T20 and T30 extrapolate the indicated decay range to 60 dB. A short, noisy or irregular tail can leave a value unavailable.</p>
        </>
      )}
    </section>
  );
}
