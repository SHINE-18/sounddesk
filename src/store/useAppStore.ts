import { create } from 'zustand';
import type { SupportedLocale } from '../i18n';

export type UserRole = 'new' | 'church' | 'hall' | null;

export const ORDERED_LESSON_IDS = [
  'ear-training',
  'eq',
  'compression',
  'gain-staging',
] as const;

export type LessonId = (typeof ORDERED_LESSON_IDS)[number];

export interface LoadedTrackMeta {
  slotIndex: number;
  title: string;
  sourceType: 'builtin' | 'upload' | 'synth';
  sourceKey: string;
  duration: number;
  loadedAt: number;
}

export interface PersistedAppSession {
  role: UserRole;
  locale: SupportedLocale;
  completedLessons: LessonId[];
  activeLessonId: LessonId;
  mixerPromptLessonId: LessonId | null;
  lastRoute: string;
  activeDeckSelection: {
    kind: 'preset' | 'free-track' | 'upload';
    id: string;
    title: string;
  } | null;
  loadedTrackMeta: LoadedTrackMeta | null;
  audiencePct: number;
}

export const APP_STORAGE_KEY = 'sounddesk.app.session.v1';

const DEFAULT_SESSION: PersistedAppSession = {
  role: null,
  locale: 'en',
  completedLessons: [],
  activeLessonId: 'ear-training',
  mixerPromptLessonId: null,
  lastRoute: '/',
  activeDeckSelection: null,
  loadedTrackMeta: null,
  audiencePct: 50,
};

function isValidRole(value: unknown): value is UserRole {
  return value === null || value === 'new' || value === 'church' || value === 'hall';
}

function isValidLocale(value: unknown): value is SupportedLocale {
  return value === 'en' || value === 'hi' || value === 'gu' || value === 'ml';
}

function isValidLessonId(value: unknown): value is LessonId {
  return (
    typeof value === 'string' &&
    (ORDERED_LESSON_IDS as readonly string[]).includes(value)
  );
}

/**
 * Safely reads persisted session data from localStorage inside try/catch.
 * Never throws on SSR, Node, private browsing blocks, or malformed JSON.
 */
export function readPersistedSession(
  storage: Pick<Storage, 'getItem'> | undefined = typeof window !== 'undefined'
    ? window.localStorage
    : undefined,
  key: string = APP_STORAGE_KEY,
): PersistedAppSession {
  if (!storage) return { ...DEFAULT_SESSION };
  try {
    const raw = storage.getItem(key);
    if (!raw) return { ...DEFAULT_SESSION };
    const parsed = JSON.parse(raw) as Partial<PersistedAppSession> | null;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_SESSION };

    const completed = Array.isArray(parsed.completedLessons)
      ? parsed.completedLessons.filter(isValidLessonId)
      : [];

    const activeDeck =
      parsed.activeDeckSelection &&
      typeof parsed.activeDeckSelection === 'object' &&
      typeof parsed.activeDeckSelection.id === 'string' &&
      typeof parsed.activeDeckSelection.title === 'string' &&
      (parsed.activeDeckSelection.kind === 'preset' ||
        parsed.activeDeckSelection.kind === 'free-track' ||
        parsed.activeDeckSelection.kind === 'upload')
        ? {
            kind: parsed.activeDeckSelection.kind,
            id: parsed.activeDeckSelection.id,
            title: parsed.activeDeckSelection.title,
          }
        : null;

    const loadedTrack =
      parsed.loadedTrackMeta &&
      typeof parsed.loadedTrackMeta === 'object' &&
      typeof parsed.loadedTrackMeta.title === 'string' &&
      typeof parsed.loadedTrackMeta.sourceKey === 'string'
        ? {
            slotIndex:
              typeof parsed.loadedTrackMeta.slotIndex === 'number'
                ? parsed.loadedTrackMeta.slotIndex
                : 0,
            title: parsed.loadedTrackMeta.title,
            sourceType:
              parsed.loadedTrackMeta.sourceType === 'upload' ||
              parsed.loadedTrackMeta.sourceType === 'synth'
                ? parsed.loadedTrackMeta.sourceType
                : ('builtin' as const),
            sourceKey: parsed.loadedTrackMeta.sourceKey,
            duration:
              typeof parsed.loadedTrackMeta.duration === 'number'
                ? parsed.loadedTrackMeta.duration
                : 0,
            loadedAt:
              typeof parsed.loadedTrackMeta.loadedAt === 'number'
                ? parsed.loadedTrackMeta.loadedAt
                : Date.now(),
          }
        : null;

    return {
      role: isValidRole(parsed.role) ? parsed.role : null,
      locale: isValidLocale(parsed.locale) ? parsed.locale : 'en',
      completedLessons: Array.from(new Set(completed)),
      activeLessonId: isValidLessonId(parsed.activeLessonId)
        ? parsed.activeLessonId
        : 'ear-training',
      mixerPromptLessonId: isValidLessonId(parsed.mixerPromptLessonId)
        ? parsed.mixerPromptLessonId
        : null,
      lastRoute:
        typeof parsed.lastRoute === 'string' && parsed.lastRoute.startsWith('/')
          ? parsed.lastRoute
          : '/',
      activeDeckSelection: activeDeck,
      loadedTrackMeta: loadedTrack,
      audiencePct:
        typeof parsed.audiencePct === 'number' &&
        Number.isFinite(parsed.audiencePct) &&
        parsed.audiencePct >= 0 &&
        parsed.audiencePct <= 100
          ? parsed.audiencePct
          : 50,
    };
  } catch {
    return { ...DEFAULT_SESSION };
  }
}

