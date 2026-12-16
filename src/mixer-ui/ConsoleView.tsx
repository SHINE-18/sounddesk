import { HighPassDial } from './HighPassDial';
import { Headphones, VolumeX } from 'lucide-react';
import { Dial } from '../components/Dial';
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
        const panText = track.pan === 0 ? 'C' : (track.pan < 0 ? 'L' : 'R') + Math.round(Math.abs(track.pan)*100);
        const level = meters[track.id] ?? 0;

        return (
          <div
            key={track.id}
            className={`card console-strip${selected ? ' is-selected' : ''}`}
            onFocus={() => setSelectedTrackId(track.id)}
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
              <Dial cap="white" label={track.name+' '+t('trackView.gain')} min={-18} max={18} step={1} reset={0}
                value={track.gainDb} text={track.gainDb+' dB'} onChange={gainDb=>updateTrack(track.id,{gainDb})}/>
              <span>{t('trackView.gain')}<strong>{track.gainDb} dB</strong></span>
            </div>
            <div className="console-strip__control">
              <HighPassDial label={track.name+' HPF'} value={track.eq.hpfHz} onChange={hpfHz=>updateTrackEq(track.id,{hpfHz})}/>
              <span>HPF<strong>{track.eq.hpfHz} Hz</strong></span>
            </div>
            <div className="console-strip__control">
              <Dial cap="red" label={track.name+' '+t('trackView.pan')} min={-1} max={1} step={0.05} reset={0}
                value={track.pan} text={panText} onChange={pan=>updateTrack(track.id,{pan})}/>
              <span>{t('trackView.pan')}<strong>{panText}</strong></span>
            </div>

            <div className="console-strip__buttons">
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

