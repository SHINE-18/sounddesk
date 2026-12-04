import { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Maximize2,
  Power,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CONTROL_RANGES,
  getRoomAwareHint,
  isOutsideTypicalRange,
  type ControlRange,
  type FxBlockId,
} from '../audio/fxPresets';
import { computeRoomAcoustics } from '../acoustics/roomPhysics';
import { sharedSandboxAudio } from '../audio/sandboxEngine';
import { MixerEq } from '../components/mixing/MixerEq';
import { useT } from '../i18n';
import { useMixerStore, type MixerTrackState } from '../store/useMixerStore';
import { useStationStore } from '../store/useStationStore';

interface KnobProps {
  label: string;
  why: string;
  value: number;
  range: ControlRange;
  displayValue: string;
  onChange: (val: number) => void;
}

function RotaryKnob({ label, why, value, range, displayValue, onChange }: KnobProps) {
  const { t } = useT();
  const outside = isOutsideTypicalRange(value, range);
  const norm = Math.max(0, Math.min(1, (value - range.min) / (range.max - range.min)));
  const angle = -135 + norm * 270;

  const dragRef = useRef<{ startY: number; startVal: number } | null>(null);

  const handlePointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startY: e.clientY, startVal: value };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const dy = dragRef.current.startY - e.clientY;
    const span = range.max - range.min;
    const raw = dragRef.current.startVal + (dy / 120) * span;
    const stepped = Math.round(raw / range.step) * range.step;
    const clamped = Math.max(range.min, Math.min(range.max, Number(stepped.toFixed(2))));
    onChange(clamped);
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  return (
    <div className="rack-knob" title={`${why}\n${t('trackView.typicalZoneLabel', { min: range.typicalMin, max: range.typicalMax, unit: range.unit })}`}>
      <div
        className={`rack-knob__dial${outside ? ' is-warn' : ''}`}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={range.min}
        aria-valuemax={range.max}
        aria-valuenow={value}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
            e.preventDefault();
            onChange(Math.min(range.max, Number((value + range.step).toFixed(2))));
          } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
            e.preventDefault();
            onChange(Math.max(range.min, Number((value - range.step).toFixed(2))));
          }
        }}
      >
        <div className="rack-knob__indicator" style={{ transform: `rotate(${angle}deg)` }} />
      </div>
      <div className="rack-knob__label">{label}</div>
      <div className={`rack-knob__val${outside ? ' is-warn' : ''}`}>{displayValue}</div>
    </div>
  );
}

