import { useEffect, useState } from 'react';
import '../styles/signal-flow.css';

interface NodeInfo {
  category: string;
  title: string;
  desc: string;
  cable: string;
  level: string;
  mistake: string;
}

const NODE_DETAILS: Record<string, NodeInfo> = {
  'mic-vocal': {
    category: 'AUDIO SOURCE',
    title: 'Vocal / Pastor Microphone (Dynamic Cardioid)',
    desc: 'Converts acoustic air vibrations from the vocal cords into a low-voltage electrical signal (-50 dBu). Rugged and handles high SPL without requiring 48V phantom power.',
    cable: 'Balanced XLR (Female to Male)',
    level: 'Mic Level (-60 to -40 dBu)',
    mistake: 'Using an unbalanced 1/4" phone jack cable, which introduces loud AC 50Hz hum near power wires.'
  },
  ch1: {
    category: 'MIXER INPUT STAGE',
    title: 'Mixer Channel 1 (Preamp & EQ Strip)',
    desc: 'Amplifies weak mic voltage to workable line level via GAIN, engages an 80Hz High-Pass Filter (HPF) to cut thumps, and shapes tone with EQ.',
    cable: 'Internal console circuit trace',
    level: 'Internal Line Level (0 dBu nominal)',
    mistake: 'Leaving Gain near zero and slamming fader to +10 dB—produces noisy hiss with poor headroom.'
  },
  'main-bus': {
    category: 'SUMMING BUS',
    title: 'Master Stereo Summing Bus (L/R)',
    desc: 'Combines all channel signals into Left & Right master buses driving house amplifiers and speakers.',
    cable: 'Internal Console Summing Network',
    level: 'Line Level (+4 dBu Professional)',
    mistake: 'Driving channel faders into red clip lights, distorting signal before it ever reaches the PA.'
  },
  'power-amp': {
    category: 'POWER AMPLIFICATION',
    title: 'Stereo Power Amplifier (Ahuja / Studiomaster)',
    desc: 'Amplifies line-level voltage from the mixer to high wattage capable of driving passive loudspeakers.',
    cable: 'Balanced 1/4" TRS or XLR from mixer output',
    level: 'Output: High-Voltage Speaker Level',
    mistake: 'Wiring too many speakers in parallel (below rated impedance), overheating and shutting down amps mid-service.'
  },
  'passive-speakers': {
    category: 'ACOUSTIC TRANSDUCER',
    title: 'Passive Front-of-House (FOH) Speakers',
    desc: 'Houses low-frequency woofers and compression horns powered externally by amplifiers.',
    cable: 'Heavy-Gauge Speaker Cable (Speakon)',
    level: 'Speaker Level (Power in Watts)',
    mistake: 'Using thin guitar instrument wire instead of heavy speaker wire—causes power loss and fire risk.'
  },
  'inst-guitar': {
    category: 'AUDIO SOURCE',
    title: 'Acoustic Guitar (Piezo Pickup)',
    desc: 'Outputs an unbalanced, high-impedance (Hi-Z) signal that loses highs rapidly past 4–5m.',
    cable: '1/4" TS Instrument Cable (Under 3m)',
    level: 'Instrument Level (High Impedance)',
    mistake: 'Connecting long TS runs directly into a distant mixer without a DI box.'
  },
  'di-box': {
    category: 'IMPEDANCE CONVERTER',
    title: 'Direct Injection (DI) Box',
    desc: 'Converts unbalanced Hi-Z guitar/key signals into balanced mic-level XLR lines immune to hum over 100m.',
    cable: 'Input: 1/4" TS | Output: Balanced XLR',
    level: 'Converts Instrument to Mic Level',
    mistake: 'Forgetting to test the Ground Lift switch when a 50Hz AC ground loop hum occurs.'
  },
  ch2: {
    category: 'MIXER INPUT STAGE',
    title: 'Channel 2: Acoustic Instrument Channel',
    desc: 'Receives balanced DI signal. Engage 90Hz HPF and gently cut 220–320 Hz to leave room for singers.',
    cable: 'Balanced XLR from DI box',
    level: 'Mic Level',
    mistake: 'Leaving HPF off—every palm thump on guitar body booms through the church subwoofers.'
  },
  'src-laptop': {
    category: 'AUDIO SOURCE',
    title: 'Presentation Laptop / Smartphone',
    desc: 'Headphone output playing backing tracks, prelude music, and sermon clips.',
    cable: '3.5mm Stereo to Dual 1/4" (or Stereo DI)',
    level: 'Consumer Line Level (-10 dBV)',
    mistake: 'Charging laptop on a dirty dimmer circuit creating AC buzz.'
  },
  'ch-stereo': {
    category: 'MIXER INPUT STAGE',
    title: 'Stereo Line Channel 3/4',
    desc: 'Dual 1/4" ganged L/R inputs for clean stereo media playback.',
    cable: 'Dual 1/4" TS/TRS or Stereo DI XLR',
    level: 'Line Level',
    mistake: 'Plugging a stereo 3.5mm output into a balanced mono TRS input—cancels out center vocals cleanly via phase!'
  },
  'mics-wireless': {
    category: 'AUDIO SOURCE',
    title: 'UHF / Digital Wireless Receiver',
    desc: 'Receives pastor lapel/headset radio signal and outputs balanced mic/line audio via XLR.',
    cable: 'Balanced XLR into console',
    level: 'Mic / Line Switchable',
    mistake: 'Hiding antennas inside steel rack drawers causing audio dropouts on stage.'
  },
  'ch-standard': {
    category: 'CONSOLE STAGE',
    title: '12-Channel Console Strip (Yamaha MG / Allen & Heath)',
    desc: 'Provides Pre-Fader Aux sends for monitors, sweepable mid EQ, and clean USB stereo out.',
    cable: 'Console Internal Architecture',
    level: 'Line Level',
    mistake: 'Setting monitor Aux knobs to POST-fader so FOH adjustments ruin performers’ stage monitors.'
  },
  'powered-pa': {
    category: 'ACTIVE LOUDSPEAKER',
    title: 'Active Powered Speakers (Yamaha DBR / QSC CP8)',
    desc: 'Built-in Class-D bi-amplifiers, DSP crossovers, and transducer protection limiters.',
    cable: 'Balanced XLR Line Level + AC Mains',
    level: 'Line Level Input (+4 dBu)',
    mistake: 'Leaving input switch on MIC while feeding +4 dBu console signal—causes instant harsh distortion.'
  },
  'aux-master': {
    category: 'AUXILIARY ROUTING',
    title: 'Aux 1 Master Send Output',
    desc: 'Independent bus feeding stage wedges so musicians hear rhythm & pitch cleanly.',
    cable: 'Balanced 1/4" TRS or XLR',
    level: 'Line Level (+4 dBu)',
    mistake: 'Sending boomy bass or loud drums through small vocal wedges.'
  },
  'stage-wedge': {
    category: 'MONITORING',
    title: 'Active Stage Floor Wedge',
    desc: 'Aimed directly up at singer’s ears from behind cardioid mic’s maximum null angle.',
    cable: 'Balanced XLR from Aux Output',
    level: 'Line Level into Powered Wedge',
    mistake: 'Placing wedge to the side of a supercardioid mic instead of its null angle.'
  },
  'usb-pc': {
    category: 'BROADCAST / RECORDING',
    title: 'Livestream Computer (OBS / vMix)',
    desc: 'Receives clean 24-bit digital audio straight from console USB interface.',
    cable: 'USB Type-A to Type-B / USB-C',
    level: 'Digital Stream (24-bit / 48 kHz)',
    mistake: 'Letting OBS meter clip above 0 dBFS—causes permanent digital crackle on YouTube.'
  },
  'stage-instruments': {
    category: 'PLATFORM INPUTS',
    title: 'Full Worship Band Stage Inputs',
    desc: 'Drum mics, bass DI, stereo keys DIs, guitar amp mics, and wireless vocals.',
    cable: 'Short stage XLR patches (2–3m)',
    level: 'Mic & Instrument Level',
    mistake: 'Poor cable labeling making live troubleshooting slow under pressure.'
  },
  'digital-stagebox': {
    category: 'DIGITAL TRANSMISSION',
    title: 'Digital Stagebox (Behringer S16 / Midas DL16)',
    desc: 'Remote-controlled stage preamps converting 16–32 channels into shielded Cat6 digital audio.',
    cable: 'Shielded Cat5e / Cat6 etherCON',
    level: 'AES50 Multichannel Digital',
    mistake: 'Using unshielded domestic Ethernet cables—stage ESD static drops audio!'
  },
  'digital-mixer': {
    category: 'DIGITAL MIXING CONSOLE',
    title: 'Digital Console (Behringer X32 / Yamaha TF)',
    desc: 'Full parametric EQ, compressors, gates, DCAs, scene recall, and independent Matrix buses.',
    cable: 'Cat6 AES50 + USB Multitrack',
    level: '40-Bit Floating Point DSP',
    mistake: 'Not saving USB backup scene files in case a volunteer overwrites routing.'
  },
  'loudspeaker-dsp': {
    category: 'SPEAKER MANAGEMENT',
    title: 'DSP Speaker Processor (DBX DriveRack PA2)',
    desc: 'Provides room EQ, phase-aligned sub crossover, delay alignment, and speaker limiters.',
    cable: 'Balanced XLR',
    level: 'Line Level (+4 dBu)',
    mistake: 'Bypassing limiters before high-energy youth events or guest DJs.'
  },
  'pro-line-array': {
    category: 'FOH SOUND SYSTEM',
    title: 'Flown Array / Active PA + Subwoofers',
    desc: 'Controlled coverage from front row to back pew using uniform vertical dispersion.',
    cable: 'Balanced XLR + AC Power',
    level: 'Active PA System',
    mistake: 'Aiming too flat toward glass/marble rear walls instead of congregation seating.'
  },
  'iem-hub': {
    category: 'MONITORING DISTRIBUTION',
    title: 'Personal In-Ear Monitor Hub (Powerplay P16-D)',
    desc: 'Routes 16 channels over Ethernet to stage performers so each musician mixes themselves.',
    cable: 'Cat5e Ethernet',
    level: 'Ultranet 16-Ch Digital',
    mistake: 'Running stereo links without room ambience mics, isolating musicians completely.'
  },
  'iem-earpieces': {
    category: 'PERSONAL AUDIO',
    title: 'In-Ear Monitors (IEMs)',
    desc: 'Multi-driver sealed earpieces isolating ~25 dB of stage roar for crystal pitch.',
    cable: 'Reinforced 3.5mm TRS',
    level: 'Headphone Level',
    mistake: 'Pulling one earbud out mid-song, causing ear-damaging volume levels on the single ear.'
  },
  'stream-daw': {
    category: 'LIVESTREAM BROADCAST',
    title: 'Dedicated Broadcast Matrix Stream',
    desc: 'Separate broadcast mix targeted to −14 LUFS with stereo ambience and glue limiting.',
    cable: 'USB 32-Ch / Dante',
    level: 'Digital Broadcast Feed',
    mistake: 'Pushing uncompressed dry church mic feed straight to online mobile listeners.'
  }
};

