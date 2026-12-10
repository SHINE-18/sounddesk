import { useEffect, useState } from 'react';
import { Square, TriangleAlert } from 'lucide-react';
import { OWNERSHIP_ROWS, SOUNDCHECK_GUIDES } from '../../data/instruments';
import { trainerAudio } from '../../audio/trainerEngine';
import { useStationStore } from '../../store/useStationStore';

const RING_FREQS = [320, 640, 1250, 2450, 3800, 4900];

export function LivePlaybookLab() {
  const { tier } = useStationStore();
  const [fbPlaying, setFbPlaying] = useState(false);
  const [targetHz, setTargetHz] = useState(2450);
  const [notchHz, setNotchHz] = useState(1000);

  useEffect(() => {
    return () => trainerAudio.stopFeedbackSim();
  }, []);

  const toggleFb = () => {
    if (fbPlaying) {
      trainerAudio.stopFeedbackSim();
      setFbPlaying(false);
    } else {
      trainerAudio.startFeedbackSim(targetHz, notchHz);
      setFbPlaying(true);
    }
  };

  const newPitch = () => {
    const next = RING_FREQS[Math.floor(Math.random() * RING_FREQS.length)];
    setTargetHz(next);
    if (fbPlaying) trainerAudio.setFeedbackTarget(next);
  };

  const onSweepChange = (val: number) => {
    setNotchHz(val);
    trainerAudio.setFeedbackNotch(val);
  };

  const ratio = Math.abs(Math.log2(notchHz / targetHz));

  return (
    <div className="lab-grid">
      <div className="ms-box">
        <div className="ms-box__hdr">
          <span className="ms-box__title">Live Mix Frequency Ownership Map (Zero Clash Guide)</span>
          <span className="ms-box__sub">Who owns what zone + what to carve out live</span>
        </div>
        <div className="ms-box__body" style={{ overflowX: 'auto' }}>
          <table className="own-table" id="ownershipTable">
            <thead>
              <tr>
                <th>Frequency Zone</th>
                <th>Primary Owner</th>
                <th>Who to Cut Live</th>
                <th>Engineering Why</th>
              </tr>
            </thead>
            <tbody>
              {OWNERSHIP_ROWS.map((r) => (
                <tr key={r.band}>
                  <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--ms-gold)', fontWeight: 700 }}>{r.band}</td>
                  <td style={{ color: 'var(--ms-text)', fontWeight: 600 }}>{r.owner}</td>
                  <td style={{ color: 'var(--ms-red)' }}>{r.cut}</td>
                  <td style={{ color: 'var(--ms-sub)' }}>{r.why}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="coach-stack">
        <div className="ms-box">
          <div className="ms-box__hdr">
            <span className="ms-box__title" style={{ color: 'var(--ms-red)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <TriangleAlert size={14} /> Live Feedback Ring-Out Simulator
            </span>
            <span className="ms-box__sub">Train your ears to catch mic howl before the congregation hears it</span>
          </div>
          <div className="ms-box__body">
            <p style={{ fontSize: '0.86rem', color: 'var(--ms-sub)', marginBottom: '10px' }}>
              Trigger a realistic room feedback howl and practice carving it out with a narrow notch slider (
              <code>Q = 8.0</code>). Watch how quickly the feedback collapses when you hit the exact pitch!
            </p>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
              <button
                className="play-fab"
                id="fbStartBtn"
                style={{ background: '#C81E3D', borderColor: '#9E1932', color: '#fff' }}
                onClick={toggleFb}
              >
                {fbPlaying ? <><Square size={12} fill="currentColor" /> STOP RINGING</> : <><TriangleAlert size={13} /> TRIGGER FEEDBACK RING</>}
              </button>
              <button className="btn btn--outline btn--sm" onClick={newPitch}>
                New Ring Frequency
              </button>
            </div>
            <div className="lab-knob-card">
              <div className="lab-knob-card__top">
                <span className="lab-knob-card__lbl">Notch Filter Sweep (Find &amp; Kill Ring)</span>
                <span className="lab-knob-card__val">{Math.round(notchHz)} Hz</span>
              </div>
              <input
                type="range"
                min={150}
                max={6000}
                step={10}
                value={notchHz}
                onChange={(e) => onSweepChange(parseFloat(e.target.value))}
              />
            </div>
            <div style={{ marginTop: '10px', fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}>
              {!fbPlaying && (
                <span style={{ color: 'var(--ms-gold)' }}>
                  Click &ldquo;Trigger Feedback Ring&rdquo; (keep headphones/speakers at comfortable volume).
                </span>
              )}
              {fbPlaying && ratio < 0.06 && (
                <span style={{ color: 'var(--ms-mint)' }}>
                  Feedback notched cleanly near {targetHz} Hz.
                </span>
              )}
              {fbPlaying && ratio >= 0.06 && ratio < 0.25 && (
                <span style={{ color: 'var(--ms-gold)' }}>
                  Almost there—nudge your Notch slider slightly to lock onto the ring!
                </span>
              )}
              {fbPlaying && ratio >= 0.25 && (
                <span style={{ color: 'var(--ms-red)' }}>
                  Feedback ringing live — sweep the notch filter frequency to locate and attenuate the peak.
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="ms-box">
          <div className="ms-box__hdr">
            <span className="ms-box__title" style={{ color: 'var(--ms-mint)' }}>Live Soundcheck Order (By Skill Tier)</span>
          </div>
          <div className="ms-box__body" id="playbookTierChecklist">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {SOUNDCHECK_GUIDES[tier].map((line, i) => (
                <div
                  key={i}
                  style={{
                    padding: '9px 11px',
                    borderRadius: '6px',
                    background: 'var(--ms-bay)',
                    border: '1px solid var(--ms-border)',
                    fontSize: '0.84rem',
                    color: 'var(--ms-text)',
                    lineHeight: 1.5
                  }}
                >
                  {line}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