function EqCurveGraph({
  track,
  detailed = false,
  onChangeBand,
}: {
  track: MixerTrackState;
  detailed?: boolean;
  onChangeBand: (band: 'low' | 'lowMid' | 'highMid' | 'high', gainDb: number, hz?: number) => void;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState<'low' | 'lowMid' | 'highMid' | 'high' | null>(null);
  const [hoverInfo, setHoverInfo] = useState<{ hz: string; db: string } | null>(null);

  const w = detailed ? 680 : 420;
  const h = detailed ? 270 : 150;
  const padL = detailed ? 34 : 6;
  const padR = detailed ? 14 : 6;
  const padT = detailed ? 12 : 6;
  const padB = detailed ? 24 : 6;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const freqs = [track.eq.lowHz, track.eq.lowMidHz, track.eq.highMidHz, track.eq.highHz];
  const xForFreq = (f: number) => {
    const minL = Math.log10(20);
    const maxL = Math.log10(20000);
    return padL + ((Math.log10(f) - minL) / (maxL - minL)) * plotW;
  };
  const yForDb = (db: number) => padT + ((24 - Math.max(-24, Math.min(24, db))) / 48) * plotH;

  const gains = [
    track.eq.lowGainDb,
    track.eq.lowMidGainDb,
    track.eq.highMidGainDb,
    track.eq.highGainDb,
  ];
  const keys: ('low' | 'lowMid' | 'highMid' | 'high')[] = ['low', 'lowMid', 'highMid', 'high'];

  // Sample combined bell + shelf response so Q visibly narrows/widens the bell
  const sampleCount = 96;
  const minL = Math.log10(20);
  const maxL = Math.log10(20000);
  const pathPts: [number, number][] = [];
  for (let i = 0; i <= sampleCount; i++) {
    const u = i / sampleCount;
    const f = Math.pow(10, minL + u * (maxL - minL));
    const hpfCut = f < track.eq.hpfHz ? -18 * (1 - f / Math.max(20, track.eq.hpfHz)) : 0;
    const lowShelf = track.eq.lowGainDb / (1 + Math.pow(f / Math.max(30, track.eq.lowHz * 1.4), 2));
    const highShelf = track.eq.highGainDb / (1 + Math.pow(Math.max(1000, track.eq.highHz * 0.8) / f, 2));
    const lmDist = Math.log2(f / Math.max(40, track.eq.lowMidHz)) * track.eq.lowMidQ;
    const lmBell = track.eq.lowMidGainDb * Math.exp(-(lmDist * lmDist) * 1.4);
    const hmDist = Math.log2(f / Math.max(200, track.eq.highMidHz)) * track.eq.highMidQ;
    const hmBell = track.eq.highMidGainDb * Math.exp(-(hmDist * hmDist) * 1.4);
    const totalDb = hpfCut + lowShelf + lmBell + hmBell + highShelf;
    pathPts.push([padL + u * plotW, yForDb(totalDb)]);
  }

  const pathD = pathPts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`)
    .join(' ');
  const zeroY = yForDb(0);
  const fillD = `${pathD} L ${(padL + plotW).toFixed(1)} ${zeroY.toFixed(1)} L ${padL} ${zeroY.toFixed(1)} Z`;

  const xTicks: [number, string][] = [
    [20, '20'],
    [50, '50'],
    [100, '100'],
    [200, '200'],
    [500, '500'],
    [1000, '1 k'],
    [2000, '2 k'],
    [5000, '5 k'],
    [10000, '10 k'],
    [20000, '20 k'],
  ];
  const yTicks = [24, 18, 12, 6, 0, -6, -12, -18, -24];

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${w} ${h}`}
      className="eq-rack-svg"
      onPointerMove={(e) => {
        if (!svgRef.current) return;
        const rect = svgRef.current.getBoundingClientRect();
        const relX = Math.max(0, Math.min(1, (e.clientX - rect.left - (padL / w) * rect.width) / ((plotW / w) * rect.width)));
        const relY = Math.max(0, Math.min(1, (e.clientY - rect.top - (padT / h) * rect.height) / ((plotH / h) * rect.height)));
        const hzVal = 20 * Math.pow(1000, relX);
        const dbVal = 24 - relY * 48;
        setHoverInfo({
          hz: hzVal >= 1000 ? `${(hzVal / 1000).toFixed(2)} kHz` : `${Math.round(hzVal)} Hz`,
          db: `${dbVal > 0 ? '+' : ''}${dbVal.toFixed(1)} dB`,
        });
        if (!dragging) return;
        const clampedDb = Math.max(-12, Math.min(12, Math.round(dbVal * 2) / 2));
        const clampedHz = Math.max(25, Math.min(18000, Math.round(hzVal)));
        onChangeBand(dragging, clampedDb, clampedHz);
      }}
      onPointerLeave={() => setHoverInfo(null)}
      onPointerUp={() => setDragging(null)}
    >
      {/* Alternating vertical frequency bands */}
      <rect x={xForFreq(20)} y={padT} width={xForFreq(100) - xForFreq(20)} height={plotH} fill="rgba(255,255,255,0.035)" />
      <rect x={xForFreq(1000)} y={padT} width={xForFreq(10000) - xForFreq(1000)} height={plotH} fill="rgba(255,255,255,0.035)" />

      {xTicks.map(([f, lbl]) => (
        <g key={f}>
          <line
            x1={xForFreq(f)}
            y1={padT}
            x2={xForFreq(f)}
            y2={padT + plotH}
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="1"
          />
          {detailed && (
            <text
              x={xForFreq(f)}
              y={h - 6}
              textAnchor="middle"
              fontSize="10"
              fill="#94A3B8"
              fontFamily="var(--font-mono)"
            >
              {lbl}
            </text>
          )}
        </g>
      ))}
      {yTicks.map((db) => (
        <g key={db}>
          <line
            x1={padL}
            y1={yForDb(db)}
            x2={padL + plotW}
            y2={yForDb(db)}
            stroke={db === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.08)'}
            strokeWidth="1"
          />
          {detailed && (
            <text
              x={padL - 6}
              y={yForDb(db) + 3.5}
              textAnchor="end"
              fontSize="10"
              fill="#94A3B8"
              fontFamily="var(--font-mono)"
            >
              {db > 0 ? `+${db}` : db}
            </text>
          )}
        </g>
      ))}
      <path d={fillD} fill="rgba(63, 169, 245, 0.18)" />
      <path d={pathD} fill="none" stroke="#3FA9F5" strokeWidth="2.4" />
      {freqs.map((f, i) => {
        const cx = xForFreq(f);
        const cy = yForDb(gains[i]);
        return (
          <g
            key={keys[i]}
            style={{ cursor: 'ns-resize' }}
            onPointerDown={(e) => {
              e.stopPropagation();
              setDragging(keys[i]);
            }}
          >
            <circle cx={cx} cy={cy} r={detailed ? 10 : 8} fill="#171C24" stroke="#E2E8F0" strokeWidth="1.6" />
            <text
              x={cx}
              y={cy + 3.5}
              textAnchor="middle"
              fontSize={detailed ? '10' : '9'}
              fill="#F2F4F8"
              fontFamily="var(--font-mono)"
            >
              {i + 1}
            </text>
          </g>
        );
      })}
      {detailed && hoverInfo && (
        <g>
          <rect
            x={padL + 8}
            y={padT + plotH - 24}
            width={140}
            height={18}
            rx={3}
            fill="rgba(11, 14, 20, 0.85)"
          />
          <text
            x={padL + 14}
            y={padT + plotH - 11}
            fontSize="10"
            fill="#E2E8F0"
            fontFamily="var(--font-mono)"
          >
            {hoverInfo.hz}  {hoverInfo.db}
          </text>
        </g>
      )}
    </svg>
  );
}

