import { TrackWave, TrackSpectrum } from './TrackDisplay';
import { useRef, useState, useEffect } from 'react';
import { Headphones, VolumeX, Upload } from 'lucide-react';
import { multitrackAudio } from '../audio-engine/multitrackEngine';
import { useT } from '../i18n';
import { useMixerStore } from '../store/useMixerStore';

export function TrackView({ onSeek }: { onSeek: (sec: number) => void }) {
  const { t } = useT();
  const tracks = useMixerStore((s) => s.tracks);
  const selectedTrackId = useMixerStore((s) => s.selectedTrackId);
  const playheadSec = useMixerStore((s) => s.playheadSec);
  const zoom = useMixerStore((s) => s.zoomPxPerSec);
  const viewport=useRef<HTMLDivElement>(null);
  const [available,setAvailable]=useState(0);
  useEffect(()=>{
    const element=viewport.current!;
    const observer=new ResizeObserver(()=>{
      setAvailable(element.clientWidth-element.querySelector('.track-view__header-col')!.clientWidth-2);
    });
    observer.observe(element);
    return ()=>observer.disconnect();
  },[]);
  const zoomPxPerSec=zoom*Math.max(1,available/(12*48));
  const loopEnabled = useMixerStore((s) => s.loopEnabled);
  const loopStartSec = useMixerStore((s) => s.loopStartSec);
  const loopEndSec = useMixerStore((s) => s.loopEndSec);
  const setSelectedTrackId = useMixerStore((s) => s.setSelectedTrackId);
  const updateTrack = useMixerStore((s) => s.updateTrack);
  const updateTrackClip = useMixerStore((s) => s.updateTrackClip);

  const dragRef = useRef<{
    trackId: string;
    mode: 'move' | 'trim';
    startX: number;
    origStart: number;
    origDur: number;
  } | null>(null);

  const [error,setError]=useState('');
  const playing=useMixerStore(s=>s.isPlaying);
  const selected=tracks.find(track=>track.id===selectedTrackId);
  const seconds=Math.ceil(Math.max(12,...tracks.map(t=>t.clip.startSec+t.clip.durationSec)));
  const timelineWidthPx = seconds * zoomPxPerSec;
  const tickStep=Math.max(1,Math.ceil(42/zoomPxPerSec),Math.ceil(seconds/1000));

  const handleFileLoad = async (trackId: string, file?: File) => {
    if (!file) return;
    setError('');
    try {
      const res = await multitrackAudio.loadTrackFile(trackId, file);
      updateTrack(trackId, { name: file.name.replace(/\.[^.]+$/, '') });
      updateTrackClip(trackId, {revision:Date.now(),durationSec:res.durationSec,sourceDurationSec:res.durationSec});
      setSelectedTrackId(trackId);
    } catch {
      setError('Could not open this audio file. Try a WAV or MP3 file.');
    }
  };

  return (
    <section className="card track-view" aria-label={t('trackView.viewToggleTrack')}>
      {error && <p role="alert">{error}</p>}
      <div ref={viewport} className="track-view__scroll">
        <div className="track-view__ruler-row">
          <div className="track-view__header-col">Tracks</div>
          <div
            className="track-view__ruler"
            style={{ width: timelineWidthPx, backgroundSize: zoomPxPerSec+'px 100%' }}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const sec = Math.max(0, (e.clientX - rect.left) / zoomPxPerSec);
              onSeek(sec);
            }}
          >
            {Array.from({length:Math.ceil(seconds/tickStep)},(_,i)=>i*tickStep).map(sec => (
              <span
                key={sec}
                className="track-view__tick"
                style={{ left: sec * zoomPxPerSec }}
              >
                {sec}s
              </span>
            ))}
            {loopEnabled && (
              <div
                className="track-view__loop-bar"
                style={{
                  left: loopStartSec * zoomPxPerSec,
                  width: Math.max(8, (loopEndSec - loopStartSec) * zoomPxPerSec),
                }}
              />
            )}
            <div
              className="track-view__playhead"
              style={{ left: playheadSec * zoomPxPerSec }}
            />
          </div>
        </div>

        {tracks.map((track) => {
          const selected = track.id === selectedTrackId;
          const clipLeft = track.clip.startSec * zoomPxPerSec;
          const clipWidth = Math.max(1, track.clip.durationSec * zoomPxPerSec);

          return (
            <div
              key={track.id}
              className={`track-row${selected ? ' is-selected' : ''}`}
              onClick={() => setSelectedTrackId(track.id)}
            >
              <div className="track-row__header">
                <div className="track-row__title-line">
                  <span
                    className="track-row__dot"
                    style={{ background: track.color }}
                    aria-hidden="true"
                  />
                  <strong className="track-row__name">{track.name}</strong>
                </div>
                <div className="track-row__controls">
                  <button
                    type="button"
                    aria-label={'Mute '+track.name} aria-pressed={track.mute} className={`strip-btn${track.mute ? ' is-mute' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      updateTrack(track.id, { mute: !track.mute });
                    }}
                  >
                    <VolumeX size={13} aria-hidden="true"/> {t('trackView.mute')}
                  </button>
                  <button
                    type="button"
                    aria-label={'Solo '+track.name} aria-pressed={track.solo} className={`strip-btn${track.solo ? ' is-solo' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      updateTrack(track.id, { solo: !track.solo });
                    }}
                  >
                    <Headphones size={13} aria-hidden="true"/> {t('trackView.solo')}
                  </button>
                  <label
                    className="strip-btn strip-btn--upload"
                    title={playing?'Pause to replace audio':t('trackView.loadFile')}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Upload size={15} aria-hidden="true" />
                    <input
                      type="file"
                      accept="audio/*"
                      className="track-upload"
                      disabled={playing}
                      aria-label={'Load audio for '+track.name}
                      onChange={(e) => {
                        void handleFileLoad(track.id, e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>

              <div
                className="track-row__lane"
                style={{ width: timelineWidthPx, backgroundSize: zoomPxPerSec+'px 100%' }}
                onPointerMove={(e) => {
                  const d = dragRef.current;
                  if (!d || d.trackId !== track.id) return;
                  const deltaSec = (e.clientX - d.startX) / zoomPxPerSec;
                  if (d.mode === 'move') {
                    updateTrackClip(track.id, {
                      startSec: Math.max(0, Number((d.origStart + deltaSec).toFixed(2))),
                    });
                  } else {
                    updateTrackClip(track.id, {
                      durationSec: Math.max(
                        0.5,
                        Math.min(
                          track.clip.sourceDurationSec,
                          Number((d.origDur + deltaSec).toFixed(2)),
                        ),
                      ),
                    });
                  }
                }}
                onPointerCancel={()=>{dragRef.current=null}}
                onPointerUp={() => {
                  dragRef.current = null;
                }}
              >
                {loopEnabled && (
                  <div
                    className="track-view__loop-shade"
                    style={{
                      left: loopStartSec * zoomPxPerSec,
                      width: Math.max(8, (loopEndSec - loopStartSec) * zoomPxPerSec),
                    }}
                  />
                )}

                <div
                  className="track-clip"
                  style={{
                    left: clipLeft,
                    width: clipWidth,
                    borderColor: track.color,
                  }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setSelectedTrackId(track.id);
                    e.currentTarget.setPointerCapture(e.pointerId);
                    dragRef.current = {
                      trackId: track.id,
                      mode: 'move',
                      startX: e.clientX,
                      origStart: track.clip.startSec,
                      origDur: track.clip.durationSec,
                    };
                  }}
                >
                  <TrackWave version={track.clip.revision??0} id={track.id} role={track.role} color={track.color} width={clipWidth}
                    offset={track.clip.offsetSec} duration={track.clip.durationSec}/>
                  <div
                    className="track-clip__trim-handle"
                    title="Trim clip"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      dragRef.current = {
                        trackId: track.id,
                        mode: 'trim',
                        startX: e.clientX,
                        origStart: track.clip.startSec,
                        origDur: track.clip.durationSec,
                      };
                    }}
                  />
                </div>

                <div
                  className="track-view__playhead"
                  style={{ left: playheadSec * zoomPxPerSec }}
                />
              </div>
            </div>
          );
        })}
      </div>
      {selected && <TrackSpectrum id={selected.id} name={selected.name} color={selected.color} playing={playing}/>}
    </section>
  );
}

