import { useEffect, useMemo, useState } from 'react';
import { Headphones, Square, TriangleAlert, Volume2 } from 'lucide-react';
import { PIVOTS, QUIZ_POOLS } from '../../data/pivotsAndRefs';
import { trainerAudio } from '../../audio/trainerEngine';
import { useStationStore } from '../../store/useStationStore';

export function PivotQuizLab() {
  const {
    tier,
    activePivotFreq,
    quizScore,
    quizAttempts,
    quizStreak,
    setActivePivotFreq,
    recordQuizAnswer
  } = useStationStore();

  const [pivotPlaying, setPivotPlaying] = useState(false);
  const [quizPlaying, setQuizPlaying] = useState(false);
  const [quizBypass, setQuizBypass] = useState(false);

  const pool = QUIZ_POOLS[tier];
  const [targetHz, setTargetHz] = useState<number>(() => pool[0]);
  const [selectedGuess, setSelectedGuess] = useState<number | null>(null);

  const activeIdx = useMemo(() => Math.max(0, PIVOTS.findIndex((p) => p.hz === activePivotFreq)), [activePivotFreq]);
  const activePivot = PIVOTS[activeIdx] || PIVOTS[2];

  useEffect(() => {
    // Pick a clean new quiz pitch whenever skill tier changes pool size
    const nextPool = QUIZ_POOLS[tier];
    const nextHz = nextPool[Math.floor(Math.random() * nextPool.length)];
    setTargetHz(nextHz);
    setSelectedGuess(null);
    setQuizBypass(false);
    if (quizPlaying) {
      trainerAudio.startQuizAudio(nextHz, tier, false);
    }
  }, [tier]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    return () => {
      trainerAudio.stopPivotTone();
      trainerAudio.stopQuizAudio();
    };
  }, []);

  const togglePivotAudio = () => {
    if (pivotPlaying) {
      trainerAudio.stopPivotTone();
      setPivotPlaying(false);
    } else {
      setQuizPlaying(false);
      trainerAudio.startPivotTone(activePivot.hz);
      setPivotPlaying(true);
    }
  };

  const selectPivot = (hz: number) => {
    setActivePivotFreq(hz);
    if (pivotPlaying) trainerAudio.startPivotTone(hz);
  };

  const toggleQuizPlay = () => {
    if (quizPlaying) {
      trainerAudio.stopQuizAudio();
      setQuizPlaying(false);
    } else {
      setPivotPlaying(false);
      trainerAudio.startQuizAudio(targetHz, tier, quizBypass);
      setQuizPlaying(true);
    }
  };

  const toggleBypass = () => {
    const next = !quizBypass;
    setQuizBypass(next);
    trainerAudio.setQuizBypass(next);
  };

  const nextQuestion = () => {
    const nextPool = QUIZ_POOLS[tier];
    const nextHz = nextPool[Math.floor(Math.random() * nextPool.length)];
    setTargetHz(nextHz);
    setSelectedGuess(null);
    setQuizBypass(false);
    if (quizPlaying) trainerAudio.startQuizAudio(nextHz, tier, false);
  };

  const handleGuess = (hz: number) => {
    if (selectedGuess !== null) return;
    setSelectedGuess(hz);
    recordQuizAnswer(hz === targetHz);
  };

  const fmtHz = (hz: number) => (hz >= 1000 ? `${hz / 1000} kHz` : `${hz} Hz`);

  return (
    <div>
      <div className="pivot-grid" id="pivotGrid">
        {PIVOTS.map((p) => (
          <button
            key={p.hz}
            className={`pivot-card${p.hz === activePivot.hz ? ' active' : ''}`}
            data-freq={p.hz}
            onClick={() => selectPivot(p.hz)}
          >
            <div className="pivot-card__hz">{p.lbl}</div>
            <div className="pivot-card__adj">{p.adj}</div>
          </button>
        ))}
      </div>

      <div className="ear-split">
        <div className="ms-box">
          <div className="ms-box__hdr">
            <span className="ms-box__title" id="pivotDetailHz">
              PIVOT #{activeIdx + 1} · {activePivot.lbl.toUpperCase()} — {activePivot.adj.toUpperCase()}
            </span>
            <button
              className={`play-fab${pivotPlaying ? ' playing' : ''}`}
              id="pivotHearBtn"
              onClick={togglePivotAudio}
            >
              {pivotPlaying ? (
                <><Square size={13} fill="currentColor" /> STOP {fmtHz(activePivot.hz)}</>
              ) : (
                <><Volume2 size={14} /> HEAR {activePivot.lbl} ON NOISE</>
              )}
            </button>
          </div>
          <div className="ms-box__body">
            <p style={{ fontSize: '0.9rem', color: 'var(--ms-text)', lineHeight: 1.6, marginBottom: '12px' }}>
              {activePivot.feel}
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '12px' }}>
              <div className="cb-row cb-row--cut">
                <div className="cb-row__top">
                  <span className="cb-row__freq">CUT / TAKE OUT</span>
                </div>
                <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '0.82rem', color: 'var(--ms-sub)' }}>
                  {activePivot.cutUse.map((u, idx) => (
                    <li key={idx} style={{ listStyle: 'disc', marginBottom: '4px' }}>{u}</li>
                  ))}
                </ul>
              </div>
              <div className="cb-row cb-row--boost">
                <div className="cb-row__top">
                  <span className="cb-row__freq">BOOST CAREFULLY</span>
                </div>
                <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '0.82rem', color: 'var(--ms-sub)' }}>
                  {activePivot.boostUse.map((u, idx) => (
                    <li key={idx} style={{ listStyle: 'disc', marginBottom: '4px' }}>{u}</li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="info-box info-box--warning" style={{ padding: '10px 14px' }}>
              <div className="info-box__title" style={{ fontSize: '0.76rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <TriangleAlert size={14} /> LIVE SOUND ENGINEER TRAP
              </div>
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ms-sub)' }}>{activePivot.trap}</p>
            </div>
          </div>
        </div>

        <div className="ms-box">
          <div className="ms-box__hdr">
            <span className="ms-box__title" style={{ color: 'var(--ms-mint)' }}>Blind Ear-Training Quiz</span>
            <span className="ms-box__sub">
              Score: {quizScore} / {quizAttempts} · Streak: {quizStreak}
            </span>
          </div>
          <div className="ms-box__body">
            <p style={{ fontSize: '0.87rem', color: 'var(--ms-sub)', marginBottom: '12px' }}>
              Click <strong>Play Problem Boost</strong> to hear acoustic guitar with one boosted resonance (+9.5 dB).
              Identify the ringing frequency ({pool.length} choices at {tier.toUpperCase()} tier).
            </p>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
              <button
                className={`play-fab${quizPlaying ? ' playing' : ''}`}
                id="quizPlayBtn"
                onClick={toggleQuizPlay}
              >
                {quizPlaying ? <><Square size={13} fill="currentColor" /> STOP AUDIO</> : <><Headphones size={14} /> PLAY PROBLEM BOOST</>}
              </button>
              <button className="btn btn--outline btn--sm" onClick={toggleBypass}>
                {quizBypass ? 'Hear Boosted (+9.5dB)' : 'Toggle Flat Reference'}
              </button>
              <button className="btn btn--ghost btn--sm" id="quizStartBtn" onClick={nextQuestion}>
                Next Question →
              </button>
            </div>

            <div className="quiz-choices" id="quizChoices">
              {pool.map((hz) => {
                const isCorrect = selectedGuess !== null && hz === targetHz;
                const isWrong = selectedGuess === hz && hz !== targetHz;
                return (
                  <button
                    key={hz}
                    className={`quiz-opt${isCorrect ? ' correct' : ''}${isWrong ? ' wrong' : ''}`}
                    onClick={() => handleGuess(hz)}
                  >
                    {fmtHz(hz)}
                  </button>
                );
              })}
            </div>

            <div style={{ marginTop: '12px', fontFamily: 'var(--font-mono)', fontSize: '0.82rem' }}>
              {selectedGuess === null && (
                <span style={{ color: 'var(--ms-sub)' }}>Listen carefully—identify the boosted resonance frequency.</span>
              )}
              {selectedGuess === targetHz && (
                <span style={{ color: 'var(--ms-mint)', fontWeight: 700 }}>
                  ✓ Nailed it! That resonance was {fmtHz(targetHz)}.
                </span>
              )}
              {selectedGuess !== null && selectedGuess !== targetHz && (
                <span style={{ color: 'var(--ms-red)', fontWeight: 700 }}>
                  ✗ Actually {fmtHz(targetHz)}. Toggle Flat Reference to hear the exact contrast!
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