/**
 * Safely writes session state to localStorage inside try/catch.
 * Returns true on success and false when blocked or unavailable.
 */
export function writePersistedSession(
  data: PersistedAppSession,
  storage: Pick<Storage, 'setItem'> | undefined = typeof window !== 'undefined'
    ? window.localStorage
    : undefined,
  key: string = APP_STORAGE_KEY,
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function clearPersistedSession(
  storage: Pick<Storage, 'removeItem'> | undefined = typeof window !== 'undefined'
    ? window.localStorage
    : undefined,
  key: string = APP_STORAGE_KEY,
): boolean {
  if (!storage) return false;
  try {
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export interface AppStoreState extends PersistedAppSession {
  setRole: (role: UserRole) => void;
  setLocale: (locale: SupportedLocale) => void;
  setActiveLessonId: (lessonId: LessonId) => void;
  toggleLessonComplete: (lessonId: LessonId, forceComplete?: boolean) => void;
  launchLessonOnMixer: (
    lessonId: LessonId,
    recommendedTrackId?: string,
    recommendedTrackTitle?: string,
  ) => void;
  clearMixerPrompt: () => void;
  setLastRoute: (route: string) => void;
  setLoadedTrackMeta: (meta: LoadedTrackMeta | null) => void;
  setActiveDeckSelection: (
    sel: PersistedAppSession['activeDeckSelection'],
  ) => void;
  setAudiencePct: (pct: number) => void;
  resetSession: () => void;
}

function snapshotSession(state: AppStoreState): PersistedAppSession {
  return {
    role: state.role,
    locale: state.locale,
    completedLessons: state.completedLessons,
    activeLessonId: state.activeLessonId,
    mixerPromptLessonId: state.mixerPromptLessonId,
    lastRoute: state.lastRoute,
    activeDeckSelection: state.activeDeckSelection,
    loadedTrackMeta: state.loadedTrackMeta,
    audiencePct: state.audiencePct,
  };
}

const initialSession = readPersistedSession();

export const useAppStore = create<AppStoreState>((set, get) => {
  const persistCurrent = () => {
    writePersistedSession(snapshotSession(get()));
  };

  return {
    ...initialSession,

    setRole: (role) => {
      set({ role });
      persistCurrent();
    },

    setLocale: (locale) => {
      set({ locale });
      persistCurrent();
    },

    setActiveLessonId: (activeLessonId) => {
      set({ activeLessonId });
      persistCurrent();
    },

    toggleLessonComplete: (lessonId, forceComplete) => {
      const prev = get().completedLessons;
      const has = prev.includes(lessonId);
      const next =
        forceComplete === true
          ? has
            ? prev
            : [...prev, lessonId]
          : forceComplete === false
            ? prev.filter((id) => id !== lessonId)
            : has
              ? prev.filter((id) => id !== lessonId)
              : [...prev, lessonId];
      set({ completedLessons: next });
      persistCurrent();
    },

    launchLessonOnMixer: (lessonId, recommendedTrackId, recommendedTrackTitle) => {
      const prev = get();
      const nextCompleted = prev.completedLessons.includes(lessonId)
        ? prev.completedLessons
        : prev.completedLessons;
      set({
        activeLessonId: lessonId,
        mixerPromptLessonId: lessonId,
        completedLessons: nextCompleted,
        activeDeckSelection:
          recommendedTrackId && recommendedTrackTitle
            ? {
                kind: 'free-track',
                id: recommendedTrackId,
                title: recommendedTrackTitle,
              }
            : prev.activeDeckSelection,
      });
      persistCurrent();
    },

    clearMixerPrompt: () => {
      set({ mixerPromptLessonId: null });
      persistCurrent();
    },

    setLastRoute: (lastRoute) => {
      if (get().lastRoute === lastRoute) return;
      set({ lastRoute });
      persistCurrent();
    },

    setLoadedTrackMeta: (loadedTrackMeta) => {
      set({ loadedTrackMeta });
      persistCurrent();
    },

    setActiveDeckSelection: (activeDeckSelection) => {
      set({ activeDeckSelection });
      persistCurrent();
    },

    setAudiencePct: (pct) => {
      const clamped = Math.max(0, Math.min(100, Math.round(pct)));
      set({ audiencePct: clamped });
      persistCurrent();
    },

    resetSession: () => {
      clearPersistedSession();
      set({ ...DEFAULT_SESSION });
    },
  };
});

