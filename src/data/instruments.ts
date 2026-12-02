import type { SkillTier } from '../store/useStationStore';

export interface EqSnapshot {
  hpf: number;
  mudF: number;
  mudG: number;
  mudQ: number;
  harshF: number;
  harshG: number;
  harshQ: number;
  airF: number;
  airG: number;
}

export interface CutBoostItem {
  type: 'hpf' | 'cut' | 'boost';
  hz: string;
  badge: string;
  desc: string;
}

export interface InstrumentSpec {
  id: 'vocal' | 'acoustic' | 'kick' | 'snare' | 'bass' | 'eguitar' | 'keys' | 'overhead';
  name: string;
  icon: string;
  shortHpf: string;
  sub: string;
  compSpec: string;
  worst: EqSnapshot;
  pro: EqSnapshot;
  cuts: CutBoostItem[];
  worstWhy: string;
  advice: Record<SkillTier, string>;
}

export const INSTRUMENTS: InstrumentSpec[] = [
  {
    id: 'vocal',
    name: 'Lead Vocal',
    icon: '🎤',
    shortHpf: 'HPF 100Hz',
    sub: 'Worship vocal & sermon speech clarity without boom or icepick harshness',
    compSpec: 'Comp 3.5:1 · 15ms Atk · -4dB GR',
    worst: { hpf: 20, mudF: 230, mudG: 7.0, mudQ: 1.5, harshF: 3200, harshG: 6.5, harshQ: 3.5, airF: 10000, airG: -4.0 },
    pro:   { hpf: 105, mudF: 250, mudG: -4.5, mudQ: 2.2, harshF: 3400, harshG: -3.0, harshQ: 3.2, airF: 10500, airG: 2.5 },
    cuts: [
      { type: 'hpf', hz: 'Below 100 Hz', badge: 'ALWAYS ON', desc: 'Removes AC rumble, footsteps, stage thumps, and mic handling bumps that waste amp headroom.' },
      { type: 'cut', hz: '200 – 350 Hz', badge: 'CUT −3 to −6 dB', desc: 'Takes out muddy "blanket / chest boom" caused by mic proximity effect and cheap room reflections.' },
      { type: 'cut', hz: '2.5 – 4 kHz', badge: 'TAME HARSHNESS', desc: 'Narrowly cut here if screaming choruses hurt ears or make the congregation squint.' },
      { type: 'boost', hz: '4.5 – 5 kHz & 10 kHz', badge: 'SWEET SPOT +2 dB', desc: 'Gentle shelf above 10 kHz adds "expensive studio air"; 4–5 kHz keeps consonants (T, S, K) intelligible.' }
    ],
    worstWhy: 'No High-Pass Filter lets air-con & stand rumble hit the preamp; leaving 230–450 Hz un-scooped sounds like singing inside a cardboard box, while a sharp 3.2 kHz spike causes feedback and ear fatigue.',
    advice: {
      beginner: '1) Press the HPF 80/100Hz button first. 2) Pull down the Low-Mid knob around 250 Hz (−3 to −5 dB) until the voice stops sounding muffled. 3) Never boost Highs to fix mud—cut mud first!',
      intermediate: 'Set Preamp Gain to −12 dBFS peaks. Engage HPF @ 100 Hz (18 dB/oct). Subtract 250 Hz (Q 2.2) and check 6.5–7.5 kHz if "S" sounds pierce. Compress at 3.5:1 ratio, 15ms attack, 90ms release for −4 to −6 dB reduction on chorus belts.',
      pro: 'Carve complementary pocket @ 240–300 Hz (−3 dB) and apply dynamic EQ around 3.1–3.8 kHz so belting vowels stay smooth without dulling quiet verses. Keep lead vocal +2 dB sharper @ 5 kHz than backing vocals and pan BVs ±25%.'
    }
  },
  {
    id: 'acoustic',
    name: 'Acoustic Guitar',
    icon: '🎸',
    shortHpf: 'HPF 90Hz',
    sub: 'Crisp percussive shimmer in a band without swallowing the vocal body',
    compSpec: 'Comp 3:1 · 20ms Atk · Light Glue',
    worst: { hpf: 20, mudF: 185, mudG: 8.0, mudQ: 1.8, harshF: 4200, harshG: -5.0, harshQ: 1.4, airF: 11000, airG: -4.5 },
    pro:   { hpf: 95, mudF: 210, mudG: -5.0, mudQ: 2.0, harshF: 2400, harshG: -2.0, harshQ: 1.8, airF: 8500, airG: 3.0 },
    cuts: [
      { type: 'hpf', hz: 'Below 90 Hz (120 Hz in band)', badge: 'STOP FEEDBACK', desc: 'Stops hollow soundhole resonance from feeding back on monitors and clashing with Bass.' },
      { type: 'cut', hz: '180 – 320 Hz', badge: 'CUT −4 to −6 dB', desc: 'Essential! Piezo pickups over-accentuate 200 Hz wood boom, making the band feel bloated.' },
      { type: 'cut', hz: '800 Hz – 1.2 kHz', badge: 'FIX PIEZO QUACK', desc: 'Undersaddle pickups often sound plasticky or "quacky" around 900 Hz—notch −2 to −3 dB.' },
      { type: 'boost', hz: '5 kHz – 10 kHz', badge: 'SHAKER GLUE +2.5 dB', desc: 'In a full worship band, high shelf shimmer turns strummed acoustic into silky rhythmic sparkle.' }
    ],
    worstWhy: 'Plugging an acoustic pickup straight into a mixer without cutting 180–250 Hz causes massive hollow boom that feeds back through wedges and buries every singer.',
    advice: {
      beginner: 'Turn on HPF (100Hz) immediately. Cut Low-Mid at 200 Hz strongly (−4 to −6 dB). Think of acoustic guitar in a full band as a percussive shaker, not a bass instrument!',
      intermediate: 'Run through an Active DI Box. Sweep narrow Q around 180–220 Hz to kill body note howl, cut 500 Hz (−2.5 dB) to leave room for Keys/Vocals, and use gentle 3:1 opto compression.',
      pro: 'Carve 220–300 Hz (−5 dB) and dip 1.8–2.5 kHz (−2 dB) for Lead Vocal authority. Add +2 dB @ 6–8 kHz pick sparkle. Relax HPF to 75 Hz only during solo guitar-only moments.'
    }
  },
  {
    id: 'kick',
    name: 'Kick Drum',
    icon: '🥁',
    shortHpf: 'HPF 30Hz',
    sub: 'Chest weight (55 Hz) + beater snap (3.5 kHz) with zero cardboard boxiness',
    compSpec: 'Comp 4:1 · 25ms Atk · 60ms Rel',
    worst: { hpf: 20, mudF: 340, mudG: 7.5, mudQ: 1.6, harshF: 3800, harshG: -6.0, harshQ: 1.4, airF: 60, airG: -3.5 },
    pro:   { hpf: 32, mudF: 340, mudG: -6.0, mudQ: 1.8, harshF: 3800, harshG: 3.5, harshQ: 1.6, airF: 60, airG: 3.5 },
    cuts: [
      { type: 'hpf', hz: 'Below 30 – 35 Hz', badge: 'SUBSONIC GUARD', desc: 'Cuts sub-audible rumble below 30 Hz that wastes subwoofer power without audible punch.' },
      { type: 'cut', hz: '250 – 500 Hz', badge: 'CUT −5 to −8 dB', desc: 'The #1 amateur drum fix! Eliminates that hollow "wet cardboard / basketball" sound.' },
      { type: 'boost', hz: '55 – 65 Hz', badge: 'CHEST THUMP +3 dB', desc: 'Gives congregation clean sub-bass weight felt in the chest (coordinate with Bass guitar!).' },
      { type: 'boost', hz: '3 – 4.5 kHz', badge: 'BEATER ATTACK +3 dB', desc: 'Ensures the kick is audible even on smartphone & laptop speakers watching your livestream!' }
    ],
    worstWhy: 'Leaving 300–450 Hz un-scooped makes the kick sound like slapping a wet cardboard box, while zero 3.5 kHz beater click makes the kick vanish completely on phone speakers.',
    advice: {
      beginner: 'Flip HPF to ~30 Hz (never 100 Hz on a Kick!). Scoop a big hole in the Low-Mid around 300–400 Hz (−5 dB)—the cardboard sound vanishes immediately. Add a touch of 60 Hz bottom and 3.5 kHz click.',
      intermediate: 'Gate tightly so tom/cymbal bleed does not mud subwoofers. Compress with 20–30ms slow Attack so transient snap punches BEFORE clamping down, 50–70ms fast Release.',
      pro: 'Split Kick vs Bass ownership: give Kick 55–65 Hz punch + 3.5 kHz beater click, and carve −3 dB @ 100 Hz or sidechain dynamic EQ on Bass @ 60 Hz.'
    }
  },
  {
    id: 'snare',
    name: 'Snare Drum',
    icon: '🪘',
    shortHpf: 'HPF 110Hz',
    sub: 'Fat 180 Hz chest crack & 5 kHz snap without ringing trash-can overtones',
    compSpec: 'Comp 4:1 · 18ms Atk · +Crack',
    worst: { hpf: 20, mudF: 670, mudG: 8.0, mudQ: 4.5, harshF: 5000, harshG: -4.5, harshQ: 1.2, airF: 10000, airG: -3.0 },
    pro:   { hpf: 115, mudF: 670, mudG: -6.5, mudQ: 4.5, harshF: 5000, harshG: 3.5, harshQ: 1.4, airF: 190, airG: 2.0 },
    cuts: [
      { type: 'hpf', hz: 'Below 100 – 120 Hz', badge: 'CLEAR KICK BLEED', desc: 'Stops Kick drum mic bleed from triggering Snare compression and clouding bottom end.' },
      { type: 'cut', hz: '400 – 800 Hz (Ring)', badge: 'NOTCH RING −5 dB', desc: 'Kills annoying metallic "BOING / trash can ring" with a tight surgical Q filter.' },
      { type: 'boost', hz: '180 – 200 Hz', badge: 'WOOD BODY +2 dB', desc: 'Adds satisfying "phatness" and weight behind the backbeat.' },
      { type: 'boost', hz: '4.5 – 6 kHz & 10 kHz', badge: 'CRACK & SIZZLE', desc: '5 kHz brings out drumstick crack; 10 kHz highlights snare wires safely.' }
    ],
    worstWhy: 'Un-damped acoustic snares ring wildly between 550–800 Hz in live rooms and kick bleed below 100 Hz blurs the groove.',
    advice: {
      beginner: 'Always engage HPF 100 Hz+ so Kick drum bleed doesn’t rumble in the snare channel. Sweep Mid between 500–800 Hz and cut out metallic ringing!',
      intermediate: 'Compress with 15–22ms Attack so the stick crack bursts through untouched, fast 60–80ms Release. Flip Polarity (Ø) on snare bottom mic vs top mic.',
      pro: 'Notch shell resonance peak tightly (Q = 5 around 550–750 Hz), add 180 Hz body (+2 dB) + 5 kHz crack (+3 dB), and feed a 1.4s Plate reverb with HPF @ 250 Hz.'
    }
  },
  {
    id: 'bass',
    name: 'Bass Guitar',
    icon: '🎸',
    shortHpf: 'HPF 35Hz',
    sub: 'Solid warm sub foundation that stays clear on both sanctuary PA & phones',
    compSpec: 'Comp 5:1 · 12ms Atk · Even Notes',
    worst: { hpf: 20, mudF: 230, mudG: 7.5, mudQ: 1.5, harshF: 850, harshG: -5.5, harshQ: 1.3, airF: 1600, airG: -4.0 },
    pro:   { hpf: 38, mudF: 240, mudG: -4.0, mudQ: 1.8, harshF: 900, harshG: 3.0, harshQ: 1.4, airF: 1800, airG: 2.0 },
    cuts: [
      { type: 'hpf', hz: 'Below 35 – 40 Hz', badge: 'SUB CLEANUP', desc: 'Low B string is 31 Hz; low E is 41 Hz. Removing sub-35 Hz mud tightens the entire mix.' },
      { type: 'cut', hz: '200 – 300 Hz', badge: 'DE-MUD −4 dB', desc: 'Prevents the bass from turning the low-mids into a cloudy fog that masks vocals.' },
      { type: 'boost', hz: '800 Hz – 1.6 kHz', badge: 'FINGER GROWL +3 dB', desc: 'Lets listeners hear the actual pitch & groove even on phone speakers!' },
      { type: 'boost', hz: '60 – 90 Hz (Carve)', badge: 'FOUNDATION', desc: 'Sit Bass comfortably above or below the Kick fundamental so neither masks the other.' }
    ],
    worstWhy: 'Boosting 200–250 Hz while ignoring 800–1600 Hz turns Bass into an indistinct subby cloud in church while disappearing completely on smartphones.',
    advice: {
      beginner: 'Plug Bass into a DI Box. Cut 250 Hz (−3 dB) if it sounds foggy, and boost a gentle touch at 800 Hz–1 kHz so you can clearly hear every pitch.',
      intermediate: 'Set Compressor firmly: 4:1 to 6:1 ratio, 12ms Attack, 100ms Release aiming for 4–6 dB reduction so every note sits evenly under the band.',
      pro: 'Parallel compression/saturation: keep <120 Hz clean & solid, lightly saturate 700 Hz–1.8 kHz harmonics for mobile translation, and key a dynamic EQ @ 58 Hz from the Kick.'
    }
  },
  {
    id: 'eguitar',
    name: 'Electric Guitar',
    icon: '⚡',
    shortHpf: 'HPF 110Hz',
    sub: 'Worship swells & driven crunch that cut cleanly without razor fizz or mud',
    compSpec: 'Light 2.5:1 · Gentle Smooth',
    worst: { hpf: 20, mudF: 140, mudG: 6.5, mudQ: 1.4, harshF: 6200, harshG: 7.0, harshQ: 1.6, airF: 12000, airG: 3.0 },
    pro:   { hpf: 120, mudF: 480, mudG: -3.0, mudQ: 1.8, harshF: 6500, harshG: -4.5, harshQ: 1.4, airF: 2000, airG: 2.0 },
    cuts: [
      { type: 'hpf', hz: 'Below 110 – 130 Hz', badge: 'CLEAR STAGE', desc: 'Low guitar chugs clash straight with Bass and Kick—let rhythm section own the lows.' },
      { type: 'cut', hz: '400 – 550 Hz', badge: 'AMP CHEAPNESS −3 dB', desc: 'Clears out boxy small-cab honk that often builds up on budget guitar amps.' },
      { type: 'cut', hz: 'Above 6 – 7 kHz (LPF)', badge: 'TAME FIZZ −4 dB', desc: 'Overdrive pedals create fatiguing "angry bees" above 6 kHz—roll off cleanly!' },
      { type: 'boost', hz: '1.5 – 2.8 kHz', badge: 'LEAD SING +2 dB', desc: 'Gives melodic dotted-8th riffs singing midrange character without ear fatigue.' }
    ],
    worstWhy: 'Amp modelers & cabs left wide open from 40 Hz to 18 kHz dump muddy low chugs onto bass AND blast painful 6 kHz distortion fizz.',
    advice: {
      beginner: 'Always turn on HPF 110–120 Hz! Angle guitar amps toward the player’s own ears rather than blasting congregation knees. Roll down highs above 6 kHz if overdrive bites.',
      intermediate: 'Engage a Low-Pass Filter at 7–8 kHz on distorted guitars to make modelers sound warm and cabinet-authentic while opening space for cymbals.',
      pro: 'Carve rhythm electrics around 2 kHz (−2 dB) whenever Lead Vocal sings; keep rhythm chords wider while centering solo melodic lines.'
    }
  },
  {
    id: 'keys',
    name: 'Keys & Worship Pad',
    icon: '🎹',
    shortHpf: 'HPF 90Hz',
    sub: 'Warm wide bed of chords leaving a crystal-clear center pocket for singers',
    compSpec: 'Gentle 2:1 · Preserve Dynamics',
    worst: { hpf: 20, mudF: 280, mudG: 7.0, mudQ: 1.4, harshF: 2600, harshG: 4.5, harshQ: 1.8, airF: 10000, airG: -3.5 },
    pro:   { hpf: 95, mudF: 280, mudG: -4.5, mudQ: 1.8, harshF: 2600, harshG: -2.5, harshQ: 1.5, airF: 11000, airG: 2.0 },
    cuts: [
      { type: 'hpf', hz: 'Below 85 – 100 Hz (Band)', badge: 'PROTECT BASS', desc: 'Pianist’s left hand generates massive 60–90 Hz energy that fights Bass and Kick.' },
      { type: 'cut', hz: '220 – 380 Hz', badge: 'CLEAR PAD FOG −4 dB', desc: 'Warm synth pads stack rapidly across chords, suffocating vocal warmth and sermon speech.' },
      { type: 'cut', hz: '2 – 3.5 kHz', badge: 'VOCAL POCKET −2.5 dB', desc: 'Scooping a gentle dip lets Lead Vocal effortlessly glide in front of the piano.' },
      { type: 'boost', hz: '8 – 12 kHz', badge: 'GLOSS +1.5 dB', desc: 'Adds gentle atmospheric shimmer on high piano harmonics and ambient pads.' }
    ],
    worstWhy: 'Full-range stereo piano left untouched acts like a massive frequency wall from 50 Hz to 3 kHz, swallowing the Bass below and burying every Vocal in the middle.',
    advice: {
      beginner: 'Turn on HPF 90–100 Hz whenever Bass guitar is playing! Pull down 250–350 Hz (−3 to −4 dB) on pads so the sanctuary stays open and clear.',
      intermediate: 'Pan Stereo Keys hard L/R (±60%) to open the center for Lead Vocal & Kick/Bass. Cut 2.5 kHz (−2.5 dB) on keys so vocals cut through naturally.',
      pro: 'In sparse prayer moments without a bass player, lower HPF to 55 Hz to restore 100 Hz warmth; once full band hits, engage 100 Hz HPF + Mid-Side −3 dB center dip @ 300 Hz & 2.5 kHz.'
    }
  },
  {
    id: 'overhead',
    name: 'Overheads / Choir',
    icon: '🎙️',
    shortHpf: 'HPF 140Hz',
    sub: 'Natural shimmering air & choir blend without rumble or ear-splitting cymbals',
    compSpec: 'Soft 2:1 · 25ms Atk · De-Harsh',
    worst: { hpf: 20, mudF: 130, mudG: 6.5, mudQ: 1.4, harshF: 4800, harshG: 7.5, harshQ: 2.2, airF: 12000, airG: -3.0 },
    pro:   { hpf: 160, mudF: 350, mudG: -3.0, mudQ: 1.5, harshF: 4600, harshG: -4.0, harshQ: 2.0, airF: 13000, airG: 2.0 },
    cuts: [
      { type: 'hpf', hz: 'Below 140 – 250 Hz', badge: 'CRITICAL CUT', desc: 'Overheads/choir mics pick up huge room boom & stage rumble—high-pass aggressively!' },
      { type: 'cut', hz: '3.5 – 6 kHz', badge: 'KILL HARSHNESS −4 dB', desc: 'Fixes piercing B8 cymbal pain & choir shouting fatigue in live rooms.' },
      { type: 'cut', hz: '300 – 450 Hz', badge: 'DE-BOX ROOM −3 dB', desc: 'Cleans up distant "hall echo" bleeding into choir or drum overhead condensers.' },
      { type: 'boost', hz: '12 – 16 kHz', badge: 'SILKY AIR +2 dB', desc: 'Captures realistic acoustic room width & delicate cymbal shimmer safely.' }
    ],
    worstWhy: 'Sensitive condenser mics without an aggressive 160 Hz+ HPF suck up footsteps, sub rumble, and concrete echo while blasting painful 4–5 kHz cymbal hash.',
    advice: {
      beginner: 'Roll HPF way up (150–250 Hz) on drum overheads and choir mics! In small/medium Indian churches, keep overheads mostly for your YouTube Livestream mix.',
      intermediate: 'Observe the 3:1 Mic Rule on choir mics to prevent hollow phase comb-filtering! Notch 4.5 kHz if cymbals bite.',
      pro: 'Check phase alignment between Snare top & Overheads (nudge delay 2–4ms if needed). Use dynamic EQ @ 4.5–5.5 kHz triggered only on loud crash hits.'
    }
  }
];

