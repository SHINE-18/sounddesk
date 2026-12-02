import { useEffect, useState } from 'react';
import { Droplets, Repeat, Zap } from 'lucide-react';
import '../styles/equipment.css';

interface GearCardData {
  cat: string;
  name: string;
  price: string;
  specs: string;
  why: string;
}

const TIER_DATA: Record<
  'budget' | 'mid' | 'pro',
  {
    badge: string;
    badgeCls: string;
    title: string;
    desc: string;
    total: string;
    cards: GearCardData[];
  }
> = {
  budget: {
    badge: 'CONGREGATION < 100',
    badgeCls: 'badge--accent',
    title: 'Small Sanctuary / Portable PA Rig',
    desc: 'Simple, reliable setup for Bible studies, small churches, and mobile prayer teams.',
    total: '~₹15,000 – ₹28,000',
    cards: [
      {
        cat: 'Vocal Microphones',
        name: 'Ahuja AUD-101XLR / Behringer XM8500',
        price: '₹1,400 – ₹2,500',
        specs: 'Cardioid dynamic mics with heavy metal body and high feedback resistance.',
        why: 'Indestructible build handles Indian humidity and drops without failing.'
      },
      {
        cat: 'Main PA Speakers',
        name: 'Ahuja SRX-120DX / Studiomaster FIRE 12A',
        price: '₹9,000 – ₹14,000 pair',
        specs: '12-inch 2-way cabinets (100W–200W RMS) for speech projection.',
        why: 'Replacement diaphragms and service parts are available in almost every Indian town.'
      },
      {
        cat: 'Cables & Accessories',
        name: 'MX / Roxtone Balanced Cable Kit',
        price: '₹2,000 – ₹3,000',
        specs: '2× 5m XLR cables, 1× 1/4" TS guitar wire, stereo playback adapter, 2 speaker stands.',
        why: '100% shielded copper XLR prevents 90% of common 50Hz church buzz.'
      }
    ]
  },
  mid: {
    badge: 'GROWING SANCTUARY',
    badgeCls: 'badge--primary',
    title: 'Live Worship Band & Broadcast',
    desc: 'For sanctuaries of 100–350 people with acoustic band, stage monitors & YouTube livestream.',
    total: '~₹45,000 – ₹70,000',
    cards: [
      {
        cat: 'Audio Mixer',
        name: 'Yamaha MG12XU / Allen & Heath ZED-12FX',
        price: '₹18,000 – ₹24,000',
        specs: '12 channels, 1-knob compressors, 2 Aux sends, built-in SPX FX & 24-bit USB interface.',
        why: 'Built-in USB streams crisp digital sound straight to OBS/YouTube without ground hum.'
      },
      {
        cat: 'Microphones & DIs',
        name: '2× Shure SM58 + Behringer Ultra-DI',
        price: '₹15,000 – ₹19,000',
        specs: 'Industry gold-standard SM58 vocals + DI400P isolation DIs for keys & acoustic.',
        why: 'SM58 cuts right through full worship music without piercing sibilance.'
      },
      {
        cat: 'Powered Loudspeakers',
        name: 'Yamaha DBR10 / QSC CP8 Active Pair',
        price: '₹28,000 – ₹36,000 pair',
        specs: '700W–1000W Class-D bi-amplified active tops with built-in DSP protection.',
        why: 'Zero heavy external amp racks and internal limiters protect drivers from accidental mic drops.'
      },
      {
        cat: 'Stage Monitoring',
        name: 'Behringer Powerplay P2 + KZ ZS10 IEMs',
        price: '₹4,000 – ₹6,000 per musician',
        specs: 'Compact wired beltpack monitor amp with locking XLR & multi-driver IEMs.',
        why: 'Switching leaders from floor wedges to wired IEMs drops muddy stage noise by 80%.'
      }
    ]
  },
  pro: {
    badge: 'MULTI-CAMPUS STANDARD',
    badgeCls: 'badge--accent',
    title: 'Digital Production & Broadcast',
    desc: 'Larger sanctuaries (300–1000+ seats), multitrack recording, and dedicated livestream mixes.',
    total: '~₹90,000 – ₹1,80,000+',
    cards: [
      {
        cat: 'Digital Console',
        name: 'Behringer X32 / Midas M32 / Yamaha TF',
        price: '₹65,000 – ₹1,15,000',
        specs: '32–40 channels, motorized faders, 16 mix buses, DCA groups, USB scene recall & iPad app.',
        why: 'Save full worship mix scenes on USB so any trained volunteer gets consistent Sunday tone.'
      },
      {
        cat: 'Digital Wireless',
        name: 'Sennheiser EW-D / Shure SLX-D',
        price: '₹35,000 – ₹55,000',
        specs: 'UHF digital encryption with auto frequency scan & rechargeable cells.',
        why: 'Clean RF coordination rejects nearby 4G/5G cell tower interference.'
      },
      {
        cat: 'Concert FOH & Subs',
        name: 'QSC K12.2 + KS118 Powered Sub',
        price: '₹75,000 – ₹1,40,000',
        specs: 'Directivity-matched 2000W tops paired with high-headroom 18-inch subwoofers.',
        why: 'Uniform dispersion reaches far pews clearly while Mono Center/Cardioid subs keep stage clean.'
      },
      {
        cat: 'System DSP',
        name: 'DBX DriveRack PA2',
        price: '₹24,000 – ₹28,000',
        specs: 'RTA auto-room EQ, sub crossover alignment, delay & brickwall speaker limiters.',
        why: 'Safeguards loudspeaker drivers during high-energy guest events.'
      }
    ]
  }
};

