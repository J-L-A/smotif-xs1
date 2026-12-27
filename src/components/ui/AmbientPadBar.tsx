import React from 'react';
import {
  DRONE_KEYS,
  DRONE_SOUND_OPTIONS,
  type DroneKey,
  type DroneSoundType,
} from '../../audio/drone';
import { Knob } from './Knob';

/** The same drone works for a key and its relative minor: show both on each pad. */
const RELATIVE_MINOR: Record<DroneKey, string> = {
  'C': 'Am', 'C#': 'Bbm', 'D': 'Bm', 'Eb': 'Cm', 'E': 'C#m', 'F': 'Dm',
  'F#': 'Ebm', 'G': 'Em', 'Ab': 'Fm', 'A': 'F#m', 'Bb': 'Gm', 'B': 'G#m',
};

const PAD_COLORS = ['cyan', 'orange', 'green', 'red', 'yellow', 'purple'];

interface AmbientPadBarProps {
  /** Pads respond (engine running on the host, or connected as a remote) */
  enabled: boolean;
  playing: boolean;
  currentKey: DroneKey;
  volume: number;
  sound: DroneSoundType;
  onPadClick: (key: DroneKey) => void;
  onStop: () => void;
  onVolumeChange: (volume: number) => void;
  onSoundChange: (sound: DroneSoundType) => void;
}

/**
 * Worship pads: a sustained drone in any key. Tap a pad to start it (or cross-fade to a new
 * key), tap the sounding pad or STOP to fade it out. State lives in App so it survives tab
 * switches on phones and stays in sync with a remote.
 */
export const AmbientPadBar: React.FC<AmbientPadBarProps> = ({
  enabled,
  playing,
  currentKey,
  volume,
  sound,
  onPadClick,
  onStop,
  onVolumeChange,
  onSoundChange,
}) => {
  const soundName = DRONE_SOUND_OPTIONS.find((o) => o.id === sound)?.name ?? '';

  return (
    <div className={`ambient-pad-module-panel ${playing ? 'active' : ''}`}>
      {/* Module Header */}
      <div className="module-header">
        <div className="module-title-wrap">
          <div className={`module-led purple-led ${playing ? 'active' : ''}`} />
          <span className="module-badge worship-badge">WORSHIP PADS</span>
          {playing && (
            <div className="pad-wave-animation pad-wave-mini" aria-label={`Playing ${currentKey}`}>
              <span className="wave-bar b1" />
              <span className="wave-bar b2" />
              <span className="wave-bar b3" />
              <span className="wave-bar b4" />
            </div>
          )}
        </div>

        {/* Texture Preset Select */}
        <div className="pad-texture-wrap">
          <label htmlFor="pad-texture-select">TEXTURE</label>
          <select
            id="pad-texture-select"
            className="pad-texture-select"
            value={sound}
            onChange={(e) => onSoundChange(e.target.value as DroneSoundType)}
            disabled={!enabled}
            title={soundName}
          >
            {DRONE_SOUND_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Module Content: Pads Grid + Controls */}
      <div className="pad-module-body">
        <div className="drum-pads-matrix">
          {DRONE_KEYS.map((k, idx) => {
            const active = playing && currentKey === k;
            return (
              <button
                key={k}
                className={`arturia-pad pad-color-${PAD_COLORS[idx % PAD_COLORS.length]} ${active ? 'active' : ''}`}
                onClick={() => onPadClick(k)}
                disabled={!enabled}
                aria-pressed={active}
                title={active ? `Fade out the ${k} pad` : `Play pad in ${k} / ${RELATIVE_MINOR[k]}`}
              >
                <span className="arturia-pad-label">{k}</span>
                <span className="arturia-pad-minor">{RELATIVE_MINOR[k]}</span>
                {active && <span className="pad-active-glow" />}
              </button>
            );
          })}
        </div>

        <div className="pad-controls-col">
          <Knob label="PAD VOL" min={0} max={127} value={volume} onChange={onVolumeChange} size={40} />
          <button
            className={`pad-stop-btn ${playing ? 'armed' : ''}`}
            onClick={onStop}
            disabled={!enabled || !playing}
            title="Fade out the pad"
          >
            <span className="pad-stop-icon" />
            STOP
          </button>
        </div>
      </div>
    </div>
  );
};