export const OWNERSHIP_ROWS = [
  { band: '30 – 60 Hz', owner: 'Kick Drum + Bass Synth Sub', cut: 'EVERYTHING ELSE (HPF ON)', why: 'Protects subwoofers & room headroom from non-musical rumble.' },
  { band: '60 – 120 Hz', owner: 'Bass Guitar Fund. + Kick Weight', cut: 'Vocals, Acoustic, Keys (if Bass plays), Electrics', why: 'Corner walls amplify this by +6dB; keep only Bass & Kick here.' },
  { band: '200 – 450 Hz', owner: 'Lead Vocal Warmth + Snare Body', cut: 'Acoustic Guitar, Synth Pads, Kick Boxiness (350Hz)', why: 'Carving mud here is the #1 secret to pro clarity in church rooms.' },
  { band: '500 – 1.2 kHz', owner: 'Keys Chord Body + Electric Rhythm', cut: 'Nasal Vocals, Metallic Snare Ring (650Hz)', why: 'Too much causes "telephone/cardboard" PA sound.' },
  { band: '2 – 5 kHz', owner: 'Lead Vocal & Pastor Consonants', cut: 'Keys Pad, Acoustic, Harsh Cymbals, Backing Vocals', why: 'Human ear peak sensitivity—reserve this spotlight for the singer/speaker!' },
  { band: '8 – 16 kHz', owner: 'Overheads, Acoustic Sparkle, Vocal Air', cut: 'Distorted Electric Guitar Fizz (>7kHz)', why: 'Brings open studio polish when harsh cymbals & sibilance are controlled.' }
];

