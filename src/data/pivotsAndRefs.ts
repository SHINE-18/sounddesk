import type { SkillTier } from '../store/useStationStore';

export interface EqPivotPoint {
  hz: number;
  lbl: string;
  adj: string;
  feel: string;
  boostUse: string[];
  cutUse: string[];
  trap: string;
}

export const PIVOTS: EqPivotPoint[] = [
  {
    hz: 50,
    lbl: '50 Hz',
    adj: 'Depth & Weight',
    feel: 'Felt in the chest more than heard. Foundation of low G on Bass Guitar & core body of Kick drum. Slow decay in rooms—easy to overwhelm small halls.',
    boostUse: ['Make kick drum hit cleanly in the chest', 'Add deep sub foundation to Bass guitar (use wide shelf)'],
    cutUse: ['Cut 50 Hz on Kick if Bass owns the sub pocket', 'Protect small/medium PAs without subwoofers from distorting'],
    trap: 'Never leave 50 Hz on Vocals, Guitars, Keys, or Choir mics—it only creates room rumble & feedback.'
  },
  {
    hz: 100,
    lbl: '100 Hz',
    adj: 'Warmth & Punch',
    feel: 'Throat/ribcage punch. Where subwoofers normally hand over to main PA tops (crossover zone). Warm when balanced; boomy & "hooty" when stacked.',
    boostUse: ['Add "phat" bottom weight to Snare drum', 'Support sparse acoustic sets / Rhodes piano without bass guitar'],
    cutUse: ['Remove throatiness or "hootiness" on vocals & rack toms (100–150 Hz)', 'Stop Bass from stepping on Kick’s 100 Hz punch'],
    trap: 'Corner-loaded speakers boost 80–120 Hz by +6 to +9 dB artificially—pull speakers away from corners!'
  },
  {
    hz: 200,
    lbl: '200 Hz',
    adj: 'Thickness & Mud',
    feel: 'The #1 overlap traffic jam! Vocals, Acoustic guitars, Keys, Bass, Snare, and Toms ALL stack up here. Too little = hollow; too much = muddy blanket.',
    boostUse: ['Give authority to a thin mic tracked too far away', 'Warm up an overly "pingy" solo acoustic piano'],
    cutUse: ['Clear muddy gunk out of Acoustic Guitars, Pads, and Rhythms', 'Instantly restore mix separation in reverberant concrete halls'],
    trap: 'Cutting 200–280 Hz by −3 to −5 dB on Guitars & Pads makes Vocals jump forward without turning Vocals louder!'
  },
  {
    hz: 500,
    lbl: '500 Hz',
    adj: 'Boxy & Gargle',
    feel: 'Cardboard box / cupped hands sound. Functions like the center glue of a mix—right amount gives energy; excess sounds cheap & hollow.',
    boostUse: ['Bring out classic "bottle pop" resonance in a Snare', 'Give synth pads slightly denser mid-body in quiet prayer sets'],
    cutUse: ['Eliminate cardboard boxiness on Kick (300–500 Hz)', 'Fix cheap nasally boxiness on budget Guitar amps & acoustic bodies'],
    trap: 'Bare concrete walls & unpadded halls echo harshly right between 350–600 Hz—draping rear stage curtains tames this physically.'
  },
  {
    hz: 1000,
    lbl: '1 kHz',
    adj: 'Nasal & Knock',
    feel: 'Smack in the center of human hearing. Sounds like pinching your nose or speaking through an old landline telephone. Door-knock percussive click.',
    boostUse: ['Make vocals feel "in your face" without adding bright sizzle', 'Give bass fingerstyle or rhythm guitars aggressive "knuckles"'],
    cutUse: ['De-honk a nasal-sounding lead singer or pastor mic', 'Tame overly plastic "thwack" on rack toms & floor toms'],
    trap: 'Cheap horn compression drivers on budget speakers often spike sharply around 1–1.8 kHz—test with Pink Noise first!'
  },
  {
    hz: 2000,
    lbl: '2 kHz',
    adj: 'Edge & Clarity',
    feel: 'Human ears are MOST sensitive between 2–5 kHz! Speech consonant intelligibility, kick beater click, guitar distortion crunch.',
    boostUse: ['Rescue a muffled sermon microphone so every word reads clearly', 'Lift shakers & percussion so the groove pushes forward'],
    cutUse: ['Relax a strained shouting vocalist during high worship belts', 'Tame grating lead electric overdrive pedals'],
    trap: 'If the sound makes you physically squint your eyes—you have too much 2–3.5 kHz in the room!'
  },
  {
    hz: 5000,
    lbl: '5 kHz',
    adj: 'Presence & Bite',
    feel: '98% harmonics—sharp "CH" consonant snap. Cuts effortlessly through a loud band or noisy street broadcast stream.',
    boostUse: ['Get crisp whip-crack snap on a Snare drum', 'Turn acoustic guitar into a crisp high-hat/shaker texture'],
    cutUse: ['Soften harsh, painful budget cymbals in live overheads', 'Push background harmonies slightly behind the Lead Vocal'],
    trap: 'Ear fatigue builds FAST at 5 kHz—don’t boost 5 kHz across the Master bus if individual tracks already shine there.'
  },
  {
    hz: 10000,
    lbl: '10 kHz',
    adj: 'Sizzle & Snap',
    feel: 'Fried-chicken crispness & "S" consonant sibilance. Adds pricey studio polish when gentle, harsh annoyance when boosted blindly.',
    boostUse: ['Give vocals expensive condenser "sheen" (try gentle shelf)', 'Bring crisp bottom-wire snap out on Snare & bright Hi-Hats'],
    cutUse: ['Control painful "S / SH" vocal sibilance when no De-Esser is on the board', 'Calm overly bright tambourines & shakers'],
    trap: 'Cutting too aggressively below 8 kHz makes singers sound like they are singing from under a wool blanket.'
  },
  {
    hz: 20000,
    lbl: '20 kHz',
    adj: 'Air & Sheen',
    feel: 'Penthouse suite (15–20 kHz). Breathy halo above voices, ambient room glow. Too much turns artificial/plastic and reveals preamp hiss.',
    boostUse: ['Add glossy open-air sheen across a Vocal bus or Master bus', 'Open up natural room shimmer on well-treated acoustic halls'],
    cutUse: ['Smooth sharp scratchy string zip on close-mic acoustic pickups', 'Calm hyper-aggressive metallic tambourine peaks'],
    trap: 'Most budget PA speakers naturally roll off above 16 kHz—don’t crank +10 dB at 18 kHz trying to force air through old horns!'
  }
];

