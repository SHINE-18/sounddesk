import { useT } from '../i18n';
import { useMixerStore } from '../store/useMixerStore';

export function ConsoleView({ meters }: { meters: Record<string, number> }) {
  const { t } = useT();
  const tracks = useMixerStore((s) => s.tracks);
  const selectedTrackId = useMixerStore((s) => s.selectedTrackId);
  const setSelectedTrackId = useMixerStore((s) => s.setSelectedTrackId);
  const updateTrack = useMixerStore((s) => s.updateTrack);
  const updateTrackEq = useMixerStore((s) => s.updateTrackEq);

  return (
    <section className="console-grid" aria-label={t('trackView.viewToggleConsole')}>
      {tracks.map((track) => {
        const selected = track.id === selectedTrackId;
        const level = meters[track.id] ?? 0;

        return (
          <div
            key={track.id}
            className={`card console-strip${selected ? ' is-selected' : ''}`}
            onClick={() => setSelectedTrackId(track.id)}
          >
            <div className="console-strip__head">
              <span
                className="track-row__dot"
                style={{ background: track.color }}
                aria-hidden="true"
              />
              <strong className="console-strip__name">{track.name}</strong>
            </div>

            <div className="console-strip__control">
              <label>{t('trackView.gain')}: {track.gainDb} dB</label>
              <input
                type="range"
                min={-18}
                max={18}
                step={1}
                value={track.gainDb}
                onChange={(e) => updateTrack(track.id, { gainDb: Number(e.target.value) })}
              />
            </div>

            <div className="console-strip__control">
              <label>HPF: {track.eq.hpfHz} Hz</label>
              <input
                type="range"
                min={20}
                max={400}
                step={5}
                value={track.eq.hpfHz}
                onChange={(e) => updateTrackEq(track.id, { hpfHz: Number(e.target.value) })}
              />
            </div>

            <div className="console-strip__control">
              <label>
                {t('trackView.pan')}:{' '}
                {track.pan === 0 ? 'C' : track.pan < 0 ? `L${Math.round(-track.pan * 100)}` : `R${Math.round(track.pan * 100)}`}
              </label>
              <input
                type="range"
                min={-1}
                max={1}
                step={0.05}
                value={track.pan}
                onChange={(e) => updateTrack(track.id, { pan: Number(e.target.value) })}
              />
            </div>

            <div className="console-strip__buttons">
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
            </div>

            <div className="console-strip__fader-row">
              <input
                type="range"
                className="console-strip__fader"
                min={-60}
                max={6}
                step={0.5}
                aria-label={`${track.name} ${t('trackView.fader')}`}
                value={track.faderDb}
                onChange={(e) => updateTrack(track.id, { faderDb: Number(e.target.value) })}
              />
              <div className="console-strip__meter" aria-hidden="true">
                <div
                  className="console-strip__meter-fill"
                  style={{ height: `${Math.round(level * 100)}%` }}
                />
              </div>
            </div>
            <div className="console-strip__db">
              {track.faderDb <= -59 ? '-∞' : `${track.faderDb.toFixed(1)} dB`}
            </div>
          </div>
        );
      })}
    </section>
  );
}

