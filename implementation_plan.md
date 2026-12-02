# Mixing Learning Studio implementation plan

## Outcome

Open the Track Mixer at `/mixing-station`. Give each of the six studio modules a shareable URL. Preserve direct access to the instrument EQ, ear training, reference bench, acoustics planner and ring-out exercise. Keep the Live Sound Console as the homepage.

## Integration decisions

1. **Routing.** Make `?tab=` the source of truth for module selection, including refresh and browser history. Resolve missing or unknown IDs to Track Mixer. Redirect both legacy Sandbox URLs directly to the mixer and update first-party links.
2. **Source deck.** Move the existing Sandbox source and transport controls into Track Mixer. Reuse the six synthesized CC0 tracks, starter fixes, upload decoder and signal generators. Stop playback on departure, ignore stale asynchronous decodes and preserve the playhead across pause/resume and seeks.
3. **Audio graph.** Pin ISC-licensed weq8 0.2.2 and use its published filter names. Convert the five original bands into eight independent slots by adding three inactive slots. Keep the first five bands’ frequencies, gains and filter shapes. Route EQ into the compressor, followed by makeup gain and master volume. Feed a separate dry path into the same master. Keep one editable runtime per mounted mixer. Use that runtime for graph edits and starter presets.
4. **EQ editor.** Embed the upstream engine alongside the existing, instrument-specific channel EQ in its own module. Present it as a digital-console control surface: a full-width spectrum/response graph, eight color-coded band selectors, and rotary frequency, gain and Q controls for the selected band. Keep draggable response handles, precise numeric input, every published filter shape and independent band bypass. Adapt the editor below its upstream minimum width and verify pointer editing, encoder input, selection sync and resize in an actual browser.
5. **Exports and resources.** Label original CC0 WAV downloads separately from a rendered mix WAV. Render one pass of the current source with a snapshot of EQ, compressor, makeup, master and bypass settings. Link the Cambridge multitrack library and each external tool to its own site, where users can check usage terms.
6. **Lifecycle and layout.** Load the mixer module on demand. Release transport, audio context, editor observers and animation work on exit. Keep controls inside the module layout and protect other pages from mixer-specific styles.

## Acceptance checks

- Typecheck application sources, build for production and run the existing regression suite. Test every starter preset for shape, ranges and independent mutable state.
- Visit both legacy URLs, each module link and an unknown tab. Check refresh and browser history. At 390 px and desktop width, inspect the editor, transport and export actions.
- Load a practice track, apply its starter fix, edit an EQ band, use dry/wet comparison and export a WAV. Verify RIFF metadata and waveform changes for the wet export. Check seek/pause/resume and source switches.
- Leave during upload or playback and reopen the module. Verify the old audio stops and a late decode cannot start a previous session.

## References

The integration uses the published runtime, filter definitions and UI entry point. [weq8 source and ISC license](https://github.com/teropa/weq8)

## India venue coverage extension

1. Add editable starting scenarios for rural prayer halls, urban worship halls, school auditoriums, wedding/banquet halls, outdoor pandals, balcony auditoriums and reflective marble/RCC halls.
2. Tune programme priority, enclosed/open-sided/outdoor behavior, seated/standing/mixed audience loading and continuous occupancy without hiding the underlying room values.
3. Evaluate audience coverage on a repeatable grid using horizontal and vertical nominal dispersion, audience ear height, delay fills and front fills. Report the percentage inside the selected level window, P10–P90 spread and front-to-rear change.
4. Expose CPCB area classification and day/night boundary references while clearly separating those ambient boundary limits from indoor audience SPL targets.
5. Treat open-air and pandal calculations as planning proxies. Do not present indoor room modes or RT targets as authoritative outdoors; require manufacturer balloon data, structural/weather review and on-site SPL, phase and intelligibility measurements.

