import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import '../styles/learn.css';

export function LearnPage() {
  const [track, setTrack] = useState<'beginner' | 'intermediate'>('beginner');
  const [openLessons, setOpenLessons] = useState<Record<string, boolean>>({
    'b-1': true,
    'i-1': true
  });
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});

  useEffect(() => {
    document.title = 'SoundDesk — Audio Curriculum';
  }, []);

  const toggleLesson = (id: string) => {
    setOpenLessons((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleCheck = (key: string) => {
    setCheckedItems((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const renderLesson = (
    id: string,
    num: string,
    title: string,
    subtitle: string,
    time: string,
    body: React.ReactNode
  ) => {
    const isOpen = Boolean(openLessons[id]);
    return (
      <article key={id} className={`lesson-item${isOpen ? ' open' : ''}`}>
        <button className="lesson-header" aria-expanded={isOpen} onClick={() => toggleLesson(id)}>
          <div className="lesson-header__left">
            <span className="lesson-num">{num}</span>
            <div className="lesson-title-wrap">
              <span className="lesson-title">{title}</span>
              <span className="lesson-subtitle">{subtitle}</span>
            </div>
          </div>
          <div className="lesson-header__right">
            <span className="lesson-time">{time}</span>
            <span className="lesson-chevron">▼</span>
          </div>
        </button>
        {isOpen && <div className="lesson-content">{body}</div>}
      </article>
    );
  };

  const checklistColumns = [
    {
      title: '⏰ 60 Min Before Service',
      items: [
        'Power on sequence: Mixer first, then Amps/Speakers last.',
        'Test all wireless mic batteries (replace if < 2 bars).',
        'Test Pastor lapel/headset mic walkthrough.',
        'Check worship team monitors (Wedges/IEMs).',
        'Test laptop media playback / projection audio.'
      ]
    },
    {
      title: 'During Worship & Sermon',
      items: [
        'Keep eyes on stage and worship leader cues.',
        'Mute unused vocal channels when not singing.',
        'Unmute Pastor mic 5 seconds before walking up.',
        'Compensate for empty rehearsal vs full congregation.',
        'Monitor livestream feed with closed-back headphones.'
      ]
    },
    {
      title: 'Post-Service Shutdown',
      items: [
        'Mute all master and aux faders.',
        'Power down in reverse: Speakers/Amps first, Mixer last!',
        'Remove batteries from wireless transmitters.',
        'Coil XLR cables using over-under technique.',
        'Cover mixer to protect faders from dust & humidity.'
      ]
    }
  ];

  return (
    <div>
      <header className="learn-hero">
        <div className="container">
          <h1>Live Church Sound Mastery</h1>
          <p className="hero__subtitle" style={{ fontSize: '1.0625rem', marginBottom: 'var(--sp-4)' }}>
            From understanding sound waves on day one to mastering compression, troubleshooting, and YouTube broadcast mixes.
          </p>
          <div className="tabs" style={{ maxWidth: '480px' }}>
            <button
              className={`tab${track === 'beginner' ? ' active' : ''}`}
              onClick={() => setTrack('beginner')}
            >
              Beginner (7 Modules)
            </button>
            <button
              className={`tab${track === 'intermediate' ? ' active' : ''}`}
              onClick={() => setTrack('intermediate')}
            >
              Intermediate (6 Modules)
            </button>
          </div>
        </div>
      </header>

      <main className="container" style={{ paddingBottom: 'var(--sp-7)' }}>
        {track === 'beginner' ? (
          <div>
            <div className="track-meta">
              <div>
                <span className="track-meta__title">Beginner Track: The Fundamentals</span>
                <p style={{ fontSize: '0.875rem', color: 'var(--muted)', margin: 0 }}>
                  Everything a new volunteer needs before running a Sunday service.
                </p>
              </div>
              <div className="track-meta__stats">
                <span>7 Modules</span>
                <span>•</span>
                <span>~40 min total</span>
              </div>
            </div>

            <div className="lesson-list">
              {renderLesson(
                'b-1',
                '01',
                'What is Sound? Frequency, Amplitude & Waves',
                'Understand what your ears and speakers are actually doing',
                '5 min',
                <>
                  <h4>The Physics of Sound in Church</h4>
                  <p>
                    Sound is vibrating air pressure waves traveling from vocal cords or instruments into microphones and speakers.
                  </p>
                  <ul>
                    <li><strong>Frequency (Pitch):</strong> Measured in Hertz (<span className="font-mono">Hz</span>). Humans hear roughly <span className="font-mono">20 Hz</span> (deep sub-bass) to <span className="font-mono">20 kHz</span> (air/shimmer).</li>
                    <li><strong>Amplitude (Volume):</strong> Measured in decibels (<span className="font-mono">dB</span>). A sanctuary worship mix typically sits around 82–88 dB SPL.</li>
                  </ul>
                  <div className="info-box info-box--note">
                    <div className="info-box__title">Church Vocal Frequency Reality</div>
                    <p style={{ margin: 0, fontSize: '0.875rem' }}>
                      Vocal warmth lives around <strong>100–300 Hz</strong>, while speech consonants (T, S, K) live at <strong>2–5 kHz</strong>. Cutting 250 Hz mud clears speech immediately without pushing harsh volume!
                    </p>
                  </div>
                </>
              )}

              {renderLesson(
                'b-2',
                '02',
                'Signal Flow 101: From Mouth to Ears',
                'Tracing the step-by-step journey of audio through cables and gear',
                '6 min',
                <>
                  <h4>The Audio Journey</h4>
                  <div className="flow-diagram-mini">
                    <span className="flow-step-mini">Voice / Instrument</span>
                    <span className="flow-arrow-mini">→</span>
                    <span className="flow-step-mini">XLR / DI Box</span>
                    <span className="flow-arrow-mini">→</span>
                    <span className="flow-step-mini">Mixer Preamp (Gain)</span>
                    <span className="flow-arrow-mini">→</span>
                    <span className="flow-step-mini">EQ &amp; Fader</span>
                    <span className="flow-arrow-mini">→</span>
                    <span className="flow-step-mini">Main Bus</span>
                    <span className="flow-arrow-mini">→</span>
                    <span className="flow-step-mini">Amp &amp; PA</span>
                  </div>
                  <ol>
                    <li><strong>Mic Level (−60 to −40 dBu):</strong> Weak electrical voltage requiring console preamp gain.</li>
                    <li><strong>Line Level (+4 dBu / −10 dBV):</strong> Keyboards, laptops, and console outputs.</li>
                    <li><strong>Speaker Level:</strong> High-voltage wattage from power amps—never plug into mixer inputs!</li>
                  </ol>
                </>
              )}

              {renderLesson(
                'b-3',
                '03',
                'The Mixer Channel Strip Demystified',
                'Gain, High-Pass Filter, EQ, Aux Sends, Pan, and Faders explained',
                '7 min',
                <>
                  <div className="channel-strip">
                    {[
                      ['GAIN', '1. Preamp Gain', 'Sets incoming level'],
                      ['HPF', '2. High-Pass (80Hz)', 'Cuts rumble'],
                      ['EQ', '3. Equalizer', 'Shapes tone'],
                      ['AUX', '4. Aux Sends', 'Monitors & FX'],
                      ['PAN', '5. Pan', 'L vs R stereo'],
                      ['FADER', '6. Fader', 'Mix balance']
                    ].map(([knob, name, desc]) => (
                      <div key={knob} className="strip-module">
                        <div className="strip-module__knob">{knob}</div>
                        <div className="strip-module__name">{name}</div>
                        <div className="strip-module__desc">{desc}</div>
                      </div>
                    ))}
                  </div>
                  <p style={{ marginTop: '12px' }}>
                    <strong>Golden Rule: Gain is NOT a volume knob!</strong> Gain calibrates healthy headroom into the console preamp (−12 dBFS peaks); the fader balances that instrument against the congregation mix.
                  </p>
                </>
              )}

              {renderLesson(
                'b-4',
                '04',
                'Understanding EQ: The Frequency Palette',
                'Make voices clear, remove mud, and separate worship instruments',
                '8 min',
                <>
                  <div className="freq-chart">
                    <div className="freq-bands">
                      {[
                        ['freq-band-col--sub', 'Sub Bass', '20–60 Hz', 'Subs & kick thud.'],
                        ['freq-band-col--bass', 'Bass', '60–250 Hz', 'Bass body & vocal warmth.'],
                        ['freq-band-col--lowmid', 'Low Mids', '250–500 Hz', 'Cardboard/room mud zone.'],
                        ['freq-band-col--mid', 'Midrange', '500–2 kHz', 'Nasal horn & guitar body.'],
                        ['freq-band-col--uppermid', 'Upper Mids', '2–4 kHz', 'Consonant clarity & bite.'],
                        ['freq-band-col--presence', 'Presence', '4–8 kHz', 'String attack & sibilance.'],
                        ['freq-band-col--brilliance', 'Brilliance', '8–20 kHz', 'Air & cymbal shimmer.']
                      ].map(([cls, name, rng, desc]) => (
                        <div key={name} className={`freq-band-col ${cls}`}>
                          <div className="freq-band-name">{name}</div>
                          <div className="freq-band-range">{rng}</div>
                          <div className="freq-band-desc">{desc}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="info-box info-box--tip">
                    <div className="info-box__title">Practice This Live</div>
                    <p style={{ margin: 0, fontSize: '0.875rem' }}>
                      Open the <Link to="/mixing-station" style={{ color: 'var(--accent)', fontWeight: 600 }}>Mixing Station</Link> to compare unprocessed vs. studio-shaped EQ cuts across all 8 worship instruments.
                    </p>
                  </div>
                </>
              )}

              {renderLesson(
                'b-5',
                '05',
                'Gain Staging: Clean Audio Without Hiss or Distortion',
                'Keep signals cleanly between noise floor and digital clipping',
                '5 min',
                <ol>
                  <li><strong>PFL Solo:</strong> Press PFL/Solo while the vocalist sings their loudest chorus.</li>
                  <li><strong>Dial GAIN:</strong> Set peaks solidly around −18 dBFS to −12 dBFS (green/yellow, never red!).</li>
                  <li><strong>Fader at Unity (0 dB):</strong> Adjust mix balance smoothly around the nominal 0 dB zone.</li>
                </ol>
              )}

              {renderLesson(
                'b-6',
                '06',
                'Feedback Elimination & Prevention',
                'Stop mic squeal permanently using placement, polar patterns & notch EQ',
                '6 min',
                <ul>
                  <li><strong>Rule 1: Keep Mics Behind Main PA:</strong> Never point vocal mics in front of house speaker horns.</li>
                  <li><strong>Rule 2: Respect Cardioid Nulls:</strong> Aim stage monitors straight into the back of cardioid vocal mics.</li>
                  <li><strong>Rule 3: Ring Out Pre-Service:</strong> Use our <Link to="/mixing-station" style={{ color: 'var(--accent)' }}>Feedback Ring-Out Simulator</Link> to practice catching &amp; notching howl pitches.</li>
                </ul>
              )}

              {renderLesson(
                'b-7',
                '07',
                'The Sunday Morning Service Checklist',
                'Interactive before, during, and shutdown workflow for your booth',
                '4 min',
                <div className="checklist-grid">
                  {checklistColumns.map((col) => (
                    <div key={col.title} className="checklist-card">
                      <div className="checklist-card__title">{col.title}</div>
                      {col.items.map((txt) => {
                        const checked = Boolean(checkedItems[txt]);
                        return (
                          <label key={txt} className="check-item" style={{ cursor: 'pointer', opacity: checked ? 0.55 : 1 }}>
                            <input type="checkbox" checked={checked} onChange={() => toggleCheck(txt)} />
                            <span style={{ textDecoration: checked ? 'line-through' : 'none' }}>{txt}</span>
                          </label>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div>
            <div className="track-meta">
              <div>
                <span className="track-meta__title">Intermediate Track: Advanced Mixing &amp; Dynamics</span>
                <p style={{ fontSize: '0.875rem', color: 'var(--muted)', margin: 0 }}>
                  Elevate your worship mixes, compression timing, acoustics, and broadcast loudness.
                </p>
              </div>
              <div className="track-meta__stats">
                <span>6 Modules</span>
                <span>•</span>
                <span>~45 min total</span>
              </div>
            </div>

            <div className="lesson-list">
              {renderLesson(
                'i-1',
                '01',
                'Dynamics Compression: Taming Worship Peaks',
                'Threshold, Ratio, Attack, Release, and Makeup Gain decoded',
                '8 min',
                <>
                  <ul>
                    <li><strong>Threshold:</strong> Level where compression starts working (−18 dB vocal start).</li>
                    <li><strong>Ratio:</strong> 3:1 to 4:1 keeps expressive church singing controlled without squashing.</li>
                    <li><strong>Attack &amp; Release:</strong> 15ms attack lets consonants stay intelligible; 90–120ms release returns smoothly between phrases.</li>
                  </ul>
                  <div className="card" style={{ marginTop: '14px', borderColor: 'var(--border-light)', background: 'var(--surface)', padding: '14px 18px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <div>
                        <h4 style={{ margin: '0 0 4px', color: 'var(--text)', fontSize: '1rem' }}>Practice Compression in Live Track Mixer</h4>
                        <p style={{ margin: 0, fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
                          Adjust threshold, ratio, attack, and release on test stems or uploaded tracks with real-time Gain Reduction monitoring.
                        </p>
                      </div>
                      <Link to="/mixing-station?tab=track-mixer" className="btn btn--primary btn--sm">Open Track Mixer →</Link>
                    </div>
                  </div>
                </>
              )}

              {renderLesson(
                'i-2',
                '02',
                'Advanced EQ: High-Pass Filtering & Carving Space',
                'HPF on every channel except subs/kick + complementary mix carving',
                '7 min',
                <>
                  <div className="info-box info-box--warning">
                    <div className="info-box__title">Engage HPF (80–120 Hz) on every channel except kick and bass</div>
                    <p style={{ margin: 0, fontSize: '0.875rem' }}>
                      Stage footsteps, AC wind, and mic rumble disappear immediately, reclaiming massive subwoofer headroom.
                    </p>
                  </div>
                  <ul>
                    <li>Cut <strong>220–320 Hz (−4 dB)</strong> on Acoustic Guitar &amp; Keys Pads so Lead Vocals own that warmth pocket.</li>
                    <li>Cut <strong>2.5 kHz (−2.5 dB)</strong> on synth pads instead of turning singers up painfully loud.</li>
                  </ul>
                </>
              )}

              {renderLesson(
                'i-3',
                '03',
                'Monitor Mixing: Wedges vs In-Ear Monitors (IEMs)',
                'Pre-Fader Aux routing and silencing chaotic stage bleed',
                '8 min',
                <p>
                  Always route stage monitors <strong>Pre-Fader</strong> so house fader rides don&rsquo;t ruin singers&rsquo; monitor balance. Moving vocalists to wired/wireless IEMs reduces sanctuary stage wash dramatically.
                </p>
              )}

              {renderLesson(
                'i-4',
                '04',
                'Room Acoustics & Sanctuary Speaker Placement',
                'Taming RT60 echo, Critical Distance Dc, and bass Power Alleys',
                '7 min',
                <>
                  <p>
                    Concrete plaster and marble walls bounce soundwaves dozens of times per second. Plan exact speaker coordinates, downtilt, delay timings, and mineral-wool wall panel mirror points inside our{' '}
                    <Link to="/mixing-station" style={{ color: 'var(--accent)', fontWeight: 700 }}>
                      2D/3D Room Acoustics Planner →
                    </Link>
                  </p>
                </>
              )}

              {renderLesson(
                'i-5',
                '05',
                'Live Troubleshooting Decision Tree',
                'Instant console diagnosis for 50Hz hum, sizzle, clipping & dead inputs',
                '7 min',
                <table className="trouble-table">
                  <thead>
                    <tr>
                      <th>Symptom</th>
                      <th>Root Cause</th>
                      <th>Immediate Console Fix</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="trouble-symptom">50 Hz / 60 Hz Hum</td>
                      <td>Ground loop (laptop/keys)</td>
                      <td>Insert DI box &amp; flip <strong>GROUND LIFT</strong> switch.</td>
                    </tr>
                    <tr>
                      <td className="trouble-symptom">Buzz / Sizzle</td>
                      <td>Unbalanced TS wire beside AC line</td>
                      <td>Swap to shielded XLR/TRS; cross power cords at 90°.</td>
                    </tr>
                    <tr>
                      <td className="trouble-symptom">Gritty Distortion</td>
                      <td>Red preamp clip light</td>
                      <td>Lower channel GAIN until peaks sit around −12 dB.</td>
                    </tr>
                    <tr>
                      <td className="trouble-symptom">Dead Mic Channel</td>
                      <td>Mute, dead battery, or +48V off</td>
                      <td>Check Mute, verify +48V phantom on condensers, trace cable.</td>
                    </tr>
                  </tbody>
                </table>
              )}

              {renderLesson(
                'i-6',
                '06',
                'Mixing for YouTube Livestream & Broadcast',
                'Matrix buses, LUFS −14 targeting & limiting',
                '8 min',
                <>
                  <p>
                    House acoustics mask phone speakers: run a dedicated Matrix/Aux broadcast mix at <strong>−14 LUFS</strong> with a brickwall limiter at <strong>−1.0 dBTP</strong>.
                  </p>
                </>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
