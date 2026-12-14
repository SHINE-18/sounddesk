import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BookOpen,
  Building2,
  Globe,
  RotateCcw,
  Sliders,
} from 'lucide-react';
import { StudioAudioNoticeBar } from '../components/StudioAudioNoticeBar';
import { SUPPORTED_LOCALES, useT, type TranslationKey } from '../i18n';
import { ORDERED_LESSON_IDS, useAppStore, type UserRole } from '../store/useAppStore';

export default function HomeRolePage() {
  const navigate = useNavigate();
  const { locale, setLocale, t } = useT();
  const role = useAppStore((s) => s.role);
  const completedLessons = useAppStore((s) => s.completedLessons);
  const lastRoute = useAppStore((s) => s.lastRoute);
  const setRole = useAppStore((s) => s.setRole);
  const setActiveLessonId = useAppStore((s) => s.setActiveLessonId);
  const resetSession = useAppStore((s) => s.resetSession);

  const chooseRole = (nextRole: Exclude<UserRole, null>, target: string) => {
    setRole(nextRole);
    if (nextRole === 'new') {
      setActiveLessonId('ear-training');
    }
    navigate(target);
  };

  const hasSavedProgress =
    completedLessons.length > 0 || (lastRoute && lastRoute !== '/' && role !== null);

  return (
    <main className="page-shell home-workflow">
      <div className="container">
        <StudioAudioNoticeBar />

        <section className="home-hero">
          <div className="home-hero__top">
            <div>
              <h1 className="home-hero__title">{t('home.title')}</h1>
              <p className="home-hero__sub">{t('home.subtitle')}</p>
            </div>
            <Link to="/analog" className="btn btn--primary">Try the analog mixer <ArrowRight size={16}/></Link>
            <div className="locale-picker">
              <Globe size={14} aria-hidden="true" />
              <label htmlFor="sounddesk-locale" className="sr-only">
                {t('common.languageLabel')}
              </label>
              <select
                id="sounddesk-locale"
                className="locale-select"
                value={locale}
                onChange={(e) => {
                  const opt = SUPPORTED_LOCALES.find((l) => l.code === e.target.value);
                  if (opt?.available) setLocale(opt.code);
                }}
              >
                {SUPPORTED_LOCALES.map((opt) => (
                  <option key={opt.code} value={opt.code} disabled={!opt.available}>
                    {t(`common.localeNames.${opt.code}` as TranslationKey)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="role-grid">
            <button
              type="button"
              className={`role-card${role === 'new' ? ' role-card--active' : ''}`}
              onClick={() => chooseRole('new', '/learn')}
            >
              <div className="role-card__meta">
                <BookOpen size={18} aria-hidden="true" />
                <span>{t('home.roles.new.badge')}</span>
              </div>
              <h2 className="role-card__title">{t('home.roles.new.title')}</h2>
              <p className="role-card__desc">{t('home.roles.new.desc')}</p>
              <span className="role-card__cta">
                {t('home.roles.new.cta')} <ArrowRight size={15} aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              className={`role-card${role === 'church' ? ' role-card--active' : ''}`}
              onClick={() => chooseRole('church', '/mixer')}
            >
              <div className="role-card__meta">
                <Sliders size={18} aria-hidden="true" />
                <span>{t('home.roles.church.badge')}</span>
              </div>
              <h2 className="role-card__title">{t('home.roles.church.title')}</h2>
              <p className="role-card__desc">{t('home.roles.church.desc')}</p>
              <span className="role-card__cta">
                {t('home.roles.church.cta')} <ArrowRight size={15} aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              className={`role-card${role === 'hall' ? ' role-card--active' : ''}`}
              onClick={() => chooseRole('hall', '/room')}
            >
              <div className="role-card__meta">
                <Building2 size={18} aria-hidden="true" />
                <span>{t('home.roles.hall.badge')}</span>
              </div>
              <h2 className="role-card__title">{t('home.roles.hall.title')}</h2>
              <p className="role-card__desc">{t('home.roles.hall.desc')}</p>
              <span className="role-card__cta">
                {t('home.roles.hall.cta')} <ArrowRight size={15} aria-hidden="true" />
              </span>
            </button>
          </div>

          {hasSavedProgress && (
            <div className="resume-strip">
              <div>
                <strong className="resume-strip__title">{t('home.resumeCardTitle')}</strong>
                <div className="resume-strip__meta">
                  {t('home.resumeCardMeta', {
                    route: lastRoute && lastRoute !== '/' ? lastRoute : '/learn',
                    completed: completedLessons.length,
                    total: ORDERED_LESSON_IDS.length,
                  })}
                </div>
              </div>
              <div className="resume-strip__actions">
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={resetSession}
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  {t('common.resetSession')}
                </button>
                <Link
                  to={lastRoute && lastRoute !== '/' ? lastRoute : '/learn'}
                  className="btn btn--primary btn--sm"
                >
                  {t('home.resumeBtn')}
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </div>
          )}
        </section>

        <section className="workflow-strip" aria-labelledby="home-workflow-heading">
          <h2 id="home-workflow-heading" className="workflow-strip__label">{t('home.workflowHeading')}</h2>
          <div className="workflow-strip__items">
            <Link to="/learn" className="workflow-step">{t('home.workflowStages.learn')}</Link>
            <Link to="/mixer" className="workflow-step">{t('home.workflowStages.mixer')}</Link>
            <Link to="/room" className="workflow-step">{t('home.workflowStages.room')}</Link>
            <Link to="/challenges" className="workflow-step">{t('home.workflowStages.challenges')}</Link>
          </div>
        </section>

        <section className="measure-callout">
          <div className="measure-callout__copy">
            <div className="measure-callout__icon">
              <Activity size={18} aria-hidden="true" />
            </div>
            <div>
              <h2>{t('home.measureBoxTitle')}</h2>
              <p>{t('home.measureBoxDesc')}</p>
            </div>
          </div>
          <div className="measure-callout__actions">
            <Link to="/measure" className="btn btn--outline">
              {t('home.measureBoxCta')}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link to="/tuning-guide" className="btn btn--ghost">{t('nav.tuningGuide')}</Link>
          </div>
        </section>

        <div className="home-ref-links">
          <span>{t('home.referenceLinksLabel')}</span>
          <Link to="/signal-flow">{t('learn.signalFlowLink')}</Link>
          <Link to="/equipment">{t('learn.equipmentLink')}</Link>
        </div>
      </div>
    </main>
  );
}
