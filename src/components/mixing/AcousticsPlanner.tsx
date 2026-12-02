import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Compass, Download, Headphones, Layers, RotateCcw, Square } from 'lucide-react';
import {
  computeRoomAcoustics, bassLevelDb, bassPath, evaluatePointField, INDIA_NOISE_LIMITS, PROGRAM_TARGETS,
  formatCoordM,
  FT_TO_M
} from '../../acoustics/roomPhysics';
import { trainerAudio } from '../../audio/trainerEngine';
import {
  ROOM_PRESETS,
  useStationStore,
  type AudienceLayout,
  type CadViewMode,
  type EventPeriod,
  type NoiseZone,
  type PaTopology,
  type ProgramMode,
  type RoomShape,
  type RoomUnit,
  type SubPlacement,
  type VenueEnvironment,
  type WallMaterial
} from '../../store/useStationStore';
import { CadElevationCanvas } from '../acoustics/CadElevationCanvas';
import { CadFloorCanvas } from '../acoustics/CadFloorCanvas';
import { Room3DView } from '../acoustics/Room3DView';
import { SystemInventory } from './SystemInventory';

function Info({ label, children }: { label: string; children: string }) {
  return <details className="cad-info"><summary aria-label={`About ${label}`} title={`About ${label}`}>i</summary><div>{children}</div></details>;
}

