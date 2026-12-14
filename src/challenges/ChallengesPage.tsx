import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Ear, Mic } from 'lucide-react';
import { StudioAudioNoticeBar } from '../components/StudioAudioNoticeBar';
import { LivePlaybookLab } from '../components/mixing/LivePlaybookLab';
import { PivotQuizLab } from '../components/mixing/PivotQuizLab';
import { trainerAudio } from '../audio/trainerEngine';
import { useT } from '../i18n';
import '../styles/mixing-station.css';

type ActiveDrill = 'ringout' | 'pivot';

export default function ChallengesPage() {
  const { t } = useT();
  const [drill, setDrill] = useState<ActiveDrill>('ringout');

  useEffect(() => {
    return () => {
      trainerAudio.stopAll();
    };
  }, []);

  const scenarios = [
    { key: 'muddyVocal', route: '/mixer' },
    { key: 'ringOutMic', route: '/challenges' },
    { key: 'fullHallMix', route: '/room' },
    { key: 'lowCostEcho', route: '/room' },
  ] as const;

  return (
    <main className="page-shell">
      <div className="container">
        <StudioAudioNoticeBar />

        <header className="workflow-header">
          <div>
            <h1>{t('challenges.title')}</h1>
            <p className="workflow-header__sub">{t('challenges.subtitle')}</p>
          </div>
        </header>

        <section id="drills" className="practice-bench">
          <div className="practice-bench__head">
            <h2>{t('challenges.activeDrillsTitle')}</h2>
            <div className="practice-bench__tabs">
              <button
                type="button"
                className={`station-tab${drill === 'ringout' ? ' active' : ''}`}
                onClick={() => {
                  trainerAudio.stopAll();
                  setDrill('ringout');
                }}
              >
                <Mic size={14} aria-hidden="true" />
                {t('challenges.launchRingoutBtn')}
              </button>
              <button
                type="button"
                className={`station-tab${drill === 'pivot' ? ' active' : ''}`}
                onClick={() => {
                  trainerAudio.stopAll();
                  setDrill('pivot');
                }}
              >
                <Ear size={14} aria-hidden="true" />
                {t('challenges.launchPivotBtn')}
              </button>
            </div>
          </div>

          <div className="practice-bench__body">
            {drill === 'ringout' ? <LivePlaybookLab /> : <PivotQuizLab />}
          </div>
        </section>

        <section className="challenge-roadmap">
          <div className="challenge-roadmap__head">
            <h2>{t('challenges.roadmapTitle')}</h2>

          </div>

          <div className="challenge-grid">
            {scenarios.map((item) => (
              <article key={item.key} className="card challenge-card">
                <span className="challenge-card__tag">
                  {t(`challenges.items.${item.key}.tag`)}
                </span>
                <h3>{t(`challenges.items.${item.key}.title`)}</h3>
                <p>{t(`challenges.items.${item.key}.desc`)}</p>
                <div className="challenge-card__foot">
                  <span>{t(`challenges.items.${item.key}.status`)}</span>
                  {item.key==='ringOutMic'?
                    <button type="button" className="btn btn--ghost btn--sm" onClick={()=>{
                      trainerAudio.stopAll();
                      setDrill('ringout');
                      document.getElementById('drills')?.scrollIntoView();
                    }}>Open drill <ArrowRight size={14}/></button>:
                    <Link to={item.route} className="challenge-card__link" aria-label={t(`challenges.items.${item.key}.title`)}>
                      {item.route==='/mixer'?'Open mixer':'Open planner'} <ArrowRight size={14}/>
                    </Link>}

                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}

