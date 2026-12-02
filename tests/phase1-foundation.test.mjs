import test from 'node:test';
import assert from 'node:assert/strict';
import { en } from '../src/i18n/en.ts';
import {
  APP_STORAGE_KEY,
  ORDERED_LESSON_IDS,
  readPersistedSession,
  writePersistedSession,
  clearPersistedSession,
} from '../src/store/useAppStore.ts';
import { soundDeskAudio } from '../src/audio-engine/audioEngine.ts';

test('i18n English dictionary covers workflow, role selector, and ordered lessons', () => {
  assert.equal(en.brand, 'SoundDesk');
  assert.equal(en.nav.learn, 'Learn');
  assert.equal(en.nav.mixer, 'Mixer');
  assert.equal(en.nav.room, 'Room');
  assert.equal(en.nav.challenges, 'Challenges');
  assert.equal(en.nav.measure, 'Measure a real room');

  assert.equal(en.home.title, 'Where are you?');
  assert.ok(en.home.roles.new.title.length > 0);
  assert.ok(en.home.roles.church.title.length > 0);
  assert.ok(en.home.roles.hall.title.length > 0);

  assert.deepEqual(
    [...ORDERED_LESSON_IDS],
    ['ear-training', 'eq', 'compression', 'gain-staging'],
  );

  ORDERED_LESSON_IDS.forEach((id, index) => {
    const lesson = en.learn.lessons[id];
    assert.equal(lesson.order, String(index + 1));
    assert.ok(Number(lesson.minutes) >= 5 && Number(lesson.minutes) <= 10);
    assert.ok(lesson.title.length > 0);
    assert.ok(lesson.takeaway.length > 0);
    assert.ok(lesson.checklist.length >= 2);
  });
});

test('localStorage persistence helpers handle round-trips, corruption, and storage blocks safely', () => {
  const memory = new Map();
  const mockStorage = {
    getItem: (k) => memory.get(k) ?? null,
    setItem: (k, v) => {
      memory.set(k, v);
    },
    removeItem: (k) => {
      memory.delete(k);
    },
  };

  assert.equal(readPersistedSession(undefined).role, null);

  const valid = {
    role: 'church',
    locale: 'en',
    completedLessons: ['ear-training', 'eq'],
    activeLessonId: 'compression',
    mixerPromptLessonId: 'eq',
    lastRoute: '/mixer',
    activeDeckSelection: {
      kind: 'free-track',
      id: 'worship-indie-groove',
      title: 'Sunday Worship Indie Groove',
    },
    loadedTrackMeta: {
      slotIndex: 0,
      title: 'Sunday Worship Indie Groove',
      sourceType: 'builtin',
      sourceKey: 'worship-indie-groove',
      duration: 16.5,
      loadedAt: 1700000000000,
    },
    audiencePct: 50,
  };

  assert.equal(writePersistedSession(valid, mockStorage), true);
  const restored = readPersistedSession(mockStorage);
  assert.equal(restored.role, 'church');
  assert.deepEqual(restored.completedLessons, ['ear-training', 'eq']);
  assert.equal(restored.activeLessonId, 'compression');
  assert.equal(restored.lastRoute, '/mixer');
  assert.equal(restored.loadedTrackMeta?.duration, 16.5);

  // Corrupt JSON and invalid enum fields sanitize cleanly
  memory.set(APP_STORAGE_KEY, '{bad-json');
  assert.equal(readPersistedSession(mockStorage).role, null);

  memory.set(
    APP_STORAGE_KEY,
    JSON.stringify({
      role: 'admin',
      locale: 'xx',
      completedLessons: ['eq', 'unknown-lesson'],
      activeLessonId: 'fake',
      lastRoute: 'https://evil.example',
      audiencePct: 500,
    }),
  );
  const sanitized = readPersistedSession(mockStorage);
  assert.equal(sanitized.role, null);
  assert.equal(sanitized.locale, 'en');
  assert.deepEqual(sanitized.completedLessons, ['eq']);
  assert.equal(sanitized.activeLessonId, 'ear-training');
  assert.equal(sanitized.lastRoute, '/');
  assert.equal(sanitized.audiencePct, 50);

  // Storage throwing errors never crashes callers
  const throwingStorage = {
    getItem: () => {
      throw new Error('SecurityError');
    },
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
    removeItem: () => {
      throw new Error('SecurityError');
    },
  };
  assert.equal(readPersistedSession(throwingStorage).role, null);
  assert.equal(writePersistedSession(valid, throwingStorage), false);
  assert.equal(clearPersistedSession(throwingStorage), false);
});

test('singleton audio engine stays uninitialized before user gesture', () => {
  assert.equal(soundDeskAudio.getStatus(), 'uninitialized');
  assert.equal(soundDeskAudio.peekContext(), null);
  soundDeskAudio.pauseAll();
  const stats = soundDeskAudio.getDebugStats();
  assert.equal(stats.status, 'uninitialized');
  assert.equal(stats.hasMasterLimiter, false);
});

