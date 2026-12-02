/**
 * English (en) translation dictionary for SoundDesk.
 * Structured in nested sections so Hindi (hi), Gujarati (gu), and
 * Malayalam (ml) dictionaries can drop in cleanly without refactoring UI code.
 */
export const en = {
  brand: 'SoundDesk',
  brandSub: 'Live & Church Audio Studio',
  nav: {
    learn: 'Learn',
    mixer: 'Mixer',
    room: 'Room',
    challenges: 'Challenges',
    measure: 'Measure a real room',
    homeAria: 'SoundDesk Home',
    menuToggle: 'Toggle navigation menu',
    guides: 'Guides',
  },
  common: {
    headphonesNotice: 'Use headphones for accurate EQ, compression, and hall listening.',
    audioLockedBanner: 'Browser audio stays paused until you press Play or Enable Studio Audio.',
    unlockAudio: 'Enable Studio Audio',
    audioReady: 'Audio engine ready · loaded tracks stay active across tabs',
    audioPausedHidden: 'Audio paused automatically when tab lost focus.',
    sessionSaved: 'Session saved',
    resetSession: 'Reset progress',
    languageLabel: 'Language',
    localeNames: {
      en: 'English',
      hi: 'हिन्दी (Hindi — coming soon)',
      gu: 'ગુજરાતી (Gujarati — coming soon)',
      ml: 'മലയാളം (Malayalam — coming soon)',
    },
    approximationNote: 'Learning simulation for training decisions, not a calibrated SPL meter.',
    switchRole: 'Change role',
    limiterActive: 'Safety limiter active (-1.5 dBFS)',
    loadedTrackBadge: 'Loaded on deck: {title}',
  },
  home: {
    title: 'Where are you?',
    subtitle:
      'Choose where you want to start today. Every step shares the same loaded tracks and room settings.',
    resumeCardTitle: 'Continue where you left off',
    resumeCardMeta: 'Last visited {route} · {completed} of {total} lessons completed',
    resumeBtn: 'Continue session',
    roles: {
      new: {
        badge: 'Step-by-step path',
        title: "I'm new",
        desc: 'Walk through four short 5–10 minute lessons in order: ear training, EQ, compression, and gain staging — then try each move on the mixer.',
        cta: 'Start Lesson 1',
      },
      church: {
        badge: 'Sunday console focus',
        title: 'I run sound at my church',
        desc: 'Jump straight to the mixing console with worship practice tracks, instrument references, and clear vocal processing.',
        cta: 'Open the Mixer',
      },
      hall: {
        badge: 'Room & speakers focus',
        title: 'I want to test my hall',
        desc: 'Model your hall size, concrete or tile walls, seating layout, and speaker aim — or launch live microphone room measurement.',
        cta: 'Open Room Simulator',
      },
    },
    workflowHeading: 'Four-stage learning flow',
    workflowStages: {
      learn: '1. Learn — short interactive fundamentals',
      mixer: '2. Mixer — hands-on multitrack practice',
      room: '3. Room — empty vs. full hall acoustics',
      challenges: '4. Challenges — Sunday troubleshooting drills',
    },
    measureBoxTitle: 'Working on site with a microphone?',
    measureBoxDesc:
      'Use live acoustic measurement tools for real-time RTA spectrum, dual-FFT delay alignment, sub cardioid checks, and SPL logging.',
    measureBoxCta: 'Measure a real room',
    referenceLinksLabel: 'Extra team references:',
  },
  learn: {
    title: 'Guided Audio Curriculum',
    subtitle:
      'Work through these four short modules in order. Each lesson connects directly to the Mixer so your ears lock in what the controls do.',
    progressSummary: '{done} of {total} lessons completed',
    durationLabel: '{minutes} min',
    stepLabel: 'Lesson {order}',
    tryOnMixer: 'Try this on the mixer',
    markComplete: 'Mark complete',
    completedBadge: 'Completed',
    activeLessonBadge: 'Current step',
    nextLessonHint: 'Next: {title}',
    checklistHeading: 'What to listen for',
    practiceHeading: 'Quick listening bench',
    practiceDesc:
      'Preview real worship instruments or test frequency recognition right here before opening the console.',
    openInstrumentBench: 'Instrument Worst vs. Pro',
    openPivotTrainer: '9-Band EQ Pivot Drill',
    openReferenceBench: 'Worship Stems Reference',
    resourcesTitle: 'Volunteer team references',
    signalFlowLink: 'Signal Flow Diagrams',
    equipmentLink: 'Church Equipment Guide',
    lessons: {
      'ear-training': {
        order: '1',
        minutes: '6',
        title: 'Ear Training',
        summary: 'Spot muddy low-mids, boxy vocals, and harsh upper-mids in seconds.',
        focusBand: '250 Hz – 4 kHz balance',
        takeaway:
          'When a hall sounds unclear, the problem is usually buildup around 250–400 Hz or harshness around 2.5–4 kHz — not a missing treble boost.',
        checklist: [
          'Compare raw vs. cleaned worship vocals and acoustic guitar in Worst vs. Pro.',
          'Use the 9-Band Pivot drill to tell a cut apart from a boost at 250 Hz, 1 kHz, and 4 kHz.',
          'Listen at conversational volume on headphones so ear fatigue never tricks you.',
        ],
        recommendedTrackId: 'worship-raw-band',
      },
      eq: {
        order: '2',
        minutes: '7',
        title: 'Parametric EQ',
        summary: 'Cut rumble with a High-Pass Filter and carve overlapping instruments cleanly.',
        focusBand: '80–120 Hz HPF · 300 Hz carve',
        takeaway:
          'Cut before you boost. Engaging a clean High-Pass Filter on vocals, keys, and guitars removes stage rumble without thinning the instrument.',
        checklist: [
          'Flip on HPF at 100 Hz on handheld/podium speech to remove handling thumps.',
          'Trim 250–350 Hz warmth buildup when voice and piano mask each other.',
          'Notice how cutting mud automatically reveals vocal articulation without harsh +6 dB highs.',
        ],
        recommendedTrackId: 'sermon-room-boom',
      },
      compression: {
        order: '3',
        minutes: '8',
        title: 'Compression',
        summary: 'Tame sudden worship peaks and keep whispered prayers clear over the PA.',
        focusBand: '3:1 to 4:1 ratio · 3–6 dB GR',
        takeaway:
          'A gentle 3–5 dB of gain reduction keeps vocals steady whether a singer leans in or steps back — over-compressing brings stage bleed and feedback up.',
        checklist: [
          'Set threshold so normal speaking barely touches 0–1 dB and loud peaks hit 4–6 dB GR.',
          'Keep attack medium (10–25 ms) so consonants stay punchy and readable.',
          'Listen for pumping when release is too slow on percussive worship tracks.',
        ],
        recommendedTrackId: 'sunday-acoustic-set',
      },
      'gain-staging': {
        order: '4',
        minutes: '6',
        title: 'Gain Staging',
        summary: 'Keep healthy preamp headroom from channel strip to main bus without clipping.',
        focusBand: '-18 dBFS nominal · -6 dBFS peak',
        takeaway:
          'Healthy gain staging keeps noise floor low and stops EQ/compressor inputs from distorting before they ever hit your hall speakers.',
        checklist: [
          'Aim channel peaks around -12 to -6 dBFS with trim/gain before pushing the fader.',
          'Unity fader (0 dB) gives you finest tactile resolution right where vocal adjustments live.',
          'Keep your safety brickwall limiter as protection, never as a crutch for hot mixing.',
        ],
        recommendedTrackId: 'overdrive-edge',
      },
    },
  },
  mixer: {
    workspaceTitle: 'Digital Mixing Workspace',
    lessonBanner: 'Practicing: {lessonTitle} — {takeaway}',
    clearLessonBanner: 'Dismiss lesson prompt',
    trackPersistenceInfo:
      'Shared AudioContext active — loaded audio stays ready when visiting Learn or Room.',
    phase2RoadHint:
      'Console controls currently run the practice track deck. Full 8–16 channel multi-track strips open in the upcoming mixer upgrade.',
    nextStepRoom: 'Hear it in your Hall (Room)',
    goBackLearn: 'Back to Learn',
  },
  room: {
    workspaceTitle: 'Hall Acoustics & Speaker Planner',
    workspaceSubtitle:
      'Model dimensions, Indian hall concrete/tile surfaces, beams, and loudspeaker placement. Connected RT60 + crowd convolver arrives in Phase 3.',
    sharedStateHint: 'Room layout & presets save automatically to your browser session.',
    goToMeasure: 'Need live measurement? Open Measure a real room',
    goToMixer: 'Back to Mixer',
  },
  challenges: {
    title: 'Church Sound Challenges',
    subtitle:
      'Train real problem-solving skills before Sunday service. Use the active ear drills today while scored multitrack hall challenges roll out in Phase 4.',
    activeDrillsTitle: 'Ready to practice now',
    roadmapTitle: 'Scenario challenges (Phase 4 rollout)',
    comingInPhase4: 'Phase 4 scoring engine',
    launchPivotBtn: 'Open 9-Band Pivot Challenge',
    launchRingoutBtn: 'Launch Feedback Ring-Out Drill',
    items: {
      muddyVocal: {
        title: 'Fix the muddy vocal',
        tag: 'EQ & HPF',
        desc: 'Clear 250–350 Hz warmth buildup when worship piano and a warm condenser vocal fight for the same space.',
        status: 'Practice manually in Mixer right now · auto-scoring in Phase 4',
      },
      ringOutMic: {
        title: 'Ring out the mic',
        tag: 'Feedback control',
        desc: 'Hear which frequency starts howling first in an empty concrete hall and pull only the offending narrow band.',
        status: 'Interactive ring simulator available below',
      },
      fullHallMix: {
        title: 'Mix it for a full hall',
        tag: 'Audience shift',
        desc: 'Balance clarity for a bright empty room during rehearsal, then adjust when 300 people absorb high frequencies.',
        status: 'Room + Mixer link arrives in Phase 3 / scored in Phase 4',
      },
      lowCostEcho: {
        title: 'Reduce echo with low-cost fixes',
        tag: 'Room treatment',
        desc: 'Compare bare painted plaster and marble tiles against heavy side curtains, stage carpet, and tilted speaker aiming.',
        status: 'Preview treatment surfaces in Room · A/B audio in Phase 3–4',
      },
    },
  },
  measure: {
    bannerTitle: 'Measure a Real Room',
    bannerSubtitle:
      'Live measurement mode sharing the SoundDesk audio safety architecture. Connect an omni measurement mic when tuning an actual sanctuary.',
    backHome: 'Back to Guided Flow',
    startLiveBtn: 'Open Live Console',
  },
  footer: {
    tagline: 'SoundDesk · Audio Engineering & Hall Acoustics Studio for Volunteer Sound Teams',
    meta: 'Shared singleton Web Audio engine · Safety limiter always active · Works offline-first for local practice',
  },
} as const;

export type TranslationSchema = typeof en;
