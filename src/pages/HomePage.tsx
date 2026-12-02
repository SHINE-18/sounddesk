import { Link } from 'react-router-dom';
import { ArrowRight, SlidersHorizontal } from 'lucide-react';
import '../styles/landing.css';

interface EqNode {
  freq: string;
  x: number;
  y: number;
  active?: boolean;
}

const EQ_NODES: EqNode[] = [
  { freq: 'HPF 90', x: 64, y: 126 },
  { freq: '250 Hz', x: 178, y: 108, active: true },
  { freq: '1.8 kHz', x: 294, y: 74 },
  { freq: '4.5 kHz', x: 392, y: 66 },
  { freq: '10 kHz', x: 486, y: 71 }
];

export function HomePage() {
  return (
    <main>
      <section className="home-hero">
        <div className="container">
          <div className="home-hero__grid">
            <div>
              <h1 className="home-hero__title">
                Train your ears on calibrated live sound.
              </h1>
              <p className="home-hero__lead">
                Compare unprocessed and studio-shaped channels across 8 instruments, drill 9 EQ pivot frequencies, benchmark full-band reference curves, and plan PA coverage in 2D and 3D room blueprints.
              </p>
              <div className="home-hero__actions">
                <Link to="/mixing-station?tab=instruments" className="btn btn--primary">
                  <SlidersHorizontal size={16} aria-hidden="true" />
                  Open Mixing Station
                </Link>
                <Link to="/mixing-station?tab=track-mixer" className="home-hero__textlink">
                  Launch Track Mixer <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </div>

            <Link
              to="/mixing-station?tab=instruments"
              className="hero-workbench-card"
              aria-label="Open interactive Mixing Learning Station and Acoustics Planner"
            >
              <div className="hero-workbench-card__bar">
                <span style={{ color: 'var(--text)' }}>Vocal Lead · Channel Strip EQ</span>
                <span>250 Hz -3.2 dB · Q 1.4</span>
              </div>

              <div style={{ padding: '18px 18px 12px', background: 'var(--bg)' }}>
                <svg
                  viewBox="0 0 540 164"
                  width="100%"
                  height="164"
                  role="img"
                  aria-label="Parametric EQ response curve showing high-pass at 90 Hz and 250 Hz low-mid attenuation"
                  style={{ display: 'block', overflow: 'visible' }}
                >
                  <line x1="20" y1="32" x2="520" y2="32" stroke="#1E222B" strokeWidth="1" />
                  <line x1="20" y1="60" x2="520" y2="60" stroke="#1E222B" strokeWidth="1" />
                  <line x1="20" y1="88" x2="520" y2="88" stroke="#2D3340" strokeDasharray="3 4" strokeWidth="1" />
                  <line x1="20" y1="116" x2="520" y2="116" stroke="#1E222B" strokeWidth="1" />
                  <line x1="20" y1="144" x2="520" y2="144" stroke="#1E222B" strokeWidth="1" />

                  <line x1="104" y1="20" x2="104" y2="148" stroke="#1E222B" strokeWidth="1" />
                  <line x1="210" y1="20" x2="210" y2="148" stroke="#1E222B" strokeWidth="1" />
                  <line x1="318" y1="20" x2="318" y2="148" stroke="#1E222B" strokeWidth="1" />
                  <line x1="428" y1="20" x2="428" y2="148" stroke="#1E222B" strokeWidth="1" />

                  <path
                    d="M 24 148 Q 52 146 64 126 T 126 90 Q 156 98 178 108 Q 214 96 294 74 Q 350 64 392 66 Q 446 69 518 74 L 518 148 Z"
                    fill="rgba(224, 159, 62, 0.08)"
                  />
                  <path
                    d="M 24 148 Q 52 146 64 126 T 126 90 Q 156 98 178 108 Q 214 96 294 74 Q 350 64 392 66 Q 446 69 518 74"
                    fill="none"
                    stroke="#E09F3E"
                    strokeWidth="2.2"
                  />

                  {EQ_NODES.map((n) => (
                    <g key={n.freq}>
                      <circle
                        cx={n.x}
                        cy={n.y}
                        r={n.active ? 5.5 : 4}
                        fill={n.active ? '#E09F3E' : '#13151A'}
                        stroke={n.active ? '#F5D08A' : '#94A3B8'}
                        strokeWidth="1.6"
                      />
                      <text
                        x={n.x}
                        y={n.active ? 132 : Math.max(16, n.y - 12)}
                        textAnchor="middle"
                        fill={n.active ? '#E09F3E' : '#94A3B8'}
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {n.freq}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>

              <div className="hero-workbench-card__spec">
                <div className="hero-workbench-card__cell">
                  Room Acoustics
                  <span className="hero-workbench-card__val" style={{ color: '#36B37E' }}>
                    65 × 38 ft · RT60 0.81 s
                  </span>
                </div>
                <div className="hero-workbench-card__cell">
                  Delay Fill Align
                  <span className="hero-workbench-card__val" style={{ color: '#E09F3E' }}>
                    +28.4 ms · 108 dB SPL
                  </span>
                </div>
              </div>
            </Link>
          </div>
        </div>
      </section>

      <section className="directory-section">
        <div className="container">
          <div className="directory-heading">Workstations</div>

          <div className="workstations-table">
            <Link to="/live-sound" className="ws-cell">
              <div>
                <div className="ws-cell__title">
                  <span>Live Sound Console</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--muted)' }}>
                    /live-sound
                  </span>
                </div>
                <p className="ws-cell__desc">
                  Real-time Web Audio RTA spectrum analyzer, A/C/Z SPL metering, feedback ring finder, phase alignment calculator, speaker limiter, and show logging.
                </p>
              </div>
              <span className="ws-cell__action">
                Open Live Console <ArrowRight size={14} aria-hidden="true" />
              </span>
            </Link>

            <Link to="/mixing-station?tab=instruments" className="ws-cell">
              <div>
                <div className="ws-cell__title">
                  <span>Mixing &amp; Acoustics Station</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--muted)' }}>
                    /mixing-station
                  </span>
                </div>
                <p className="ws-cell__desc">
                  Audition untreated vs. console-processed channels across 8 instruments, drill 9 EQ pivot frequencies, benchmark full-band mixes, and plan 2D/3D PA acoustics.
                </p>
              </div>
              <span className="ws-cell__action">
                Open station <ArrowRight size={14} aria-hidden="true" />
              </span>
            </Link>
          </div>
        </div>
      </section>

      <section className="guides-section">
        <div className="container">
          <div className="directory-heading">Engineering References</div>

          <div className="guides-list">
            <Link to="/mixing-station?tab=track-mixer" className="guide-row">
              <div>
                <span className="guide-row__name">Live Track Mixer</span>
                <p className="guide-row__desc">
                  Practice 8-band parametric EQ and dynamics compression on built-in audio or local tracks.
                </p>
              </div>
              <ArrowRight size={16} color="var(--muted)" aria-hidden="true" />
            </Link>

            <Link to="/signal-flow" className="guide-row">
              <div>
                <span className="guide-row__name">Signal Flow Architecture</span>
                <p className="guide-row__desc">
                  Interactive stage-to-FOH block diagrams for small chapel, powered PA, and digital stagebox rigs.
                </p>
              </div>
              <ArrowRight size={16} color="var(--muted)" aria-hidden="true" />
            </Link>

            <Link to="/learn" className="guide-row">
              <div>
                <span className="guide-row__name">Audio Curriculum</span>
                <p className="guide-row__desc">
                  Structured training covering gain staging, feedback ringing, vocal clarity, and PA alignment.
                </p>
              </div>
              <ArrowRight size={16} color="var(--muted)" aria-hidden="true" />
            </Link>

            <Link to="/equipment" className="guide-row">
              <div>
                <span className="guide-row__name">System Hardware Sizing</span>
                <p className="guide-row__desc">
                  Speaker coverage, console I/O, and acoustic treatment calculations matched to room capacity.
                </p>
              </div>
              <ArrowRight size={16} color="var(--muted)" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