function CompCurveGraph({
  thresholdDb,
  ratio,
  grDb,
  bypassed,
}: {
  thresholdDb: number;
  ratio: number;
  grDb: number;
  bypassed: boolean;
}) {
  const w = 200;
  const h = 92;
  const minDb = -60;
  const toX = (db: number) => ((db - minDb) / 60) * w;
  const toY = (db: number) => ((0 - db) / 60) * h;

  const tx = toX(thresholdDb);
  const ty = toY(thresholdDb);
  const outAtZero = thresholdDb + (0 - thresholdDb) / Math.max(1, ratio);
  const endY = toY(outAtZero);

  const pathD = `M 0 ${h} L ${tx.toFixed(1)} ${ty.toFixed(1)} L ${w} ${endY.toFixed(1)}`;
  const fillD = `${pathD} L ${w} ${h} L 0 ${h} Z`;

  return (
    <div className="comp-transfer-box">
      <svg viewBox={`0 0 ${w} ${h}`} className="comp-transfer-svg">
        {[1, 2, 3, 4].map((i) => (
          <g key={i}>
            <line x1={(w / 5) * i} y1={0} x2={(w / 5) * i} y2={h} stroke="rgba(63,169,245,0.12)" strokeWidth="1" />
            <line x1={0} y1={(h / 5) * i} x2={w} y2={(h / 5) * i} stroke="rgba(63,169,245,0.12)" strokeWidth="1" />
          </g>
        ))}
        <line x1={0} y1={h} x2={w} y2={0} stroke="rgba(255,255,255,0.15)" strokeDasharray="3 3" strokeWidth="1" />
        <path d={fillD} fill="rgba(24, 138, 178, 0.28)" />
        <path d={pathD} fill="none" stroke="#2CA6D6" strokeWidth="2" />
        <circle cx={tx} cy={ty} r={3.5} fill="#E2E8F0" />
      </svg>
      <div className="comp-transfer-gr">
        <span>GR</span>
        <div className="gr-meter__track" style={{ flex: 1 }}>
          <div
            className="gr-meter__fill"
            style={{ width: `${Math.min(100, (Math.abs(grDb) / 24) * 100)}%` }}
          />
        </div>
        <span>{bypassed ? 'BYP' : `${grDb.toFixed(1)} dB`}</span>
      </div>
    </div>
  );
}