export const QUIZ_POOLS: Record<SkillTier, number[]> = {
  beginner: [200, 1000, 3500],
  intermediate: [100, 250, 500, 1000, 2500, 5000],
  pro: [63, 125, 250, 500, 800, 1600, 3150, 6300, 10000]
};

export const REF_TRACKS = [
  {
    song: 'Phil Wickham — "Great Things"',
    focus: '500 Hz – 3 kHz Vocal & Energy',
    desc: 'Listen to how clear & forward the lead vocal sits in front of wide shimmering synths without harshness—guitars & pads stay carved in the 250–500 Hz pocket.'
  },
  {
    song: 'Bethel Music — "You Make Me Brave"',
    focus: '100 Hz Warm Bass + Phat Snare',
    desc: 'Textbook live church balance: warm sustained bass guitar hugging a chesty snare & crisp live vocal intelligibility even during full worship dynamics.'
  },
  {
    song: 'Coldplay — "Midnight"',
    focus: '50 Hz Sub Weight & Space',
    desc: 'Reference for clean sub-bass weight (about halfway in)—feel how 50 Hz fills the floor without masking the airy upper vocal texture.'
  },
  {
    song: 'Toto — "I Will Remember"',
    focus: '5 kHz Snare Crack & Presence',
    desc: 'Studio benchmark for drum punch: tight kick, crisp 5 kHz snare whip-crack, and pristine vocals with zero low-mid fog.'
  },
  {
    song: 'Daft Punk — "Get Lucky"',
    focus: '10 kHz Sizzle & Glue',
    desc: 'Listen to how hi-hats & rhythm guitars sparkle crisp at 10 kHz while staying effortless on your ears even at high sanctuary SPL.'
  }
];

export const REF_BANDS_SPEC = [
  { lbl: 'SUB (20–60Hz)', target: 68, pro: 68, muddy: 55, harsh: 50, boomy: 95 },
  { lbl: 'BASS (60–160Hz)', target: 76, pro: 76, muddy: 78, harsh: 62, boomy: 94 },
  { lbl: 'LOW-MID (200–450Hz)', target: 62, pro: 62, muddy: 94, harsh: 54, boomy: 80 },
  { lbl: 'MID (500Hz–1.5kHz)', target: 66, pro: 66, muddy: 70, harsh: 72, boomy: 58 },
  { lbl: 'PRESENCE (2–6kHz)', target: 72, pro: 72, muddy: 52, harsh: 96, boomy: 54 },
  { lbl: 'AIR (8–16kHz)', target: 64, pro: 64, muddy: 40, harsh: 82, boomy: 44 }
];

