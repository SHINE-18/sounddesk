import { ChannelEq } from './ChannelEq';
import { useEffect, useMemo, useState } from 'react';
import { Disc, Drum, Guitar, Headphones, Mic, Piano, Play, Radio, Square, Zap } from 'lucide-react';
import { INSTRUMENTS, type EqSnapshot, type InstrumentSpec } from '../../data/instruments';
import { trainerAudio } from '../../audio/trainerEngine';
import { useStationStore, type MixMode } from '../../store/useStationStore';

const MODE_LABELS: Record<MixMode, string> = {
  worst: 'WORST AMATEUR MIX',
  raw: 'RAW STAGEBOX',
  pro: 'PRO LIVE MIX',
  custom: 'PRACTICE OVERRIDE'
};

const TIER_HEADINGS = {
  beginner: 'BEGINNER ACTION STEPS',
  intermediate: 'INTERMEDIATE CONSOLE GUIDE',
  pro: 'PRO FOH SYSTEMS INSIGHT'
};

function InstIcon({ id }: { id: InstrumentSpec['id'] }) {
  const props = { size: 18, strokeWidth: 1.75 };
  if (id === 'vocal') return <Mic {...props} />;
  if (id === 'acoustic' || id === 'bass') return <Guitar {...props} />;
  if (id === 'kick') return <Disc {...props} />;
  if (id === 'snare') return <Drum {...props} />;
  if (id === 'eguitar') return <Zap {...props} />;
  if (id === 'keys') return <Piano {...props} />;
  return <Radio {...props} />;
}

export function InstrumentLab() {
  const { tier, activeInstId, instMode, setActiveInstId, setInstMode } = useStationStore();
  const inst = useMemo(() => INSTRUMENTS.find((x) => x.id === activeInstId) || INSTRUMENTS[0], [activeInstId]);

  const [playing, setPlaying] = useState(false);
  const [practice, setPractice] = useState<Record<string, EqSnapshot>>({});
  const [bypass, setBypass] = useState(false);

  const activeParams: EqSnapshot = useMemo(() => {
    if (instMode === 'worst') return inst.worst;
    if (instMode === 'raw') {
      return {
        hpf: 20,
        mudF: inst.pro.mudF,
        mudG: 0,
        mudQ: 1.5,
        harshF: inst.pro.harshF,
        harshG: 0,
        harshQ: 1.5,
        airF: inst.pro.airF,
        airG: 0
      };
    }
    if (instMode === 'pro') return inst.pro;
    return practice[inst.id] ?? inst.pro;
  }, [inst, instMode, practice]);

  useEffect(() => {
    if (playing) trainerAudio.startInstrument(inst.id, activeParams, instMode);
    return () => trainerAudio.stopInstrument();
  }, [inst.id, playing]);
  useEffect(() => {
    if (playing) trainerAudio.updateInstrumentParams(activeParams, instMode, bypass);
  }, [activeParams, instMode, playing, bypass]);

  function edit(patch: Partial<EqSnapshot>) {
    setPractice(previous => ({ ...previous, [inst.id]: { ...activeParams, ...patch } }));
    setInstMode('custom');
  }

  function selectInstrument(id: string) {
    setActiveInstId(id);
    if (instMode === 'custom') setInstMode('pro');
  }

  return (
    <div>
      {/* 8-Channel Console Scribble Strip Bank */}
      <div className="inst-rail">
        {INSTRUMENTS.map((item, idx) => (
          <button
            key={item.id}
            className={`inst-pill${item.id === inst.id ? ' active' : ''}`}
            data-inst={item.id}
            onClick={() => selectInstrument(item.id)}
          >
            <span className="inst-pill__ch">CH 0{idx + 1}</span>
            <span className="inst-pill__icon">
              <InstIcon id={item.id} />
            </span>
            <span className="inst-pill__name">{item.name}</span>
            <span className="inst-pill__hpf">{item.shortHpf}</span>
          </button>
        ))}
      </div>

      <div className="lab-grid">
        <div className="ms-box">
          <div className="ms-box__hdr">
            <div>
              <span className="ms-box__title" id="instLabTitle">
                {inst.name.toUpperCase()} · CHANNEL STRIP LAB
              </span>
              <div className="ms-box__sub">{inst.sub}</div>
            </div>
            <span className={`badge ${instMode === 'worst' ? 'badge--warning' : instMode === 'custom' ? 'badge--primary' : 'badge--accent'}`}>
              {MODE_LABELS[instMode]}
            </span>
          </div>

          <div className="audition-bar">
            <div className="audition-transport">
              <button
                className={`play-fab${playing ? ' playing' : ''}`}
                id="instPlayBtn"
                onClick={() => setPlaying(v => !v)}
              >
                {playing ? <><Square size={13} fill="currentColor" /> STOP AUDITION</> : <><Play size={13} fill="currentColor" /> AUDITION SOUND</>}
              </button>
              <span className="ms-box__sub" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Headphones size={13} /> {playing ? 'Auditioning' : 'Ready'}
              </span>
            </div>

            <div className="mode-switch" role="group" aria-label="Audition mix state">
              {(
                [
                  ['worst', 'Worst Mix'],
                  ['raw', 'Raw Stage'],
                  ['pro', 'Pro Mix'],
                  ['custom', 'Practice']
                ] as [MixMode, string][]
              ).map(([m, label]) => (
                <button
                  key={m}
                  className={`mode-btn${instMode === m ? ' active' : ''}`}
                  data-mode={m}
                  onClick={() => setInstMode(m)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <ChannelEq params={activeParams} lowShelf={inst.pro.airF < 500} playing={playing}
            bypass={bypass} setBypass={setBypass} onEdit={edit}/>

        </div>

        <div className="coach-panel">
          <section className="coach-section">
            <div className="coach-section__title" style={{ gap: '10px', flexWrap: 'wrap' }}>
              <span>EQ Targets</span>
              <span className="ms-box__sub" style={{ whiteSpace: 'nowrap' }}>{inst.compSpec}</span>
            </div>
            <div className="cut-boost-list" id="instCutBoostList">
              {inst.cuts.map((c, idx) => (
                <div key={idx} className={`cb-row cb-row--${c.type}`}>
                  <div className="cb-row__top">
                    <span className="cb-row__freq">{c.hz}</span>
                    <span className="cb-row__action">{c.badge}</span>
                  </div>
                  <div className="cb-row__desc">{c.desc}</div>
                </div>
              ))}
            </div>
          </section>

          <section className="coach-section">
            <div className="coach-section__title" style={{ color: 'var(--ms-red)' }}>
              Why the Worst Mix Fails
            </div>
            <p style={{ fontSize: '0.86rem', color: 'var(--ms-sub)', lineHeight: 1.55, margin: 0 }}>{inst.worstWhy}</p>
          </section>

          <section className="coach-section">
            <div className="coach-section__title" style={{ color: 'var(--ms-mint)' }}>
              {TIER_HEADINGS[tier]}
            </div>
            <p className="tier-advice-box" style={{ margin: 0 }}>{inst.advice[tier]}</p>
          </section>
        </div>
      </div>
    </div>
  );
}
