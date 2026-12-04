import { useRef } from 'react';
import { Upload } from 'lucide-react';
import { multitrackAudio } from '../audio-engine/multitrackEngine';
import { useT } from '../i18n';
import { useMixerStore } from '../store/useMixerStore';

export function TrackView({ onSeek }: { onSeek: (sec: number) => void }) {
  const { t } = useT();
  const tracks = useMixerStore((s) => s.tracks);
  const selectedTrackId = useMixerStore((s) => s.selectedTrackId);
  const playheadSec = useMixerStore((s) => s.playheadSec);
  const zoomPxPerSec = useMixerStore((s) => s.zoomPxPerSec);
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

  const timelineWidthPx = Math.max(640, 12 * zoomPxPerSec);

  const handleFileLoad = async (trackId: string, file?: File) => {
    if (!file) return;
    const res = await multitrackAudio.loadTrackFile(trackId, file);
    updateTrack(trackId, { name: file.name.replace(/\.[^.]+$/, '') });
    updateTrackClip(trackId, {
      durationSec: res.durationSec,
      sourceDurationSec: res.durationSec,
      peaks: res.peaks,
    });
  };

  return (
    <section className="card track-view" aria-label={t('trackView.viewToggleTrack')}>
      <div className="track-view__scroll">
        <div className="track-view__ruler-row">
          <div className="track-view__header-col">Tracks</div>
          <div
            className="track-view__ruler"
            style={{ width: timelineWidthPx }}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const sec = Math.max(0, (e.clientX - rect.left) / zoomPxPerSec);
              onSeek(sec);
            }}
          >
            {Array.from({ length: 13 }, (_, sec) => (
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
          const clipWidth = Math.max(24, track.clip.durationSec * zoomPxPerSec);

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
                    className={`strip-btn${track.mute ? ' is-mute' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      updateTrack(track.id, { mute: !track.mute });
                    }}
                  >
                    {t('trackView.mute')}
                  </button>
                  <button
                    type="button"
                    className={`strip-btn${track.solo ? ' is-solo' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      updateTrack(track.id, { solo: !track.solo });
                    }}
                  >
                    {t('trackView.solo')}
                  </button>
                  <label
                    className="strip-btn strip-btn--upload"
                    title={t('trackView.loadFile')}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Upload size={11} aria-hidden="true" />
                    <input
                      type="file"
                      accept="audio/*"
                      className="file-input-hidden"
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
                style={{ width: timelineWidthPx }}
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
                    dragRef.current = {
                      trackId: track.id,
                      mode: 'move',
                      startX: e.clientX,
                      origStart: track.clip.startSec,
                      origDur: track.clip.durationSec,
                    };
                  }}
                >
                  <div className="track-clip__peaks" aria-hidden="true">
                    {track.clip.peaks.map((p, i) => (
                      <span
                        key={i}
                        style={{
                          height: `${Math.round(p * 100)}%`,
                          background: track.color,
                        }}
                      />
                    ))}
                  </div>
                  <div
                    className="track-clip__trim-handle"
                    title="Trim clip"
                    onPointerDown={(e) => {
                      e.stopPropagation();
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
    </section>
  );
}

