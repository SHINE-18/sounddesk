import { useEffect, useRef, useState } from 'react';
import { Power, RotateCcw } from 'lucide-react';
import type { WEQ8Runtime } from 'weq8';
import type { FilterType, WEQ8Filter } from 'weq8/spec';
import 'weq8/ui';
import type { SandboxAudioEngine } from '../../audio/sandboxEngine';
import { EqEncoder } from './EqEncoder';
import '../../styles/channel-eq.css';

interface EqEditor extends HTMLElement {
  runtime?: WEQ8Runtime;
  selectedFilterIdx?: number;
  requestUpdate(): void;
}

const BAND_COLORS = ['#E09F3E', '#36B37E', '#63A8D8', '#E09F3E', '#94A3B8', '#36B37E', '#63A8D8', '#E09F3E'];

const TYPE_OPTIONS: [FilterType | 'noop', string][] = [
  ['noop', 'Off'],
  ['highpass12', 'HP 12'],
  ['highpass24', 'HP 24'],
  ['lowshelf12', 'LS 12'],
  ['lowshelf24', 'LS 24'],
  ['peaking12', 'Bell 12'],
  ['peaking24', 'Bell 24'],
  ['notch12', 'Notch 12'],
  ['notch24', 'Notch 24'],
  ['bandpass12', 'BP 12'],
  ['bandpass24', 'BP 24'],
  ['highshelf12', 'HS 12'],
  ['highshelf24', 'HS 24'],
  ['lowpass12', 'LP 12'],
  ['lowpass24', 'LP 24']
];

const hasGain = (type: FilterType | 'noop') => /^(peaking|lowshelf|highshelf)/.test(type);
const hasQ = (type: FilterType | 'noop') => /^(lowpass|highpass|bandpass|peaking|notch)/.test(type);