export function SignalFlowPage() {
  const [tier, setTier] = useState<'basic' | 'standard' | 'advanced'>('basic');
  const [selectedNode, setSelectedNode] = useState<string>('mic-vocal');

  useEffect(() => {
    document.title = 'SoundDesk — Interactive Signal Flow';
  }, []);

  const switchTier = (next: 'basic' | 'standard' | 'advanced') => {
    setTier(next);
    setSelectedNode(next === 'basic' ? 'mic-vocal' : next === 'standard' ? 'mics-wireless' : 'digital-mixer');
  };

  const info = NODE_DETAILS[selectedNode] || NODE_DETAILS['mic-vocal'];

  const renderNode = (nodeId: string, kindClass: string, tag: string, label: string, sub: string) => (
    <div
      key={nodeId + label}
      className={`sf-node ${kindClass}`}
      style={
        selectedNode === nodeId
          ? { borderColor: 'var(--primary)', background: 'var(--card-hover)' }
          : undefined
      }
      onClick={() => setSelectedNode(nodeId)}
    >
      <span
        className="sf-node__icon"
        style={{
          fontFamily: 'var(--font-mono)',
          fontSize: '0.68rem',
          fontWeight: 600,
          letterSpacing: '0.06em',
          color: selectedNode === nodeId ? 'var(--primary)' : 'var(--muted)'
        }}
      >
        {tag}
      </span>
      <div className="sf-node__label">{label}</div>
      <div className="sf-node__sub">{sub}</div>
    </div>
  );

  return (
    <div>
      <header className="sf-hero">
        <div className="container">
          <h1>Audio Signal Flow</h1>
          <p className="hero__subtitle" style={{ fontSize: '1.0625rem', marginBottom: 0 }}>
            Trace how sound travels from a voice or guitar through cables, preamps, DSP, and amplifiers to the congregation. Click any block to inspect specs and stage pitfalls.
          </p>
        </div>
      </header>

      <main className="container" style={{ paddingTop: 'var(--sp-5)' }}>
        <div className="tier-selector">
          <div className={`tier-card tier-card--basic${tier === 'basic' ? ' active' : ''}`} onClick={() => switchTier('basic')}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--muted)' }}>Small Setup</span>
            <h3 className="tier-card__title" style={{ marginTop: '4px' }}>Basic Analog PA</h3>
            <p className="tier-card__desc">2–6 channels, analog power amplifier, passive speakers. Under ₹25k setups.</p>
          </div>
          <div className={`tier-card tier-card--standard${tier === 'standard' ? ' active' : ''}`} onClick={() => switchTier('standard')}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--muted)' }}>Medium Church</span>
            <h3 className="tier-card__title" style={{ marginTop: '4px' }}>Standard Worship Band</h3>
            <p className="tier-card__desc">12–16 channel mixer, active PA, DI boxes, stage wedges &amp; USB stream.</p>
          </div>
          <div className={`tier-card tier-card--advanced${tier === 'advanced' ? ' active' : ''}`} onClick={() => switchTier('advanced')}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--muted)' }}>Large Sanctuary</span>
            <h3 className="tier-card__title" style={{ marginTop: '4px' }}>Pro Digital Console</h3>
            <p className="tier-card__desc">Cat6 stageboxes, personal IEMs, matrix broadcast &amp; speaker DSP.</p>
          </div>
        </div>

        <div className="sf-inspector">
          <div className="sf-inspector__header">
            <div className="sf-inspector__category">{info.category}</div>
            <h2 className="sf-inspector__title">{info.title}</h2>
          </div>
          <div className="sf-inspector__body">
            <p className="sf-inspector__desc">{info.desc}</p>
            <div className="sf-inspector__specs">
              <div className="spec-item">
                <div className="spec-item__label">Cable / Connection</div>
                <div className="spec-item__value">{info.cable}</div>
              </div>
              <div className="spec-item">
                <div className="spec-item__label">Nominal Level</div>
                <div className="spec-item__value">{info.level}</div>
              </div>
            </div>
            <div className="info-box info-box--warning" style={{ marginTop: 'var(--sp-3)', padding: 'var(--sp-3)' }}>
              <div className="info-box__title" style={{ fontSize: '0.8125rem' }}>Common Stage Pitfall</div>
              <div style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>{info.mistake}</div>
            </div>
          </div>
        </div>

        <section className="sf-diagram-section">
          {tier === 'basic' && (
            <div className="sf-diagram-wrap active">
              <div className="sf-diagram-title">
                <h3>Basic Analog Signal Routing</h3>
                <p>Click any block to inspect its technical details, cables, and stage pitfalls.</p>
              </div>
              <div className="sf-flow">
                <div className="sf-row">
                  {renderNode('mic-vocal', 'sf-node--source', 'IN 01', 'Pastor / Vocal Mic', 'Shure SM58 / Ahuja')}
                  <div className="sf-connector sf-connector--xlr" data-label="XLR" />
                  {renderNode('ch1', 'sf-node--channel', 'CH 01', 'Channel 1', 'Gain → HPF → EQ')}
                  <div className="sf-connector sf-connector--bus" />
                  {renderNode('main-bus', 'sf-node--bus', 'BUS L/R', 'Master Stereo Bus', 'Main L/R Faders')}
                  <div className="sf-connector sf-connector--line" data-label="1/4' TRS" />
                  {renderNode('power-amp', 'sf-node--processor', 'AMP', 'Stereo Power Amp', 'Ahuja / Studiomaster')}
                  <div className="sf-connector sf-connector--speaker" data-label="Speaker Cable" />
                  {renderNode('passive-speakers', 'sf-node--output', 'OUT PA', 'Main Passive PA', 'Left & Right')}
                </div>
                <div className="sf-row">
                  {renderNode('inst-guitar', 'sf-node--source', 'IN 02', 'Acoustic Guitar', 'Piezo Pickup')}
                  <div className="sf-connector sf-connector--ts" data-label="1/4' TS" />
                  {renderNode('di-box', 'sf-node--processor', 'DI BOX', 'Passive DI Box', 'Impedance Matcher')}
                  <div className="sf-connector sf-connector--xlr" data-label="XLR" />
                  {renderNode('ch2', 'sf-node--channel', 'CH 02', 'Channel 2', 'Gain → Cut 300Hz')}
                  <div className="sf-connector sf-connector--bus" />
                  {renderNode('main-bus', 'sf-node--bus', 'SUM L/R', 'Master Bus', '(Summed into PA)')}
                </div>
                <div className="sf-row">
                  {renderNode('src-laptop', 'sf-node--source', 'IN 3/4', 'Laptop / Phone', 'Worship Tracks')}
                  <div className="sf-connector sf-connector--line" data-label="3.5mm to 1/4'" />
                  {renderNode('ch-stereo', 'sf-node--channel', 'ST 3/4', 'Stereo Ch 3/4', 'Line Input')}
                  <div className="sf-connector sf-connector--bus" />
                  {renderNode('main-bus', 'sf-node--bus', 'SUM L/R', 'Master Bus', '(Summed into PA)')}
                </div>
              </div>
            </div>
          )}

          {tier === 'standard' && (
            <div className="sf-diagram-wrap active">
              <div className="sf-diagram-title">
                <h3>Standard Powered Setup with Dedicated Monitors</h3>
                <p>Active powered speakers with independent Stage Wedge Aux Sends and USB interface.</p>
              </div>
              <div className="sf-flow">
                <div className="sf-row">
                  {renderNode('mics-wireless', 'sf-node--source', 'RF / MIC', 'Wireless & Stage Mics', 'UHF Receiver')}
                  <div className="sf-connector sf-connector--xlr" data-label="Snake XLR" />
                  {renderNode('ch-standard', 'sf-node--channel', 'CH 1–8', 'Mixer Ch 1–8', 'Yamaha MG12XU')}
                  <div className="sf-connector sf-connector--bus" />
                  {renderNode('main-bus', 'sf-node--bus', 'MAIN L/R', 'Main Stereo Mix', 'XLR Out L/R')}
                  <div className="sf-connector sf-connector--xlr" data-label="Balanced XLR" />
                  {renderNode('powered-pa', 'sf-node--output', 'OUT PA', 'Active Powered PA', 'Yamaha DBR / QSC')}
                </div>
                <div className="sf-row">
                  {renderNode('ch-standard', 'sf-node--channel', 'PRE-FDR', 'Aux 1 Send Knob', 'Pre-Fader Tap')}
                  <div className="sf-connector sf-connector--line" data-label="Aux 1 Master" />
                  {renderNode('aux-master', 'sf-node--processor', 'AUX 01', 'Aux 1 Output', 'Stage Mix')}
                  <div className="sf-connector sf-connector--xlr" data-label="Balanced XLR" />
                  {renderNode('stage-wedge', 'sf-node--output', 'MON 01', 'Active Floor Monitor', 'Aimed at Vocals')}
                </div>
                <div className="sf-row">
                  {renderNode('main-bus', 'sf-node--bus', 'USB ADC', 'Console Master L/R', 'Internal ADC')}
                  <div className="sf-connector sf-connector--line" data-label="USB 2.0" />
                  {renderNode('usb-pc', 'sf-node--output', 'STREAM', 'Livestream PC', 'OBS / YouTube')}
                </div>
              </div>
            </div>
          )}

          {tier === 'advanced' && (
            <div className="sf-diagram-wrap active">
              <div className="sf-diagram-title">
                <h3>Advanced Digital Console &amp; Broadcast Routing</h3>
                <p>Cat6 digital stagebox, personal In-Ear Monitors (IEMs), and dedicated Livestream Matrix feed.</p>
              </div>
              <div className="sf-flow">
                <div className="sf-row">
                  {renderNode('stage-instruments', 'sf-node--source', 'STAGE I/O', 'All Stage Inputs', 'Drums, Bass, Keys')}
                  <div className="sf-connector sf-connector--xlr" data-label="Short XLR" />
                  {renderNode('digital-stagebox', 'sf-node--processor', 'S16', 'Digital Stagebox', 'Behringer S16')}
                  <div className="sf-connector sf-connector--cat6" data-label="Cat6 AES50" />
                  {renderNode('digital-mixer', 'sf-node--channel', 'FOH', 'Digital Console', 'Behringer X32 / TF')}
                  <div className="sf-connector sf-connector--line" data-label="Matrix L/R" />
                  {renderNode('loudspeaker-dsp', 'sf-node--processor', 'DSP', 'Speaker DSP', 'DriveRack PA2')}
                  <div className="sf-connector sf-connector--xlr" data-label="XLR Mains" />
                  {renderNode('pro-line-array', 'sf-node--output', 'ARRAY', 'Active Array & Subs', 'QSC K12.2 + KS118')}
                </div>
                <div className="sf-row">
                  {renderNode('digital-mixer', 'sf-node--channel', 'AUX 1–8', 'Digital Console', 'Ultranet / Aux 1–8')}
                  <div className="sf-connector sf-connector--cat6" data-label="Cat5e Cable" />
                  {renderNode('iem-hub', 'sf-node--processor', 'P16 HUB', 'Personal IEM Hub', 'Powerplay P16')}
                  <div className="sf-connector sf-connector--line" data-label="3.5mm" />
                  {renderNode('iem-earpieces', 'sf-node--output', 'IEM', "Musicians' IEMs", 'Zero Stage Bleed!')}
                </div>
                <div className="sf-row">
                  {renderNode('digital-mixer', 'sf-node--channel', 'MTX 1/2', 'Matrix 1/2 Broadcast', 'Limiter Bus')}
                  <div className="sf-connector sf-connector--line" data-label="USB 32-Ch" />
                  {renderNode('stream-daw', 'sf-node--output', 'STREAM', 'Broadcast PC', 'Streaming −14 LUFS')}
                </div>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

