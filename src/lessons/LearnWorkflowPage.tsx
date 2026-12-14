import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Clock,
  Headphones,
  Sliders,
} from 'lucide-react';
import { StudioAudioNoticeBar } from '../components/StudioAudioNoticeBar';
import { exercises } from '../navigation';
import { FREE_TRACKS } from '../audio/freeTracks';
import { trainerAudio } from '../audio/trainerEngine';
import { InstrumentLab } from '../components/mixing/InstrumentLab';
import { PivotQuizLab } from '../components/mixing/PivotQuizLab';
import { ReferenceBenchLab } from '../components/mixing/ReferenceBenchLab';
import { useT, type TranslationKey } from '../i18n';
import { ORDERED_LESSON_IDS, useAppStore, type LessonId } from '../store/useAppStore';
import '../styles/mixing-station.css';

type PracticeTab = 'none' | 'instruments' | 'pivots' | 'reference';

const LESSON_RECOMMENDED_TRACK: Record<LessonId, string> = {
  'ear-training': 'worship-raw-band',
  eq: 'sermon-room-boom',
  compression: 'sunday-acoustic-set',
  'gain-staging': 'overdrive-edge',
};

export default function LearnWorkflowPage() {
  const navigate = useNavigate();
  const { t, tList } = useT();
  const activeLessonId = useAppStore((s) => s.activeLessonId);
  const completedLessons = useAppStore((s) => s.completedLessons);
  const setActiveLessonId = useAppStore((s) => s.setActiveLessonId);
  const toggleLessonComplete = useAppStore((s) => s.toggleLessonComplete);
  const launchLessonOnMixer = useAppStore((s) => s.launchLessonOnMixer);

  const [practiceTab, setPracticeTab] = useState<PracticeTab>('instruments');

  useEffect(() => {
    return () => {
      trainerAudio.stopAll();
    };
  }, []);

  const currentIdx = Math.max(0, ORDERED_LESSON_IDS.indexOf(activeLessonId));
  const nextLessonId = ORDERED_LESSON_IDS[currentIdx + 1] ?? null;

  const exercise = exercises[activeLessonId];
  const isCompleted = completedLessons.includes(activeLessonId);
  const recTrackId = LESSON_RECOMMENDED_TRACK[activeLessonId];
  const recTrack = FREE_TRACKS.find((tr) => tr.id === recTrackId);

  const handleTryOnMixer = (lessonId: LessonId) => {
    trainerAudio.stopAll();
    const id = LESSON_RECOMMENDED_TRACK[lessonId];
    const track = FREE_TRACKS.find((tr) => tr.id === id);
    launchLessonOnMixer(lessonId, id, track?.title);
    navigate('/mixer');
  };

  return (
    <main className="page-shell">
      <div className="container">
        <StudioAudioNoticeBar />

        <header className="workflow-header">
          <div>
            <h1>{t('learn.title')}</h1>
            <p className="workflow-header__sub">{t('learn.subtitle')}</p>
          </div>
          <div className="progress-pill">
            <span>
              {t('learn.progressSummary', {
                done: completedLessons.length,
                total: ORDERED_LESSON_IDS.length,
              })}
            </span>
            <div className="progress-pill__bar">
              <div
                className="progress-pill__fill"
                style={{
                  width: `${(completedLessons.length / ORDERED_LESSON_IDS.length) * 100}%`,
                }}
              />
            </div>
          </div>
        </header>

        <select className="lesson-picker" aria-label="Choose lesson" value={activeLessonId}
          onChange={event=>setActiveLessonId(event.target.value as LessonId)}>
          {ORDERED_LESSON_IDS.map((id,i)=><option key={id} value={id}>{i+1}. {t(`learn.lessons.${id}.title` as TranslationKey)}{completedLessons.includes(id)?' ✓':''}</option>)}
        </select>
        <div className="learn-layout">
          <aside className="learn-rail" aria-label={t('nav.learn')}>
            {ORDERED_LESSON_IDS.map((lessonId) => {
              const done = completedLessons.includes(lessonId);
              const active = lessonId === activeLessonId;
              return (
                <button
                  key={lessonId}
                  type="button"
                  className={`lesson-step-btn${active ? ' active' : ''}${done ? ' done' : ''}`}
                  onClick={() => setActiveLessonId(lessonId)}
                >
                  <div className="lesson-step-btn__top">
                    <span className="lesson-step-btn__num">
                      {t('learn.stepLabel', {
                        order: t(`learn.lessons.${lessonId}.order` as TranslationKey),
                      })}
                    </span>
                    <span className="lesson-step-btn__time">
                      <Clock size={12} aria-hidden="true" />
                      {t('learn.durationLabel', {
                        minutes: t(`learn.lessons.${lessonId}.minutes` as TranslationKey),
                      })}
                    </span>
                  </div>
                  <div className="lesson-step-btn__title">
                    {done ? (
                      <CheckCircle2 size={16} className="icon-done" aria-hidden="true" />
                    ) : (
                      <Circle size={16} className="icon-idle" aria-hidden="true" />
                    )}
                    <span>{t(`learn.lessons.${lessonId}.title` as TranslationKey)}</span>
                  </div>
                </button>
              );
            })}

            <div className="learn-resources-card">
              <div className="learn-resources-card__title">{t('learn.resourcesTitle')}</div>
              <div className="learn-resources-card__links">
                <Link to="/signal-flow">{t('learn.signalFlowLink')}</Link>
                <Link to="/equipment">{t('learn.equipmentLink')}</Link>
              </div>
            </div>
          </aside>

          <section className="lesson-detail-card" id="current-lesson" tabIndex={-1}>
            <div className="lesson-detail-card__head">
              <div className="lesson-detail-card__badges">
                <span className="lesson-badge lesson-badge--amber">
                  {t('learn.stepLabel', {
                    order: t(`learn.lessons.${activeLessonId}.order` as TranslationKey),
                  })}
                </span>
                <span className="lesson-badge">
                  {t('learn.durationLabel', {
                    minutes: t(`learn.lessons.${activeLessonId}.minutes` as TranslationKey),
                  })}
                </span>
                <span className="lesson-badge lesson-badge--mono">
                  {t(`learn.lessons.${activeLessonId}.focusBand` as TranslationKey)}
                </span>
                {isCompleted && (
                  <span className="lesson-badge lesson-badge--green">
                    {t('learn.completedBadge')}
                  </span>
                )}
              </div>

              <h2>{t(`learn.lessons.${activeLessonId}.title` as TranslationKey)}</h2>
              <p className="lesson-detail-card__summary">
                {t(`learn.lessons.${activeLessonId}.summary` as TranslationKey)}
              </p>
            </div>

            <div className="lesson-takeaway">
              <Headphones size={16} aria-hidden="true" />
              <p>{t(`learn.lessons.${activeLessonId}.takeaway` as TranslationKey)}</p>
            </div>

            <div className="lesson-checklist">
              <h3>{t('learn.checklistHeading')}</h3>
              <ul>
                {tList(`learn.lessons.${activeLessonId}.checklist` as TranslationKey).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="lesson-actions">
              <Link to={`/analog?practice=${exercise.mode}&from=lessons`} className="btn btn--primary">{exercise.label} <ArrowRight size={15}/></Link>
              <button
                type="button"
                className="btn btn--outline"
                onClick={() => handleTryOnMixer(activeLessonId)}
              >
                <Sliders size={15} aria-hidden="true" />
                Multitrack practice
                <ArrowRight size={15} aria-hidden="true" />
              </button>

              <button
                type="button"
                className={`btn ${isCompleted ? 'btn--outline' : 'btn--ghost'}`}
                onClick={() => toggleLessonComplete(activeLessonId)}
              >
                <CheckCircle2 size={15} aria-hidden="true" />
                {isCompleted ? t('learn.completedBadge') : t('learn.markComplete')}
              </button>

              {nextLessonId && (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => {
                    setActiveLessonId(nextLessonId);
                    const lesson=document.getElementById('current-lesson');
                    lesson?.focus({preventScroll:true});
                    lesson?.scrollIntoView({block:'start'});
                  }}
                >
                  {t('learn.nextLessonHint', {
                    title: t(`learn.lessons.${nextLessonId}.title` as TranslationKey),
                  })}
                </button>
              )}
            </div>

            {recTrack && (
              <details className="lesson-track-hint"><summary>Suggested track</summary>
                <strong>{recTrack.title}</strong> ({recTrack.focusTag}) — {recTrack.mixTip}
              </details>
            )}
          </section>
        </div>

        <details className="practice-bench" onToggle={event=>{if(!event.currentTarget.open)trainerAudio.stopAll();}}>
          <summary>{t('learn.practiceHeading')}</summary>
          <div className="practice-bench__head">
            <div>
              <p>{t('learn.practiceDesc')}</p>
            </div>
            <div className="practice-bench__tabs">
              <button
                type="button"
                className={`station-tab${practiceTab === 'instruments' ? ' active' : ''}`}
                onClick={() => {
                  trainerAudio.stopAll();
                  setPracticeTab('instruments');
                }}
              >
                {t('learn.openInstrumentBench')}
              </button>
              <button
                type="button"
                className={`station-tab${practiceTab === 'pivots' ? ' active' : ''}`}
                onClick={() => {
                  trainerAudio.stopAll();
                  setPracticeTab('pivots');
                }}
              >
                {t('learn.openPivotTrainer')}
              </button>
              <button
                type="button"
                className={`station-tab${practiceTab === 'reference' ? ' active' : ''}`}
                onClick={() => {
                  trainerAudio.stopAll();
                  setPracticeTab('reference');
                }}
              >
                {t('learn.openReferenceBench')}
              </button>
            </div>
          </div>

          <div className="practice-bench__body">
            {practiceTab === 'instruments' && <InstrumentLab />}
            {practiceTab === 'pivots' && <PivotQuizLab />}
            {practiceTab === 'reference' && <ReferenceBenchLab />}
          </div>
        </details>
      </div>
    </main>
  );
}
