import { useSearchParams } from 'react-router-dom';
import { lazy, Suspense, useEffect } from 'react';
import { trainerAudio } from '../audio/trainerEngine';
import { AcousticsPlanner } from '../components/mixing/AcousticsPlanner';
import { InstrumentLab } from '../components/mixing/InstrumentLab';
import { LivePlaybookLab } from '../components/mixing/LivePlaybookLab';
import { PivotQuizLab } from '../components/mixing/PivotQuizLab';
import { ReferenceBenchLab } from '../components/mixing/ReferenceBenchLab';
import { useStationStore, type SkillTier, type StationModuleId } from '../store/useStationStore';
import '../styles/mixing-station.css';

const TrackMixerLab = lazy(() => import('../components/mixing/TrackMixerLab'));

const TIER_CAPTIONS: Record<SkillTier, string> = {
  beginner: 'Plain-English ear cues, HPF switches, and safe subtractive cuts for Sunday volunteer operators.',
  intermediate: 'Gain-staging dBFS headroom targets, compressor timing, Pre-Fader Aux routing & complementary carving.',
  pro: 'FOH time-alignment, axial room-mode notches, dynamic EQ pocketing & ITU broadcast divergence.'
};

const MODULES: { id: StationModuleId; num: string; label: string }[] = [
  { id: 'track-mixer', num: '01', label: 'Track Mixer' },
  { id: 'instruments', num: '02', label: 'Instrument Lab' },
  { id: 'pivots', num: '03', label: '9 EQ Pivots & Quiz' },
  { id: 'reference', num: '04', label: 'Reference Mix Bench' },
  { id: 'acoustics', num: '05', label: 'Room Acoustics 2D/3D CAD' },
  { id: 'playbook', num: '06', label: 'Live Playbook & Ring-Out' }
];

export function MixingStationPage() {
  const { tier, setTier } = useStationStore();
  const [search, setSearch] = useSearchParams();
  const activeModule = MODULES.find(module => module.id === search.get('tab'))?.id ?? 'track-mixer';

  useEffect(() => {
    document.title = 'SoundDesk — Mixing Learning Studio & 3D Acoustics CAD';
    return () => trainerAudio.stopAll();
  }, []);

  const switchModule = (mod: StationModuleId) => {
    trainerAudio.stopAll();
    setSearch(prev => { const next = new URLSearchParams(prev); next.set('tab',mod); return next; });
  };

  return (
    <div>
      <header className="ms-toolbar">
        <div className="container">
          <div className="ms-toolbar__row">
            <div>
              <h1>Mixing Learning Studio</h1>
              <p className="ms-toolbar__lead">
                Mix a practice track, train your ears and plan loudspeaker coverage.
              </p>
            </div>

            <div className="ms-tier-box">
              <div className="ms-tier-box__lbl">
                <span>Operator Tier</span>
              </div>
              <div className="ms-tier-pills">
                {(
                  [
                    ['beginner', 'Beginner'],
                    ['intermediate', 'Intermediate'],
                    ['pro', 'Pro FOH']
                  ] as [SkillTier, string][]
                ).map(([t, lbl]) => (
                  <button
                    key={t}
                    className={`ms-tier-btn${tier === t ? ' active' : ''}`}
                    data-tier={t}
                    onClick={() => setTier(t)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div className="ms-tier-caption">{TIER_CAPTIONS[tier]}</div>
            </div>
          </div>
        </div>
      </header>

      <div className="ms-nav-strip">
        <div className="container">
          <div className="ms-nav-tabs" role="group" aria-label="Studio modules">
            {MODULES.map((m) => (
              <button
                key={m.id}
                className={`ms-nav-tab${activeModule === m.id ? ' active' : ''}`}
                aria-pressed={activeModule === m.id}
                data-mod={m.id}
                onClick={() => switchModule(m.id)}
              >
                <span className="ms-nav-tab__num">{m.num}</span> {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <main className="container ms-main">
        {activeModule === 'track-mixer' && <Suspense fallback={<p>Loading track mixer…</p>}><TrackMixerLab/></Suspense>}
        {activeModule === 'instruments' && <InstrumentLab />}
        {activeModule === 'pivots' && <PivotQuizLab />}
        {activeModule === 'reference' && <ReferenceBenchLab />}
        {activeModule === 'acoustics' && <AcousticsPlanner />}
        {activeModule === 'playbook' && <LivePlaybookLab />}
      </main>
    </div>
  );
}