export function EquipmentPage() {
  const [tier, setTier] = useState<'budget' | 'mid' | 'pro'>('budget');
  const [inputs, setInputs] = useState<'small' | 'mid' | 'large'>('small');
  const [aux, setAux] = useState<'none' | 'one' | 'multi'>('none');
  const [speakers, setSpeakers] = useState<'passive' | 'active'>('passive');

  useEffect(() => {
    document.title = 'SoundDesk — Equipment & Care Guide';
  }, []);

  const currentTier = TIER_DATA[tier];
  const tips: string[] = [];
  let title = '';

  if (inputs === 'small') {
    title = 'Compact Setup (2–4 XLR Inputs)';
    tips.push('Reserve XLR preamps strictly for Pastor & Worship Leader vocals. Send keyboards & laptops to stereo 1/4" channels.');
  } else if (inputs === 'mid') {
    title = 'Standard Worship Band (6–12 XLR Inputs)';
    tips.push('Prioritize vocals first, acoustic/keys via DIs next. On acoustic drums, close-mic Kick first before adding an overhead.');
  } else {
    title = 'High-Capacity Console (16+ Channels)';
    tips.push('Assign all vocals to a single DCA/VCA group so you can balance singing level against instruments with one fader.');
  }

  if (aux === 'none') {
    tips.push('Without Aux sends, position Main PA slightly in front of mics and angle cleanly forward to avoid feedback.');
  } else if (aux === 'one') {
    tips.push('Set Aux 1 to PRE-FADER for a floor wedge—send only lead vocal & pitch instrument cleanly.');
  } else {
    tips.push('Use Aux 1–2 for stage IEMs/wedges and dedicate Aux 3–4 or a Matrix Bus specifically to your YouTube livestream.');
  }

  if (speakers === 'passive') {
    tips.push('Power Sequence: Always turn Amps ON last and turn Amps OFF first! Use 14 AWG heavy copper speaker cable.');
  } else {
    tips.push('Set active speaker back-panel gains at 12 o’clock unity (LINE mode) and control house SPL from console faders.');
  }

  return (
    <div>
      <header className="eqp-hero">
        <div className="container">
          <h1>Sanctuary Gear Guide</h1>
          <p className="hero__subtitle" style={{ fontSize: '1.0625rem', marginBottom: 0 }}>
            Field-tested mixer, mic, and PA setups engineered for Indian churches, humidity, and power conditions.
          </p>
        </div>
      </header>

      <main className="container" style={{ paddingTop: 'var(--sp-5)', paddingBottom: 'var(--sp-7)' }}>
        <div className="section-label">
          <span className="section-label__num">01</span>
          <span className="section-label__text">Budget Tier Blueprints</span>
          <span className="section-label__line" />
        </div>

        <div className="tabs">
          <button className={`tab${tier === 'budget' ? ' active' : ''}`} onClick={() => setTier('budget')}>
            Budget (₹15k – ₹28k)
          </button>
          <button className={`tab${tier === 'mid' ? ' active' : ''}`} onClick={() => setTier('mid')}>
            Mid-Range (₹45k – ₹70k)
          </button>
          <button className={`tab${tier === 'pro' ? ' active' : ''}`} onClick={() => setTier('pro')}>
            Pro Campus (₹90k+)
          </button>
        </div>

        <div className="tier-summary-card">
          <div>
            <span className={`badge ${currentTier.badgeCls}`}>{currentTier.badge}</span>
            <div className="tier-summary__title" style={{ marginTop: '6px' }}>{currentTier.title}</div>
            <p style={{ color: 'var(--text-secondary)', margin: 0, fontSize: '0.9375rem' }}>{currentTier.desc}</p>
          </div>
          <div className="tier-summary__price">Total: {currentTier.total}</div>
        </div>

        <div className="gear-grid">
          {currentTier.cards.map((c) => (
            <div key={c.name} className="gear-card">
              <div className="gear-card__header">
                <div>
                  <div className="gear-card__cat">{c.cat}</div>
                  <div className="gear-card__name">{c.name}</div>
                </div>
                <div className="gear-card__price">{c.price}</div>
              </div>
              <p className="gear-card__specs">{c.specs}</p>
              <div className="gear-card__why">
                <strong>Field Insight:</strong> {c.why}
              </div>
            </div>
          ))}
        </div>

        <section className="quiz-card">
          <div className="section-label">
            <span className="section-label__num">02</span>
            <span className="section-label__text">Mixer Diagnostic // Optimize Your Existing Gear</span>
            <span className="section-label__line" />
          </div>

          <div className="quiz-question">
            <span className="quiz-label">1. How many XLR microphone inputs are on your mixer?</span>
            <div className="quiz-options">
              {(['small', 'mid', 'large'] as const).map((v) => (
                <button
                  key={v}
                  className={`quiz-option-btn${inputs === v ? ' selected' : ''}`}
                  onClick={() => setInputs(v)}
                >
                  {v === 'small' ? '2 to 4 XLR inputs' : v === 'mid' ? '6 to 12 XLR inputs' : '16+ XLR inputs'}
                </button>
              ))}
            </div>
          </div>

          <div className="quiz-question">
            <span className="quiz-label">2. Does your console have Aux Monitor Sends?</span>
            <div className="quiz-options">
              {(['none', 'one', 'multi'] as const).map((v) => (
                <button
                  key={v}
                  className={`quiz-option-btn${aux === v ? ' selected' : ''}`}
                  onClick={() => setAux(v)}
                >
                  {v === 'none' ? 'No Aux knobs' : v === 'one' ? '1 or 2 Aux Sends' : '4+ Aux Sends / Buses'}
                </button>
              ))}
            </div>
          </div>

          <div className="quiz-question">
            <span className="quiz-label">3. How are your main PA speakers powered?</span>
            <div className="quiz-options">
              {(['passive', 'active'] as const).map((v) => (
                <button
                  key={v}
                  className={`quiz-option-btn${speakers === v ? ' selected' : ''}`}
                  onClick={() => setSpeakers(v)}
                >
                  {v === 'passive' ? 'Passive (External Power Amp)' : 'Active / Powered (AC Powered)'}
                </button>
              ))}
            </div>
          </div>

          <div className="quiz-result-box visible">
            <div className="quiz-result-title">{title}</div>
            <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              {tips.map((t, i) => (
                <div key={i} style={{ marginBottom: '8px' }}>• {t}</div>
              ))}
            </div>
          </div>
        </section>

        <section className="section" style={{ paddingBottom: 0 }}>
          <div className="section-label">
            <span className="section-label__num">03</span>
            <span className="section-label__text">Care &amp; Longevity</span>
            <span className="section-label__line" />
          </div>
          <div className="maint-grid">
            <div className="maint-card">
              <span className="maint-card__icon"><Zap size={20} color="var(--primary)" aria-hidden="true" /></span>
              <div className="maint-card__title">Voltage Fluctuations &amp; Earthing</div>
              <p className="maint-card__desc">
                Run audio consoles behind a Servo Voltage Stabilizer or Online UPS and never use ungrounded 2-pin sockets — clean earthing eliminates 90% of guitar/DI buzz.
              </p>
            </div>
            <div className="maint-card">
              <span className="maint-card__icon"><Droplets size={20} color="var(--accent)" aria-hidden="true" /></span>
              <div className="maint-card__title">Dust &amp; Monsoon Humidity</div>
              <p className="maint-card__desc">
                Keep a vinyl/canvas dust cover over your board between services and store silica gel packs inside mic cases during monsoon humidity.
              </p>
            </div>
            <div className="maint-card">
              <span className="maint-card__icon"><Repeat size={20} color="var(--text-secondary)" aria-hidden="true" /></span>
              <div className="maint-card__title">The &ldquo;Over-Under&rdquo; Cable Wrap</div>
              <p className="maint-card__desc">
                Never elbow-wrap XLR cables. Teaching volunteers the Over-Under wrap prevents internal shield fractures and intermittent crackles.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