export function TrackFxPanel({ grDb }: { grDb: number }) {
  const { t } = useT();
  const tracks = useMixerStore((s) => s.tracks);
  const selectedTrackId = useMixerStore((s) => s.selectedTrackId);
  const updateTrack = useMixerStore((s) => s.updateTrack);
  const updateTrackGate = useMixerStore((s) => s.updateTrackGate);
  const updateTrackEq = useMixerStore((s) => s.updateTrackEq);
  const updateTrackComp = useMixerStore((s) => s.updateTrackComp);
  const updateTrackSends = useMixerStore((s) => s.updateTrackSends);
  const reorderTrackFx = useMixerStore((s) => s.reorderTrackFx);
  const applyStartingPoint = useMixerStore((s) => s.applyStartingPoint);
  const applyBreakItDemo = useMixerStore((s) => s.applyBreakItDemo);

  const room = useStationStore((s) => s.room);
  const roomRt60 = computeRoomAcoustics(room).rt1k;
  const [eqExpanded, setEqExpanded] = useState(false);

  const track = tracks.find((tr) => tr.id === selectedTrackId) ?? tracks[0];
  if (!track) return null;

  const roomHint = getRoomAwareHint(roomRt60, track.role, track.sends.reverb);

  const renderStripSlot = (fxId: FxBlockId, idx: number) => {
    const isFirst = idx === 0;
    const isLast = idx === track.fxOrder.length - 1;
    const bypassed =
      fxId === 'gate' ? track.gate.bypass : fxId === 'eq' ? track.eq.bypass : track.comp.bypass;

    const toggleBypass = () => {
      if (fxId === 'gate') updateTrackGate(track.id, { bypass: !track.gate.bypass });
      else if (fxId === 'eq') updateTrackEq(track.id, { bypass: !track.eq.bypass });
      else updateTrackComp(track.id, { bypass: !track.comp.bypass });
    };

    const headerColor =
      fxId === 'comp' ? '#5A8DEE' : fxId === 'eq' ? '#3CA4DF' : '#36B37E';

    return (
      <div
        key={fxId}
        className={`strip-slot${bypassed || track.chainBypass ? ' is-bypassed' : ''}`}
      >
        <div className="strip-slot__head" style={{ background: headerColor }}>
          <button
            type="button"
            className="strip-slot__power"
            aria-label={t('trackView.bypassEffect')}
            onClick={toggleBypass}
          >
            <Power size={12} aria-hidden="true" />
          </button>
          <span className="strip-slot__title">{t(`trackView.fxNames.${fxId}`)}</span>
        </div>

        <div className="strip-slot__body">
          {fxId === 'gate' && (
            <div className="rack-knob-grid">
              <RotaryKnob
                label={t('trackView.controls.gateThreshold')}
                why={t('trackView.controls.gateThresholdWhy')}
                value={track.gate.thresholdDb}
                range={CONTROL_RANGES.gateThresholdDb}
                displayValue={`${track.gate.thresholdDb} dB`}
                onChange={(v) => updateTrackGate(track.id, { thresholdDb: v })}
              />
              <RotaryKnob
                label={t('trackView.controls.gateRange')}
                why={t('trackView.controls.gateRangeWhy')}
                value={track.gate.rangeDb}
                range={CONTROL_RANGES.gateRangeDb}
                displayValue={`${track.gate.rangeDb} dB`}
                onChange={(v) => updateTrackGate(track.id, { rangeDb: v })}
              />
              <RotaryKnob
                label={t('trackView.controls.gateAttack')}
                why={t('trackView.controls.gateAttackWhy')}
                value={track.gate.attackMs}
                range={CONTROL_RANGES.gateAttackMs}
                displayValue={`${track.gate.attackMs} ms`}
                onChange={(v) => updateTrackGate(track.id, { attackMs: v })}
              />
              <RotaryKnob
                label={t('trackView.controls.gateRelease')}
                why={t('trackView.controls.gateReleaseWhy')}
                value={track.gate.releaseMs}
                range={CONTROL_RANGES.gateReleaseMs}
                displayValue={`${track.gate.releaseMs} ms`}
                onChange={(v) => updateTrackGate(track.id, { releaseMs: v })}
              />
            </div>
          )}

          {fxId === 'eq' && (
            <div className="eq-slot-wrap">
              <div
                className="eq-slot-trigger"
                role="button"
                tabIndex={0}
                title="Click to enlarge EQ"
                onClick={() => setEqExpanded(true)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setEqExpanded(true);
                  }
                }}
              >
                <EqCurveGraph
                  track={track}
                  onChangeBand={(band, gainDb) => {
                    if (band === 'low') updateTrackEq(track.id, { lowGainDb: gainDb });
                    else if (band === 'lowMid') updateTrackEq(track.id, { lowMidGainDb: gainDb });
                    else if (band === 'highMid') updateTrackEq(track.id, { highMidGainDb: gainDb });
                    else updateTrackEq(track.id, { highGainDb: gainDb });
                  }}
                />
                <span className="eq-slot-expand-badge" aria-hidden="true">
                  <Maximize2 size={11} />
                </span>
              </div>
              <div className="eq-band-rows">
                <div className="eq-band-row">
                  <span>HPF</span>
                  <input
                    type="range"
                    min={CONTROL_RANGES.eqHpfHz.min}
                    max={CONTROL_RANGES.eqHpfHz.max}
                    step={CONTROL_RANGES.eqHpfHz.step}
                    value={track.eq.hpfHz}
                    aria-label={t('trackView.controls.eqHpf')}
                    onChange={(e) => updateTrackEq(track.id, { hpfHz: Number(e.target.value) })}
                  />
                  <span>{track.eq.hpfHz} Hz</span>
                </div>
                {[
                  { id: '1 LO', val: track.eq.lowGainDb, key: 'lowGainDb' as const },
                  { id: '2 LMF', val: track.eq.lowMidGainDb, key: 'lowMidGainDb' as const },
                  { id: '3 HMF', val: track.eq.highMidGainDb, key: 'highMidGainDb' as const },
                  { id: '4 HI', val: track.eq.highGainDb, key: 'highGainDb' as const },
                ].map((b) => (
                  <div key={b.id} className="eq-band-row">
                    <span>{b.id}</span>
                    <input
                      type="range"
                      min={-12}
                      max={12}
                      step={0.5}
                      value={b.val}
                      aria-label={b.id}
                      onChange={(e) => updateTrackEq(track.id, { [b.key]: Number(e.target.value) })}
                    />
                    <span>{b.val > 0 ? `+${b.val}` : b.val} dB</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {fxId === 'comp' && (
            <>
              <CompCurveGraph
                thresholdDb={track.comp.thresholdDb}
                ratio={track.comp.ratio}
                grDb={grDb}
                bypassed={track.comp.bypass || track.chainBypass}
              />
              <div className="rack-knob-grid">
                <RotaryKnob
                  label={t('trackView.controls.compThreshold')}
                  why={t('trackView.controls.compThresholdWhy')}
                  value={track.comp.thresholdDb}
                  range={CONTROL_RANGES.compThresholdDb}
                  displayValue={`${track.comp.thresholdDb} dB`}
                  onChange={(v) => updateTrackComp(track.id, { thresholdDb: v })}
                />
                <RotaryKnob
                  label={t('trackView.controls.compRatio')}
                  why={t('trackView.controls.compRatioWhy')}
                  value={track.comp.ratio}
                  range={CONTROL_RANGES.compRatio}
                  displayValue={`${track.comp.ratio.toFixed(1)}:1`}
                  onChange={(v) => updateTrackComp(track.id, { ratio: v })}
                />
                <RotaryKnob
                  label={t('trackView.controls.compAttack')}
                  why={t('trackView.controls.compAttackWhy')}
                  value={track.comp.attackMs}
                  range={CONTROL_RANGES.compAttackMs}
                  displayValue={`${track.comp.attackMs} ms`}
                  onChange={(v) => updateTrackComp(track.id, { attackMs: v })}
                />
                <RotaryKnob
                  label={t('trackView.controls.compRelease')}
                  why={t('trackView.controls.compReleaseWhy')}
                  value={track.comp.releaseMs}
                  range={CONTROL_RANGES.compReleaseMs}
                  displayValue={`${track.comp.releaseMs} ms`}
                  onChange={(v) => updateTrackComp(track.id, { releaseMs: v })}
                />
              </div>
            </>
          )}
        </div>

        <div className="strip-slot__foot">
          <button
            type="button"
            className="strip-btn"
            disabled={isFirst}
            aria-label={t('trackView.moveUp')}
            onClick={() => reorderTrackFx(track.id, idx, idx - 1)}
          >
            <ArrowLeft size={12} aria-hidden="true" />
          </button>
          <span className="strip-slot__order">#{idx + 1}</span>
          <button
            type="button"
            className="strip-btn"
            disabled={isLast}
            aria-label={t('trackView.moveDown')}
            onClick={() => reorderTrackFx(track.id, idx, idx + 1)}
          >
            <ArrowRight size={12} aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <section className="card fx-panel" aria-label={t('trackView.fxChainTitle')}>
      <div className="fx-panel__header">
        <div>
          <h2 className="fx-panel__title">
            {track.name} — {t('trackView.fxChainTitle')}
          </h2>
          <p className="fx-panel__disclaimer">{t('trackView.startingPointsDisclaimer')}</p>
        </div>
        <div className="fx-panel__actions">
          <button
            type="button"
            className="btn btn--primary btn--sm"
            onClick={() => applyStartingPoint(track.id)}
          >
            <Sparkles size={13} aria-hidden="true" />
            {t('trackView.startingPointBtn')}
          </button>
          <button
            type="button"
            className={`btn btn--sm${track.chainBypass ? ' btn--outline' : ' btn--ghost'}`}
            onClick={() => updateTrack(track.id, { chainBypass: !track.chainBypass })}
          >
            <Power size={13} aria-hidden="true" />
            {t('trackView.chainBypass')}
          </button>
        </div>
      </div>

      {roomHint && (
        <div className={`room-hint-banner room-hint-banner--${roomHint.level}`}>
          <AlertTriangle size={15} aria-hidden="true" />
          <span>
            {t(roomHint.messageKey, {
              rt60: roomRt60.toFixed(2),
              max: Math.round(roomHint.suggestedMaxReverb * 100),
            })}
          </span>
        </div>
      )}

      <div className="break-it-bar">
        <span className="break-it-bar__label">{t('trackView.breakItTitle')}:</span>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => applyBreakItDemo(track.id, 'gate-chop')}
        >
          {t('trackView.breakIt.gateChop')}
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => applyBreakItDemo(track.id, 'over-comp')}
        >
          {t('trackView.breakIt.overComp')}
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => applyBreakItDemo(track.id, 'too-much-reverb')}
        >
          {t('trackView.breakIt.tooMuchReverb')}
        </button>
      </div>

      <div className="channel-strip-rack">
        {track.fxOrder.map((fxId, idx) => renderStripSlot(fxId, idx))}

        <div className={`strip-slot${track.chainBypass ? ' is-bypassed' : ''}`}>
          <div className="strip-slot__head" style={{ background: '#7C6CE0' }}>
            <span className="strip-slot__title">{t('trackView.fxNames.sends')}</span>
          </div>
          <div className="strip-slot__body">
            <div className="rack-knob-grid">
              <RotaryKnob
                label={t('trackView.controls.reverbSend')}
                why={t('trackView.controls.reverbSendWhy')}
                value={track.sends.reverb}
                range={CONTROL_RANGES.reverbSend}
                displayValue={`${Math.round(track.sends.reverb * 100)}%`}
                onChange={(v) => updateTrackSends(track.id, { reverb: v })}
              />
              <RotaryKnob
                label={t('trackView.controls.delaySend')}
                why={t('trackView.controls.delaySendWhy')}
                value={track.sends.delay}
                range={CONTROL_RANGES.delaySend}
                displayValue={`${Math.round(track.sends.delay * 100)}%`}
                onChange={(v) => updateTrackSends(track.id, { delay: v })}
              />
            </div>
          </div>
          <div className="strip-slot__foot">
            <span className="strip-slot__order">BUS</span>
          </div>
        </div>
      </div>

      {eqExpanded && (
        <div
          className="eq-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`${track.name} EQ`}
          onClick={() => setEqExpanded(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setEqExpanded(false);
          }}
        >
          <div className="eq-modal" onClick={(e) => e.stopPropagation()}>
            <div className="eq-modal__head">
              <strong>
                {track.name} — {t('trackView.fxNames.eq')}
              </strong>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                aria-label="Close enlarged EQ"
                onClick={() => setEqExpanded(false)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <MixerEq engine={sharedSandboxAudio} />
          </div>
        </div>
      )}
    </section>
  );
}
