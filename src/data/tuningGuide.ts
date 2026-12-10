export const measureTools = ['monitor', 'alignment', 'map', 'fill', 'impulse', 'limiter', 'log'] as const;
export type MeasureTool = typeof measureTools[number];

export function measureLink(tool: MeasureTool, section?: string) {
  return `/measure?tool=${tool}${section ? `#${section}` : ''}`;
}

export const tuningTools = [
  { title: 'Spectrum and spectrogram', purpose: 'Find a sustained frequency or see when it appeared.', setup: 'One microphone or the example trace', link: measureLink('monitor', 'spectrum') },
  { title: 'Pink noise test signal', purpose: 'Send a short broadband signal through the system to check routing or capture a measurement.', setup: 'Playback routed to your mixer or audio interface', link: measureLink('monitor', 'test-signal') },
  { title: 'SPL and calibration', purpose: 'Read A-, C- and Z-weighted equivalent levels and peaks.', setup: 'Microphone and a known level reference for dB SPL', link: measureLink('monitor', 'level-meter') },
  { title: 'Transfer function', purpose: 'Compare what you send with what the microphone receives and estimate arrival delay.', setup: 'Two-channel interface, stereo WAV or a saved trace', link: measureLink('alignment', 'measurement-traces') },
  { title: 'Phase and crossover', purpose: 'Compare sub and main arrival times and model how they sum through an LR4 crossover.', setup: 'Two traces with usable overlap around the crossover', link: measureLink('alignment', 'phase-alignment') },
  { title: 'EQ targets and FIR export', purpose: 'Review cuts against a target, toggle them, and export the selected correction.', setup: 'An example, imported or captured trace', link: measureLink('alignment', 'auto-eq') },
  { title: 'Impulse and room decay', purpose: 'Estimate how long sound lingers and how much energy arrives early.', setup: 'A deconvolved mono impulse WAV or the built-in example', link: measureLink('impulse') },
  { title: 'Sub coverage map', purpose: 'Compare spacing, delay and polarity across a predicted audience area.', setup: 'Stage width, audience depth and sub spacing', link: measureLink('map') },
  { title: 'Fill delay planner', purpose: 'Estimate when a fill should play so its sound reaches a seat with the mains.', setup: 'Two path lengths to the same listener', link: measureLink('fill') },
  { title: 'Speaker limiter', purpose: 'Translate driver power and amplifier gain into a starting voltage threshold.', setup: 'Driver, amplifier and processor specifications', link: measureLink('limiter') },
  { title: 'Show log', purpose: 'Record levels, review a one-minute trend and export the show report.', setup: 'Live audio input and calibration for an SPL report', link: measureLink('log') },
];

export const tuningPaths = [
  {
    id: 'stage', label: 'Stage & PA', title: 'Get the mains and subs working together.',
    steps: [
      ['Plan sub placement', 'Enter the stage and audience dimensions. Change the spacing and inspect the middle and side seats at several bass frequencies.', 'A layout with fewer large cancellation areas across the audience.', measureLink('map')],
      ['Capture each band on its own', 'Keep the mic fixed and mute everything except the band you are measuring. Send the same broadband signal to the speakers and the reference input.', 'Two distinct traces with usable signal near the crossover.', measureLink('alignment', 'measurement-traces')],
      ['Align the crossover', 'Use the phase fit around your crossover as a starting point. Enter the delay and polarity in your DSP and take a fresh capture with both bands playing.', 'The combined level rises through the overlap instead of dropping.', measureLink('alignment', 'phase-alignment')],
      ['Check the fills', 'Measure paths from the mains and the fill to the same seat where coverage overlaps. Enter the distances, then verify the result with arrivals measured at that seat.', 'Speech remains anchored at the stage as you walk into the fill area.', measureLink('fill')],
    ],
  },
  {
    id: 'room', label: 'Church & venue', title: 'Make speech clearer across the room.',
    steps: [
      ['Look for reflections and uneven coverage', 'Walk the room with familiar speech. Mark seats where it gets harder to understand and compare direct coverage in the room simulator.', 'A short list of listening positions to measure.', '/room'],
      ['Check the decay', 'Measure an impulse response at a few representative seats and load the deconvolved mono WAVs. Compare EDT, T20 and C50 with what you heard.', 'A repeatable pattern across seats that helps explain the listening problem.', measureLink('impulse')],
      ['Inspect a sustained ring', 'Use the RTA and spectrogram to find the frequency of an audible ring. Confirm the affected microphone or bus, try a small cut there and listen again.', 'The ring recedes while speech still sounds natural.', measureLink('monitor', 'spectrum')],
    ],
  },
  {
    id: 'listening', label: 'Cinema, studio & car', title: 'Tune the listening position.',
    steps: [
      ['Capture a baseline', 'Place the mic at ear height. In a car, start at the driver’s head position and capture the left and right systems separately before changing delay.', 'Saved traces to compare after each adjustment.', measureLink('alignment', 'measurement-traces')],
      ['Choose the response you want', 'Try the example first. Compare a flat target and a gentle downward tilt, switch each cut on and off, and inspect the predicted response.', 'A small set of cuts for peaks that appear consistently.', measureLink('alignment', 'auto-eq')],
      ['Verify at nearby positions', 'Apply the chosen settings in the processor. Measure again at the same spot, then move the mic slightly or check another seat. A dip that moves is a clue to try placement.', 'A change that holds across the listening area you care about.', measureLink('alignment', 'measurement-traces')],
    ],
  },
  {
    id: 'show', label: 'Show monitoring', title: 'Keep a record of the show level.',
    steps: [
      ['Connect and calibrate', 'Connect the intended input, check for clipping and set the reference against a calibrator or reference meter before starting the log.', 'A stable level reading in dB SPL with the final input gain.', measureLink('monitor', 'level-meter')],
      ['Start the log before the set', 'Choose a representative microphone position and keep the browser open and the device awake while the show is running.', 'A continuous record during the part of the show you want to report.', measureLink('log')],
      ['Review and save the report', 'Stop the log, review the time trend and peak values, then save the CSV or print the report with the microphone position recorded.', 'A report someone else can interpret after the event.', measureLink('log')],
    ],
  },
];