export function AcousticsPlanner() {
  const {
    tier,
    room,
    updateRoom,
    updateRoomLayer,
    resetRoomManual,
    applyRoomPreset
  } = useStationStore();

  const floorCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const elevCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [auralPlaying, setAuralPlaying] = useState(false);
  const [auralDryCompare, setAuralDryCompare] = useState(false);
  const [auralSource, setAuralSource] = useState<'vocal' | 'acoustic' | 'snare' | 'bass'>('vocal');

  const analysis = useMemo(() => computeRoomAcoustics(room), [room]);

  useEffect(() => {
    return () => trainerAudio.stopRoomAuralizer();
  }, []);

  const listener = analysis.fohPosM;
  const mainDistance = evaluatePointField(analysis, listener.xM, listener.yM).nearestMain;
  const bassPaths = useMemo(() => analysis.bassSources.map(s => bassPath(s, listener.xM, listener.yM)), [analysis, listener]);
  useEffect(() => {
    if (auralPlaying) trainerAudio.startRoomAuralizer(analysis.rt125, analysis.rt1k, analysis.rt4k, auralSource);
    else trainerAudio.stopRoomAuralizer();
  }, [analysis.rt125, analysis.rt1k, analysis.rt4k, auralSource, auralPlaying]);
  useEffect(() => {
    if (auralPlaying) trainerAudio.setRoomListener(auralDryCompare, analysis.dcM, mainDistance, bassPaths);
  }, [auralPlaying, auralDryCompare, analysis.dcM, mainDistance, bassPaths, auralSource]);
  const toggleAuralizer = () => setAuralPlaying(value => !value);
  const toggleDryCompare = () => setAuralDryCompare(value => !value);

  const dimDisplay = (valFt: number) =>
    room.unit === 'm' ? Number((valFt * FT_TO_M).toFixed(1)) : Number(valFt.toFixed(1));

  const setDimFromInput = (key: 'lenFt' | 'widFt' | 'heiFt' | 'stageFt', rawVal: number) => {
    if (Number.isNaN(rawVal)) return;
    const ftVal = room.unit === 'm' ? rawVal / FT_TO_M : rawVal;
    updateRoom({ [key]: ftVal, activePreset: null });
  };

  const exportBlueprint = () => {
    if (room.view === '3d') {
      const glCanvas = document.querySelector('#cad3DViewport canvas') as HTMLCanvasElement | null;
      if (!glCanvas) return;
      const link = document.createElement('a');
      link.download = 'SoundDesk_Venue_3D_Acoustics.png';
      link.href = glCanvas.toDataURL('image/png');
      link.click();
      return;
    }
    const cv = room.view === 'plan' ? floorCanvasRef.current : elevCanvasRef.current;
    if (!cv) return;
    const link = document.createElement('a');
    link.download = `SoundDesk_Venue_Acoustics_${room.view}.png`;
    link.href = cv.toDataURL('image/png');
    link.click();
  };

  // Acoustic panel count & coaching advice
  const wallPanelsCount = Math.max(4, Math.ceil((analysis.Lm * analysis.Wm) / 140) * 2);
  const advice: { cls: string; head: string; tag: string; desc: string }[] = [];

  if (analysis.autoReason) {
    advice.push({
      cls: 'cb-row--boost',
      head: `System Selection: ${analysis.paSpecs.name}`,
      tag: 'RECOMMENDED PA',
      desc: analysis.autoReason
    });
  }
  advice.push({
    cls: analysis.coverage.percent >= 75 ? 'cb-row--boost' : 'cb-row--cut',
    head: `Audience Coverage: ${analysis.coverage.percent}% within ±${(analysis.coverage.toleranceDb / 2).toFixed(1)} dB`,
    tag: `${analysis.coverage.spreadDb} dB P10–P90`,
    desc: analysis.coverage.percent >= 75
      ? `Coverage is reasonably even across ${analysis.coverage.sampleCount} audience samples. Rear-to-front change is ${analysis.coverage.frontToBackDb.toFixed(1)} dB; verify on site at ear height.`
      : `Coverage is uneven. Try a wider horn, move/aim the mains, or use a properly delayed fill. The rear-to-front change is ${analysis.coverage.frontToBackDb.toFixed(1)} dB.`
  });
  advice.push({
    cls: 'cb-row--hpf',
    head: `India Site Boundary Reference: ${analysis.boundaryLimitDbA} dB(A) Leq`,
    tag: `${INDIA_NOISE_LIMITS[analysis.noiseZone].label} · ${analysis.eventPeriod}`,
    desc: 'CPCB ambient limits apply at the area boundary, not as an indoor audience target. Confirm the locally declared zone, permissions and state/local restrictions before the event.'
  });
  if (analysis.crowd === 0) {
    advice.push({
      cls: 'cb-row--hpf',
      head: `Empty Soundcheck Trap (${analysis.rt1k}s Reverb!)`,
      tag: 'SOUNDCHECK RULE',
      desc:
        tier === 'beginner'
          ? 'An empty church always sounds echoey and loud. Don’t add reverb during rehearsal—people absorb sound like big sponges when the service starts!'
          : `With 0% occupancy, 1kHz–4kHz RT60 jumps because clothing Sabins are missing. Cut ~2 dB around ${analysis.modes.W2} Hz tentatively, then re-check once 50%+ congregation arrives.`
    });
  }
  if (analysis.environment === 'outdoor' || analysis.environment === 'semiopen') {
    advice.push({
      cls: 'cb-row--boost',
      head: analysis.environment === 'outdoor' ? 'Open-Air Deployment' : 'Open-Sided / Pandal Deployment',
      tag: 'WIND + WEATHER',
      desc: 'Prioritize mechanical safety, weather protection, generator isolation, wind-aware aiming and boundary spill. Do not treat the canopy as a predictable enclosed room; measure after deployment.'
    });
  } else {
    advice.push({
      cls: analysis.rt1k > analysis.rtTarget[1] ? 'cb-row--cut' : 'cb-row--boost',
      head: `Wall & Ceiling Treatment (${wallPanelsCount} Panels)`,
      tag: analysis.mat.label.split('+')[0].trim(),
      desc:
        tier === 'beginner'
          ? `Mount ${wallPanelsCount} fabric rockwool panels (2-inch thick) at ear/speaker height along the left and right walls marked A1 on the blueprint, plus panels on the back wall facing the stage.`
          : `Install ${wallPanelsCount} × (2ft × 4ft × 2–4") 45 kg/m³ mineral wool panels at A1/A2 side mirror points + back-wall broadband absorption. Add corner Superchunk bass traps to tame ${analysis.modes.L1}/${analysis.modes.W1}/${analysis.modes.H1} Hz standing waves.`
    });
  }
  advice.push({
    cls: analysis.subMode === 'lr' ? 'cb-row--cut' : 'cb-row--hpf',
    head: 'DSP Crossover & Room EQ Warning',
    tag: analysis.environment === 'indoor' ? `${analysis.modes.W1}–${analysis.modes.H1} Hz` : 'VERIFY ON SITE',
    desc:
      analysis.environment !== 'indoor'
        ? 'Do not pre-EQ calculated indoor room modes. Load the loudspeaker manufacturer preset, align mains/subs with measurements, then check wind, ground reflection, canopy reflection and boundary spill across the audience area.'
        : analysis.subMode === 'none'
        ? 'The mains provide the low-frequency coverage. Use the cabinet manufacturer’s full-range preset.'
        : tier === 'pro'
        ? `High-pass PA tops @ 85–95 Hz (24 dB/oct LR). Check axial mode buildup at ${analysis.modes.W1} Hz / ${analysis.modes.W2} Hz (${analysis.modes.H1} Hz ceiling bounce). ${analysis.subMode === 'lr' ? 'L/R subs produce spatial comb nulls at ~70 Hz—switch to Center Mono Cluster.' : 'Mono Center / Cardioid sub eliminates lateral Power Alley lobes.'}`
        : analysis.subMode === 'lr'
          ? 'Drag either sub to change pair spacing. The amber 70 Hz contours show the resulting lobes. Move the FOH desk to compare candidate listening positions.'
          : `Set crossover at 90 Hz between Tops & Sub. Expect natural room boominess near ${analysis.modes.W2} Hz or ${analysis.modes.H2} Hz—use a narrow cut (−3 dB) if bass sounds muddy.`
  });

  const bassAtFoh = analysis.bassSources.length ? bassLevelDb(analysis.bassSources, listener.xM, listener.yM) : null;
  const subCol = analysis.subMode === 'lr' ? '#FF556E' : '#1CE8B5';
  const addSpeaker = (role: 'monitor' | 'fill' | 'sub') => {
    const id = crypto.randomUUID();
    const offset = (room.extraSpeakers.length % 5 - 2) * Math.min(0.8, analysis.Wm / 8);
    updateRoom({ extraSpeakers: [...room.extraSpeakers, { id, role, model: '', xM: analysis.Wm / 2 + offset, yM: role === 'monitor' ? analysis.stageM * 0.5 : analysis.stageM }] });
  };

  return (
    <div className="cad-workspace">
      {/* Left Sidebar: Dimensions, Materials, PA Topology & Live Auralizer */}
      <div className="cad-controls">
        <div className="ms-box">
          <div className="ms-box__hdr">
            <span className="ms-box__title">India Venue Scenarios</span>
            <div className="cad-view-tabs">
              {(['ft', 'm'] as RoomUnit[]).map((u) => (
                <button
                  key={u}
                  className={`cad-view-btn${room.unit === u ? ' active' : ''}`}
                  data-unit={u}
                  onClick={() => updateRoom({ unit: u })}
                >
                  {u === 'ft' ? 'FEET (ft)' : 'METERS (m)'}
                </button>
              ))}
            </div>
          </div>
          <div className="ms-box__body">
            <div className="cad-preset-row">
              {(Object.keys(ROOM_PRESETS) as Array<keyof typeof ROOM_PRESETS>).map((key) => {
                const p = ROOM_PRESETS[key];
                return (
                  <button
                    key={key}
                    className={`cad-preset-btn${room.activePreset === key ? ' active' : ''}`}
                    data-rpreset={key}
                    onClick={() => applyRoomPreset(key)}
                  >
                    {p.name}
                    <br />
                    <span style={{ opacity: 0.7 }}>{p.subtitle}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="ms-box">
          <div className="ms-box__hdr">
            <span className="ms-box__title">Use, Audience &amp; India Limits</span>
            <span className="ms-box__sub">All values remain editable</span>
          </div>
          <div className="ms-box__body cad-tuning-grid">
            <div className="cad-field">
              <label htmlFor="cadProgram">Programme Priority</label>
              <select id="cadProgram" value={room.program} onChange={(e) => updateRoom({ program: e.target.value as ProgramMode, activePreset: null })}>
                {(Object.entries(PROGRAM_TARGETS) as [ProgramMode, (typeof PROGRAM_TARGETS)[ProgramMode]][]).map(([key, value]) => (
                  <option key={key} value={key}>{value.label} · RT {value.rt[0]}–{value.rt[1]}s</option>
                ))}
              </select>
            </div>
            <div className="cad-field">
              <label htmlFor="cadEnvironment">Venue Boundary</label>
              <select id="cadEnvironment" value={room.environment} onChange={(e) => updateRoom({ environment: e.target.value as VenueEnvironment, activePreset: null })}>
                <option value="indoor">Fully Enclosed Indoor</option>
                <option value="semiopen">Open-Sided / Pandal / Shamiana</option>
                <option value="outdoor">Outdoor / Open Ground</option>
              </select>
            </div>
            <div className="cad-field">
              <label htmlFor="cadAudience">Audience Layout</label>
              <select id="cadAudience" value={room.audienceLayout} onChange={(e) => updateRoom({ audienceLayout: e.target.value as AudienceLayout, activePreset: null })}>
                <option value="seated">Seated Rows</option>
                <option value="standing">Standing Crowd</option>
                <option value="mixed">Mixed Seating + Standing</option>
              </select>
            </div>
            <div className="cad-field">
              <label htmlFor="cadNoiseZone">CPCB Area / Zone</label>
              <select id="cadNoiseZone" value={room.noiseZone} onChange={(e) => updateRoom({ noiseZone: e.target.value as NoiseZone, activePreset: null })}>
                {(Object.entries(INDIA_NOISE_LIMITS) as [NoiseZone, (typeof INDIA_NOISE_LIMITS)[NoiseZone]][]).map(([key, value]) => (
                  <option key={key} value={key}>{value.label}</option>
                ))}
              </select>
            </div>
            <div className="cad-field">
              <label htmlFor="cadEventPeriod">Event Period</label>
              <select id="cadEventPeriod" value={room.eventPeriod} onChange={(e) => updateRoom({ eventPeriod: e.target.value as EventPeriod, activePreset: null })}>
                <option value="day">Day · 06:00–22:00</option>
                <option value="night">Night · 22:00–06:00</option>
              </select>
            </div>
            <div className="cad-field cad-range-field">
              <label htmlFor="cadCrowd">Expected Occupancy <output>{Math.round(room.crowd * 100)}%</output></label>
              <input id="cadCrowd" type="range" min="0" max="1" step="0.1" value={room.crowd} onChange={(e) => updateRoom({ crowd: Number(e.target.value) })} />
            </div>
          </div>
        </div>

        <div className="ms-box">
          <div className="ms-box__hdr">
            <span className="ms-box__title">Architectural Dimensions</span>
            <span className="ms-box__sub" id="cadUnitLbl">{room.unit}</span>
          </div>
          <div className="ms-box__body">
            <div className="cad-dim-grid">
              <div className="cad-field">
                <label htmlFor="cadLen">Room Length</label>
                <input
                  type="number"
                  id="cadLen"
                  value={dimDisplay(room.lenFt)}
                  min={room.unit === 'm' ? 4.5 : 15}
                  max={room.unit === 'm' ? 80 : 250}
                  step={room.unit === 'm' ? 0.5 : 1}
                  onChange={(e) => setDimFromInput('lenFt', parseFloat(e.target.value))}
                />
              </div>
              <div className="cad-field">
                <label htmlFor="cadWid">Room Width</label>
                <input
                  type="number"
                  id="cadWid"
                  value={dimDisplay(room.widFt)}
                  min={room.unit === 'm' ? 3.5 : 12}
                  max={room.unit === 'm' ? 55 : 180}
                  step={room.unit === 'm' ? 0.5 : 1}
                  onChange={(e) => setDimFromInput('widFt', parseFloat(e.target.value))}
                />
              </div>
              <div className="cad-field">
                <label htmlFor="cadHei">Ceiling Height</label>
                <input
                  type="number"
                  id="cadHei"
                  value={dimDisplay(room.heiFt)}
                  min={room.unit === 'm' ? 2.4 : 8}
                  max={room.unit === 'm' ? 20 : 60}
                  step={0.5}
                  onChange={(e) => setDimFromInput('heiFt', parseFloat(e.target.value))}
                />
              </div>
              <div className="cad-field">
                <label htmlFor="cadStage">Stage Depth</label>
                <input
                  type="number"
                  id="cadStage"
                  value={dimDisplay(room.stageFt)}
                  min={room.unit === 'm' ? 1.5 : 4}
                  max={room.unit === 'm' ? 15 : 45}
                  step={room.unit === 'm' ? 0.5 : 1}
                  onChange={(e) => setDimFromInput('stageFt', parseFloat(e.target.value))}
                />
              </div>
            </div>

            <div className="cad-field" style={{ marginTop: '10px' }}>
              <label htmlFor="cadShape">Hall Geometry</label>
              <select
                id="cadShape"
                value={room.shape}
                onChange={(e) => updateRoom({ shape: e.target.value as RoomShape, activePreset: null })}
              >
                <option value="rect">Rectangular Hall / Pandal</option>
                <option value="fan">Wide / Fan-Shaped Hall</option>
                <option value="narrow">Long Narrow Hall</option>
                <option value="balcony">Hall with Rear Balcony</option>
              </select>
            </div>

            <div className="cad-field" style={{ marginTop: '10px' }}>
              <label htmlFor="cadMaterial">Walls &amp; Surface Material</label>
              <select
                id="cadMaterial"
                value={room.material}
                onChange={(e) => updateRoom({ material: e.target.value as WallMaterial, activePreset: null })}
              >
                <option value="bare">Bare Plaster / Tile Floor / Glass (Reflective)</option>
                <option value="partial">Painted Brick + Stage Drape + Carpet Aisle</option>
                <option value="wood">Wood Paneling + Cushioned Chairs</option>
                <option value="treated">Acoustically Treated (Panels + Bass Traps)</option>
                <option value="fabric">Fabric Pandal / Tin Canopy + Open Sides</option>
              </select>
            </div>

          </div>
        </div>

        <div className="ms-box">
          <div className="ms-box__hdr"><span className="ms-box__title">Building Structure <Info label="building structure">Add a regular grid of ceiling beams and side column pairs to the 2D drawings. The grid is evenly spaced and does not calculate acoustic shadows, structural loads or sound transmission to neighboring floors.</Info></span></div>
          <div className="ms-box__body cad-tuning-grid">
            <div className="cad-dim-grid">
              <div className="cad-field"><label htmlFor="cadFloor">Floor number</label><input id="cadFloor" type="number" min="0" max="100" value={room.floorNumber} onChange={e => updateRoom({ floorNumber: Math.max(0, Math.min(100, Number(e.target.value) || 0)), activePreset: null })}/></div>
              <div className="cad-field"><label htmlFor="cadBeams">Ceiling beams</label><input id="cadBeams" type="number" min="0" max="20" value={room.beamCount} onChange={e => updateRoom({ beamCount: Math.max(0, Math.min(20, Math.floor(Number(e.target.value) || 0))), activePreset: null })}/></div>
              <div className="cad-field"><label htmlFor="cadBeamDepth">Beam drop ({room.unit})</label><input id="cadBeamDepth" type="number" min="0" step="0.1" value={dimDisplay(room.beamDepthM / FT_TO_M)} onChange={e => updateRoom({ beamDepthM: Math.max(0, Math.min(analysis.Hm - 0.5, Number(e.target.value) * (room.unit === 'm' ? 1 : FT_TO_M))), activePreset: null })}/></div>
              <div className="cad-field"><label htmlFor="cadColumns">Side column pairs</label><input id="cadColumns" type="number" min="0" max="20" value={room.columnPairs} onChange={e => updateRoom({ columnPairs: Math.max(0, Math.min(20, Math.floor(Number(e.target.value) || 0))), activePreset: null })}/></div>
              <div className="cad-field"><label htmlFor="cadColumnInset">Column inset ({room.unit})</label><input id="cadColumnInset" type="number" min="0" step="0.1" value={dimDisplay(room.columnInsetM / FT_TO_M)} onChange={e => updateRoom({ columnInsetM: Math.max(0, Math.min(analysis.Wm / 2 - 0.1, Number(e.target.value) * (room.unit === 'm' ? 1 : FT_TO_M))), activePreset: null })}/></div>
            </div>
            <p className="cad-inventory__note">Evenly spaced sketch: dashed lines are beams and gold squares are columns. Side elevation shows beam drop. Coverage and RT estimates do not include obstruction or transmission effects.</p>
            {room.floorNumber > 0 && <p className="cad-inventory__note">Floor {room.floorNumber}: check building permission, speaker mounting, floor loading and sound transfer to neighboring units with the building manager and qualified professionals.</p>}
          </div>
        </div>

        <div className="ms-box">
          <div className="ms-box__hdr">
            <span className="ms-box__title" style={{ color: 'var(--ms-mint)' }}>Speaker &amp; Sub Architecture</span>
            {analysis.hasManualEdits && (
              <button className="btn btn--ghost btn--sm" style={{ padding: '3px 8px', fontSize: '0.68rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }} onClick={resetRoomManual}>
                <RotateCcw size={12} /> Reset Auto
              </button>
            )}
          </div>
          <div className="ms-box__body">
            <div className="cad-field">
              <label htmlFor="cadPaType">Main PA System</label>
              <select
                id="cadPaType"
                value={room.paType}
                onChange={(e) => updateRoom({ paType: e.target.value as PaTopology })}
              >
                <option value="auto">Auto-Recommend for Room Depth</option>
                <option value="lr">Point-Source L/R Mains Only</option>
                <option value="delay">Mains L/R + Delayed Fill Pair</option>
                <option value="column">Line-Source Column Arrays (Anti-Reverb)</option>
                <option value="linearray">Flown Line Array System (Long Throw)</option>
              </select>
            </div>

            <div className="cad-field" style={{ marginTop: '10px' }}>
              <label htmlFor="cadSubMode">Subwoofer Placement</label>
              <select
                id="cadSubMode"
                value={room.subMode}
                onChange={(e) => updateRoom({ subMode: e.target.value as SubPlacement })}
              >
                <option value="center">Center Mono Cluster (No Power Alley)</option>
                <option value="lr">L/R Under Mains (See Comb-Filtering!)</option>
                <option value="cardioid">Cardioid Center Stack (Rear Cancellation)</option>
                <option value="none">No Subwoofers (Full-Range Tops)</option>
              </select>
            </div>

            <div className="cad-dim-grid" style={{ marginTop: '10px' }}>
              <div className="cad-field">
                <label htmlFor="cadHorizontalCoverage">Horizontal Beam</label>
                <select
                  id="cadHorizontalCoverage"
                  value={room.horizontalCoverageDeg}
                  onChange={(e) => updateRoom({ horizontalCoverageDeg: Number(e.target.value), activePreset: null })}
                >
                  {[60, 75, 90, 100, 110, 120].map((degrees) => <option key={degrees} value={degrees}>{degrees}° nominal</option>)}
                </select>
              </div>
              <div className="cad-field">
                <label htmlFor="cadVerticalCoverage">Vertical Beam</label>
                <select
                  id="cadVerticalCoverage"
                  value={room.verticalCoverageDeg}
                  onChange={(e) => updateRoom({ verticalCoverageDeg: Number(e.target.value), activePreset: null })}
                >
                  {[20, 30, 40, 50, 60, 70].map((degrees) => <option key={degrees} value={degrees}>{degrees}° nominal</option>)}
                </select>
              </div>
              <div className="cad-field">
                <label htmlFor="cadCoverageTolerance">Coverage Window</label>
                <select
                  id="cadCoverageTolerance"
                  value={room.coverageToleranceDb}
                  onChange={(e) => updateRoom({ coverageToleranceDb: Number(e.target.value), activePreset: null })}
                >
                  <option value={3}>Tight · ±1.5 dB</option>
                  <option value={6}>Standard · ±3 dB</option>
                  <option value={9}>Loose · ±4.5 dB</option>
                </select>
              </div>
            </div>

            <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid var(--ms-border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span className="ms-box__title" style={{ fontSize: '0.68rem', color: 'var(--ms-gold)', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <Headphones size={13} /> Auralize Venue
                </span>
                <select
                  value={auralSource}
                  onChange={(e) => setAuralSource(e.target.value as 'vocal' | 'acoustic' | 'snare' | 'bass')}
                  style={{
                    background: 'var(--ms-bay)',
                    color: '#F8FAFC',
                    border: '1px solid var(--ms-border)',
                    borderRadius: '4px',
                    fontSize: '0.7rem',
                    padding: '2px 6px'
                  }}
                >
                  <option value="vocal">Vocal</option>
                  <option value="acoustic">Guitar</option>
                  <option value="snare">Snare</option><option value="bass">Bass guitar</option>
                </select>
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <button
                  className={`play-fab${auralPlaying ? ' playing' : ''}`}
                  style={{ flex: 1, justifyContent: 'center', padding: '7px 10px', fontSize: '0.72rem' }}
                  onClick={toggleAuralizer}
                >
                  {auralPlaying ? <><Square size={12} fill="currentColor" /> Stop Audio</> : <><Headphones size={13} /> Audition Room</>}
                </button>
                <button
                  className="btn btn--outline btn--sm"
                  style={{ fontSize: '0.68rem', padding: '5px 8px' }}
                  onClick={toggleDryCompare}
                >
                  {auralDryCompare ? 'Return to FOH' : 'Dry Treated'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Workspace: CAD / 3D Viewport + Telemetry + Coordinates + Prescription */}
      <div>
        <div className="cad-canvas-shell">
          <div className="cad-viewport-hdr">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span className="ms-box__title" style={{ color: 'var(--ms-mint)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Compass size={14} /> Room Acoustics Blueprint <Info label="room acoustics blueprint">Drag the existing speaker and FOH symbols in the plan to reposition them. PA dispersion shows nominal aiming; main coverage is a relative estimate; the bass layer shows direct-field interference at 70 Hz. Side elevation shows height and tilt.</Info>
              </span>
              <div className="cad-view-tabs">
                {(
                  [
                    ['plan', '2D DRAGGABLE PLAN'],
                    ['side', 'SIDE ELEVATION'],
                    ['3d', '3D THREE.JS']
                  ] as [CadViewMode, string][]
                ).map(([v, lbl]) => (
                  <button
                    key={v}
                    className={`cad-view-btn${room.view === v ? ' active' : ''}`}
                    data-cadview={v}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                    onClick={() => updateRoom({ view: v })}
                  >
                    {v === '3d' ? <Box size={12} /> : <Layers size={12} />}
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="cad-layer-toggles">
              <label className="cad-chip-cb">
                <input
                  type="checkbox"
                  checked={room.layers.cones}
                  onChange={(e) => updateRoomLayer('cones', e.target.checked)}
                />
                PA Dispersion
              </label>
              <label className="cad-chip-cb">
                <input
                  type="checkbox"
                  checked={room.layers.spl}
                  onChange={(e) => updateRoomLayer('spl', e.target.checked)}
                />
                Main coverage
              </label>
              <label className="cad-chip-cb">
                <input
                  type="checkbox"
                  checked={room.layers.rays}
                  onChange={(e) => updateRoomLayer('rays', e.target.checked)}
                />
                Panels &amp; Rays
              </label>
              <label className="cad-chip-cb">
                <input
                  type="checkbox"
                  checked={room.layers.dims}
                  onChange={(e) => updateRoomLayer('dims', e.target.checked)}
                />
                Dimensions
              </label>
              {room.view !== 'side' && <label className="cad-chip-cb">
                <input type="checkbox" checked={room.layers.bass} onChange={e => updateRoomLayer('bass', e.target.checked)}/>
                Bass field (70 Hz)
              </label>}
              <button
                className="btn btn--outline btn--sm"
                id="cadExportBtn"
                style={{ padding: '4px 10px', fontSize: '0.7rem', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                onClick={exportBlueprint}
              >
                <Download size={12} /> Export PNG
              </button>
            </div>
          </div>

          {room.view === 'plan' && <CadFloorCanvas ref={floorCanvasRef} analysis={analysis} />}
          {room.view === 'side' && <CadElevationCanvas ref={elevCanvasRef} analysis={analysis} />}
          {room.view === '3d' && <Room3DView analysis={analysis} />}
        </div>

        <div className="cad-telemetry" id="cadTelemetry">
          <div className="cad-stat">
            <div className="cad-stat__lbl">RT60 Reverb (1 kHz)<Info label="RT60 reverb">Estimated time for mid-frequency sound to decay by 60 dB. Longer decay can make speech harder to understand. This estimate depends on room surfaces and occupancy; measure the actual venue.</Info></div>
            <div className="cad-stat__val" style={{ color: analysis.gradeColor }}>{analysis.reverbApplicable ? `${analysis.rt1k} s` : analysis.environment === 'semiopen' ? 'Open-sided' : 'Free field'}</div>
            <div className="cad-stat__note">{analysis.reverbApplicable ? `${analysis.grade} · target ${analysis.rtTarget[0]}–${analysis.rtTarget[1]}s` : `${analysis.grade} · verify on site`}</div>
          </div>
          <div className="cad-stat">
            <div className="cad-stat__lbl">Audience Coverage<Info label="audience coverage">Percentage of sampled audience positions within the selected level window around the median. Spread compares the 10th and 90th percentile levels. This is a relative estimate, not measured SPL or speech intelligibility.</Info></div>
            <div className="cad-stat__val" style={{ color: analysis.coverage.percent >= 75 ? '#1CE8B5' : analysis.coverage.percent >= 55 ? '#F2B233' : '#FF556E' }}>{analysis.coverage.percent}%</div>
            <div className="cad-stat__note">±{(analysis.coverage.toleranceDb / 2).toFixed(1)} dB · spread {analysis.coverage.spreadDb} dB</div>
          </div>
          <div className="cad-stat">
            <div className="cad-stat__lbl">Critical Dist (Dc)<Info label="critical distance">Estimated distance where direct and reverberant sound energy are equal in a diffuse room. It is not a hard limit on intelligibility or loudspeaker throw, and is unreliable outdoors.</Info></div>
            <div className="cad-stat__val" style={{ color: '#F2B233' }}>{formatCoordM(analysis.dcM, room.unit)}</div>
            <div className="cad-stat__note">Approximate indoor reference</div>
          </div>
          <div className="cad-stat">
            <div className="cad-stat__lbl">Est. Audience Capacity<Info label="audience capacity">Approximate capacity from floor area and the selected audience layout. Aisles, exits, furniture and local occupancy requirements can reduce the usable capacity.</Info></div>
            <div className="cad-stat__val" style={{ color: '#38BDF8' }}>{analysis.maxSeats}</div>
            <div className="cad-stat__note">{analysis.audienceLayout} · expected {analysis.seatedPeople}</div>
          </div>
          <div className="cad-stat">
            <div className="cad-stat__lbl">Bass Decay (125Hz)<Info label="bass decay">Estimated low-frequency decay time. Room modes and construction can make real bass decay vary greatly by frequency and position.</Info></div>
            <div className="cad-stat__val" style={{ color: analysis.rt125 > 1.8 ? '#FF556E' : '#E2E8F0' }}>
              {analysis.rt125} s
            </div>
            <div className="cad-stat__note">{analysis.environment !== 'indoor' ? 'Canopy / ground proxy' : analysis.hasModeStack ? 'Mode Overlap' : 'Balanced low decay'}</div>
          </div>
          <div className="cad-stat">
            <div className="cad-stat__lbl">Bass at FOH (70 Hz)<Info label="bass at FOH">Predicted direct-field bass level at the mixing position, relative to one modeled subwoofer at one metre. It is not an absolute sound pressure level and excludes room reflections.</Info></div>
            <div className="cad-stat__val" style={{ color: subCol }}>{bassAtFoh === null ? 'Off' : bassAtFoh.toFixed(1)+' dB'}</div>
            <div className="cad-stat__note">Relative to one sub at 1 m</div>
          </div>
          <div className="cad-stat">
            <div className="cad-stat__lbl">India Boundary Reference<Info label="India boundary reference">Indicative ambient noise limit for the selected zone and day or night period. Confirm the applicable local classification, permissions and measurement location. This is not an indoor audience SPL target.</Info></div>
            <div className="cad-stat__val" style={{ color: '#F2B233' }}>{analysis.boundaryLimitDbA} dB(A)</div>
            <div className="cad-stat__note">{analysis.noiseZone} · {analysis.eventPeriod} Leq</div>
          </div>
        </div>

        <section className="ms-box cad-inventory">
          <div className="ms-box__hdr"><div><span className="ms-box__title">Place Additional Speakers</span><p className="cad-inventory__intro">Add a cabinet, then drag its coloured marker on the 2D plan.</p></div></div>
          <div className="ms-box__body">
            <div className="cad-layer-toggles">
              <button className="btn btn--outline btn--sm" onClick={() => addSpeaker('monitor')}>+ Stage monitor</button>
              <button className="btn btn--outline btn--sm" onClick={() => addSpeaker('fill')}>+ Audience fill</button>
              <button className="btn btn--outline btn--sm" onClick={() => addSpeaker('sub')}>+ Subwoofer</button>
            </div>
            <p className="cad-inventory__note">Fills contribute to the approximate main coverage; subs contribute to the 70 Hz bass map. Monitors are shown for stage planning and are excluded from audience coverage. Added speakers appear in the 2D plan; manufacturer data, aiming and delay are not yet modeled.</p>
            <div className="cad-inventory__list">{room.extraSpeakers.map((speaker, index) => <div className="cad-equipment" key={speaker.id}>
              <div className="cad-equipment__head"><strong>{speaker.role === 'monitor' ? 'MON' : speaker.role === 'fill' ? 'FILL' : 'SUB'} {index + 1}</strong><button className="btn btn--ghost btn--sm" onClick={() => updateRoom({ extraSpeakers: room.extraSpeakers.filter(s => s.id !== speaker.id) })}>Remove</button></div>
              <div className="cad-equipment__fields">
                <label>Brand / model<input value={speaker.model} placeholder="Enter model" onChange={e => updateRoom({ extraSpeakers: room.extraSpeakers.map(s => s.id === speaker.id ? { ...s, model: e.target.value } : s) })} /></label>
                <label>Across room ({room.unit})<input type="number" min="0" step="0.1" value={dimDisplay(speaker.xM / FT_TO_M)} onChange={e => { const value = Number(e.target.value) * (room.unit === 'm' ? 1 : FT_TO_M); updateRoom({ extraSpeakers: room.extraSpeakers.map(s => s.id === speaker.id ? { ...s, xM: Math.max(0, Math.min(analysis.Wm, value)) } : s) }); }} /></label>
                <label>From stage wall ({room.unit})<input type="number" min="0" step="0.1" value={dimDisplay(speaker.yM / FT_TO_M)} onChange={e => { const value = Number(e.target.value) * (room.unit === 'm' ? 1 : FT_TO_M); updateRoom({ extraSpeakers: room.extraSpeakers.map(s => s.id === speaker.id ? { ...s, yM: Math.max(0, Math.min(analysis.Lm, value)) } : s) }); }} /></label>
              </div>
            </div>)}</div>
          </div>
        </section>
        <SystemInventory />

        <div className="cad-specs-grid">
          <div className="ms-box">
            <div className="ms-box__hdr">
              <span className="ms-box__title">Suggested Speaker Placement &amp; Delay <Info label="speaker placement and delay">X is across the room, Y is distance from the stage wall, and Z is height. Pan and tilt are suggested aiming angles. Delay values are starting estimates; measure arrivals and verify the system on site.</Info></span>
              <span className="ms-box__sub" id="cadSysTag">
                {analysis.paSpecs.name.toUpperCase()} · {analysis.hasManualEdits ? 'CUSTOM DRAG' : 'AUTO'}
              </span>
            </div>
            <div className="ms-box__body" style={{ padding: '10px 14px', overflowX: 'auto' }}>
              <table className="spec-table" id="cadSpeakerTable">
                <thead>
                  <tr>
                    <th style={{ whiteSpace: 'nowrap' }}>Unit</th>
                    <th style={{ whiteSpace: 'nowrap' }}>Stage / Height</th>
                    <th style={{ whiteSpace: 'nowrap' }}>Pan / Tilt</th>
                    <th style={{ whiteSpace: 'nowrap' }}>Delay</th>
                  </tr>
                </thead>
                <tbody>
                  {[...analysis.speakers, ...analysis.subs].map((b) => (
                    <tr key={b.id}>
                      <td>
                        <strong style={{ color: '#F8FAFC' }}>{b.id}</strong>
                        <br />
                        <span style={{ fontSize: '0.7rem', color: 'var(--ms-sub)' }}>{b.role}</span>
                      </td>
                      <td className="mono">
                        X: {formatCoordM(b.xM, room.unit)}
                        {b.x2M !== undefined ? ` & ${formatCoordM(b.x2M, room.unit)}` : ''}
                        <br />
                        Y: {formatCoordM(b.yM, room.unit)} · Z: {formatCoordM(b.zM, room.unit)}
                      </td>
                      <td className="mono">
                        {b.panDeg}
                        <br />
                        {b.tiltDeg}
                      </td>
                      <td className="mono" style={{ color: b.delayMs > 0 ? '#38BDF8' : 'var(--ms-mint)' }}>
                        {b.delayMs.toFixed(1)} ms
                        <div style={{ fontSize: '0.66rem', color: 'var(--ms-muted)', fontFamily: 'var(--font-body)' }}>
                          {b.note}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="ms-box">
            <div className="ms-box__hdr">
              <span className="ms-box__title" style={{ color: 'var(--ms-mint)' }}>Acoustic Treatment &amp; DSP Fixes <Info label="acoustic treatment and DSP">These are planning suggestions derived from the simplified room model. Test changes by listening and measurement; the calculated room modes do not automatically require EQ cuts.</Info></span>
              <span className="ms-box__sub" id="cadRoomModesLbl">
                {analysis.environment === 'indoor' ? `MODES: ${analysis.modes.L1}Hz (L) · ${analysis.modes.W1}Hz (W) · ${analysis.modes.H1}Hz (H)` : 'OPEN-AIR: INDOOR MODES NOT PREDICTIVE'}
              </span>
            </div>
            <div className="ms-box__body" id="cadTreatmentPlan">
              <div className="cut-boost-list">
                {advice.map((item, idx) => (
                  <div key={idx} className={`cb-row ${item.cls}`}>
                    <div className="cb-row__top">
                      <span className="cb-row__freq">{item.head}</span>
                      <span className="cb-row__action">{item.tag}</span>
                    </div>
                    <div className="cb-row__desc">{item.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        <details className="cad-basis">
          <summary>Planning basis, India references &amp; limitations</summary>
          <p>
            This is a first-pass educational model, not a stamped EASE design or legal compliance report. Coverage uses a grid of audience samples and nominal loudspeaker dispersion; manufacturer balloon data, measured background noise, STI and on-site verification are still required.
          </p>
          <div>
            <a href="https://www.services.bis.gov.in/tmp/SR2526.pdf" target="_blank" rel="noreferrer">BIS IS 2526 preview ↗</a>
            <a href="https://cpcb.nic.in/displaypdf.php?id=Tm9pc2UtU3RhbmRhcmRzL25vaXNlX3J1bGVzXzIwMDAucGRm" target="_blank" rel="noreferrer">CPCB Noise Rules ↗</a>
            <a href="https://www.indembassy-tokyo.gov.in/public_files/assets/pdf/ANNEXURE-3_IPWE_DBR%20_INDIA%20PAVILION%2C%20WORLD%20EXPO%202025.pdf" target="_blank" rel="noreferrer">India Pavilion acoustic design basis ↗</a>
          </div>
        </details>
      </div>
    </div>
  );
}