export function MixerEq({ engine }: { engine: SandboxAudioEngine }) {
  const mount = useRef<HTMLDivElement>(null);
  const hostRef = useRef<EqEditor | null>(null);
  const [rtRev, setRtRev] = useState(0);
  const [selected, setSelected] = useState(0);
  const [bands, setBands] = useState<WEQ8Filter[]>(() => engine.getRuntime()?.spec.map((f) => ({ ...f })) ?? []);

  useEffect(() => {
    return engine.subscribeRuntime(() => setRtRev((r) => r + 1));
  }, [engine]);

  useEffect(() => {
    const runtime = engine.getRuntime();
    if (!runtime) return;
    setBands(runtime.spec.map((f) => ({ ...f })));
    const host = document.createElement('weq8-ui') as EqEditor;
    host.runtime = runtime;
    host.selectedFilterIdx = 0;
    hostRef.current = host;
    mount.current!.append(host);

    const css = new CSSStyleSheet();
    css.replaceSync(`
      :host { color-scheme:dark; display:block; min-width:0; box-sizing:border-box; width:100%; padding:0; background:#11161c; border:1px solid #2d3b44; border-radius:7px 7px 0 0; color:#F2F4F8; overflow:hidden; }
      .filters { display:none !important; }
      .visualisation { width:100%; min-height:300px; background:linear-gradient(180deg,#101b23 0%,#0b1117 100%); border:0; overflow:hidden; }
      .filter-handle { background:#94A3B8; color:#0D0E11; font-weight:700; }
      .filter-handle.selected { background:#E09F3E; color:#0D0E11; }
      .filter-handle.bypassed { opacity:.48; }
      @media (max-width:800px) { .visualisation { min-height:225px; } }
    `);
    if (host.shadowRoot) host.shadowRoot.adoptedStyleSheets = [...host.shadowRoot.adoptedStyleSheets, css];
    const resize = new ResizeObserver(() => host.requestUpdate());
    resize.observe(host);

    const syncRows = () => {
      setBands(runtime.spec.map((f) => ({ ...f })));
    };
    syncRows();
    const unsubscribe = runtime.on('filtersChanged', syncRows);

    const graphEvent = (event: Event) => event.composedPath().filter((el): el is Element => el instanceof Element);
    let drag: { index: number; pointer: number; rect: DOMRect } | undefined;

    const markSelected = (index: number) => {
      setSelected(index);
      host.selectedFilterIdx = index;
      host.requestUpdate();
    };

    const dragStart = (event: PointerEvent) => {
      const path = graphEvent(event);
      const marker = path.find((el) => el.classList.contains('filter-handle-positioner'));
      const plot = path.find((el) => el.classList.contains('visualisation'));
      if (!marker || !plot || !event.isPrimary || event.button !== 0) return;
      const index = Number(marker.textContent?.trim()) - 1;
      if (!runtime.spec[index]) return;
      markSelected(index);
      drag = { index, pointer: event.pointerId, rect: plot.getBoundingClientRect() };
      host.setPointerCapture(event.pointerId);
      event.preventDefault();
      event.stopPropagation();
    };
    const dragMove = (event: PointerEvent) => {
      if (!drag || drag.pointer !== event.pointerId) return;
      const { index, rect } = drag;
      const x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
      const y = Math.max(0, Math.min(1, 1 - (event.clientY - rect.top) / rect.height));
      const nyquist = runtime.audioCtx.sampleRate / 2;
      runtime.setFilterFrequency(index, Math.min(20000, Math.max(20, 10 * (nyquist / 10) ** x)));
      if (/peaking|shelf/.test(runtime.spec[index].type)) runtime.setFilterGain(index, 30 * y - 15);
      else runtime.setFilterQ(index, 0.1 * 180 ** y);
    };
    const endDrag = (event?: PointerEvent) => {
      if (event && drag?.pointer !== event.pointerId) return;
      drag = undefined;
    };
    const wheel = (event: WheelEvent) => {
      const handle = graphEvent(event).find((el) => el.classList.contains('filter-handle-positioner'));
      if (!handle) return;
      const i = Number(handle.textContent?.trim()) - 1;
      if (!runtime.spec[i]) return;
      markSelected(i);
      event.preventDefault();
      runtime.setFilterQ(i, Math.max(0.1, Math.min(18, runtime.spec[i].Q * (event.deltaY < 0 ? 1.1 : 1 / 1.1))));
    };
    const addBand = (event: MouseEvent) => {
      const path = graphEvent(event);
      const plot = path.find((el) => el.classList.contains('visualisation'));
      if (!plot || path.some((el) => el.classList.contains('filter-handle-positioner'))) return;
      const i = runtime.spec.findIndex((b) => b.type === 'noop');
      if (i < 0) return;
      const r = plot.getBoundingClientRect();
      const hz = 10 * (runtime.audioCtx.sampleRate / 20) ** ((event.clientX - r.left) / r.width);
      runtime.setFilterFrequency(i, Math.max(20, Math.min(20000, hz)));
      runtime.setFilterGain(i, Math.max(-15, Math.min(15, 15 - (30 * (event.clientY - r.top)) / r.height)));
      runtime.setFilterType(i, 'peaking12');
      runtime.toggleBypass(i, false);
      markSelected(i);
    };

    host.addEventListener('wheel', wheel, { passive: false });
    host.addEventListener('pointerdown', dragStart, true);
    host.addEventListener('pointermove', dragMove);
    host.addEventListener('pointerup', endDrag);
    host.addEventListener('pointercancel', endDrag);
    host.addEventListener('lostpointercapture', endDrag);
    host.addEventListener('dblclick', addBand);
    return () => {
      resize.disconnect();
      unsubscribe();
      host.removeEventListener('pointerdown', dragStart, true);
      host.removeEventListener('pointermove', dragMove);
      host.removeEventListener('pointerup', endDrag);
      host.removeEventListener('pointercancel', endDrag);
      host.removeEventListener('lostpointercapture', endDrag);
      host.removeEventListener('wheel', wheel);
      host.removeEventListener('dblclick', addBand);
      host.runtime = undefined;
      hostRef.current = null;
      host.remove();
    };
  }, [engine, rtRev]);

  const runtime = engine.getRuntime();
  const band = bands[selected] ?? { type: 'noop', frequency: 1000, gain: 0, Q: 1, bypass: false };
  const color = BAND_COLORS[selected] ?? '#E09F3E';
  const maxHz = runtime ? Math.min(20000, Math.floor(runtime.audioCtx.sampleRate * 0.499)) : 20000;
  const active = band.type !== 'noop';

  const selectBand = (idx: number) => {
    setSelected(idx);
    const host = hostRef.current;
    if (host) {
      host.shadowRoot?.querySelectorAll('weq8-ui-filter-row')[idx]?.dispatchEvent(new Event('select'));
      host.selectedFilterIdx = bands[idx]?.type === 'noop' ? -1 : idx;
      host.requestUpdate();
    }
  };

  return (
    <section className="ms-box mixer-eq">
      <header>
        <h2>Parametric EQ</h2>
        <span>8 bands · WEQ8</span>
      </header>
      <div ref={mount} />

      <div className="mixer-knob-dock">
        <div className="mixer-band-pills" role="group" aria-label="Select parametric EQ band for rotary tuning">
          {bands.map((b, i) => {
            const isSel = i === selected;
            const label =
              b.type === 'noop'
                ? 'Off'
                : b.frequency >= 1000
                  ? `${(b.frequency / 1000).toFixed(1)}k`
                  : `${Math.round(b.frequency)}`;
            return (
              <button
                key={i}
                type="button"
                className={`mixer-band-pill${isSel ? ' active' : ''}${b.bypass || b.type === 'noop' ? ' muted' : ''}`}
                style={{ '--band-col': BAND_COLORS[i] } as React.CSSProperties}
                aria-pressed={isSel}
                aria-label={`Select band ${i + 1}, ${b.type === 'noop' ? 'off' : `${label} hertz`}`}
                title={b.type === 'noop' ? `Band ${i + 1} is off` : `Band ${i + 1}: ${label} Hz`}
                onClick={() => selectBand(i)}
              >
                <span className="mixer-band-pill__num">{i + 1}</span>
                <span className="mixer-band-pill__hz">{label}</span>
              </button>
            );
          })}
        </div>

        <div className="peq-controls mixer-knob-controls">
          <div className="mixer-knob-bandmeta">
            <span className="mixer-knob-bandmeta__lbl">Band {selected + 1}</span>
            <div className="mixer-knob-bandmeta__btns">
              <select
                aria-label={`Selected band ${selected + 1} filter shape`}
                className="mixer-knob-select"
                value={band.type}
                onChange={(e) => {
                  runtime?.setFilterType(selected, e.target.value as FilterType | 'noop');
                  if (e.target.value !== 'noop') runtime?.toggleBypass(selected, false);
                }}
              >
                {TYPE_OPTIONS.map(([val, lbl]) => (
                  <option key={val} value={val}>
                    {lbl}
                  </option>
                ))}
              </select>
              {active && (
                <button
                  type="button"
                  className={`btn btn--sm ${band.bypass ? 'btn--outline' : 'btn--ghost'}`}
                  title={band.bypass ? 'Enable band' : 'Bypass band'}
                  aria-pressed={!band.bypass}
                  onClick={() => runtime?.toggleBypass(selected, !band.bypass)}
                >
                  <Power size={13} color={band.bypass ? 'var(--muted)' : 'var(--accent)'} />
                </button>
              )}
            </div>
          </div>

          {!active ? (
            <div className="mixer-knob-empty">
              <span>Band {selected + 1} is off.</span>
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={() => {
                  runtime?.setFilterType(selected, 'peaking12');
                  runtime?.toggleBypass(selected, false);
                }}
              >
                Enable Bell Filter
              </button>
            </div>
          ) : (
            <>
              <EqEncoder
                label="Frequency"
                unit="Hz"
                color={color}
                value={Math.round(band.frequency)}
                min={20}
                max={maxHz}
                step={1}
                logarithmic
                change={(hz) => runtime?.setFilterFrequency(selected, hz)}
              />
              {hasGain(band.type) && (
                <>
                  <EqEncoder
                    label="Gain"
                    unit="dB"
                    color={color}
                    value={Number(band.gain.toFixed(1))}
                    min={-15}
                    max={15}
                    step={0.1}
                    change={(db) => runtime?.setFilterGain(selected, db)}
                  />
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    title="Reset gain to 0.0 dB"
                    onClick={() => runtime?.setFilterGain(selected, 0)}
                  >
                    <RotateCcw size={12} /> 0 dB
                  </button>
                </>
              )}
              {hasQ(band.type) && (
                <EqEncoder
                  label="Q Width"
                  unit=""
                  color={color}
                  value={Number(band.Q.toFixed(2))}
                  min={0.1}
                  max={18}
                  step={0.05}
                  logarithmic
                  change={(q) => runtime?.setFilterQ(selected, q)}
                />
              )}
            </>
          )}
        </div>
      </div>

      <p>Drag graph nodes or dial the rotary encoders below for surgical Hz, dB, and Q tuning. Double-click the plot to add a band.</p>
    </section>
  );
}