export const SOUNDCHECK_GUIDES: Record<SkillTier, string[]> = {
  beginner: [
    '1. Set every channel Gain in PFL until loud peaks hit solid green / occasional yellow (−12 dB).',
    '2. Engage 80–100 Hz HPF on EVERY channel except Kick Drum and Bass Guitar.',
    '3. Always dial Vocal clarity FIRST with fader at 0 dB, then build Bass, Kick, and Keys around the voice.',
    '4. If a mic starts howling, NEVER yank the Master Fader down—mute or pull down the ringing channel, or sweep out the pitch!'
  ],
  intermediate: [
    '1. Ring out Pastor Lapel/Headset + Lead Mics 30 min before congregation enters (raise until light ring, notch Q=8).',
    '2. Keep Aux Stage Monitor sends PRE-FADER so FOH moves don’t alter singers’ monitors.',
    '3. Carve complementary space: −4 dB @ 250 Hz on Acoustic/Pads + −2.5 dB @ 2.5 kHz on Keys so Vocals breathe.',
    '4. Send Livestream feed through a Post-Fader Matrix with added room mics + −14 LUFS target limiting.'
  ],
  pro: [
    '1. Time-align Delay Rings via Haas Effect: Distance / c + 12ms precedence offset; verify sub polarity @ crossover (80–100 Hz).',
    '2. Check full-room SPL @ 100 Hz & axial height/width room modes when empty vs full congregation (+150 people absorbs ~0.3s RT60 highs).',
    '3. Route Lead Vocal through parallel vocal bus + subtle dynamic EQ at 3.2 kHz and 7 kHz de-esser before broadcast stem.',
    '4. Protect system headroom at −1.0 dBTP limiter ceiling; enforce 85–88 dBA Leq(15min) healthy sanctuary SPL.'
  ]
};

