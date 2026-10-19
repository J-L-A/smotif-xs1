import React, { useState, useEffect } from 'react';
import {
  droneEngine,
  DRONE_KEYS,
  DRONE_SOUND_OPTIONS,
  type DroneKey,
  type DroneSoundType,
} from '../../audio/drone';
import { Knob } from './Knob';

interface AmbientPadBarProps {
  engineStarted: boolean;
  isRemoteMode?: boolean;
  remotePlaying?: boolean;
  remoteKey?: DroneKey;
  remoteVolume?: number;
  onRemotePadClick?: (k: DroneKey) => void;
  onRemoteVolumeChange?: (v: number) => void;
}

export const AmbientPadBar: React.FC<AmbientPadBarProps> = ({
  engineStarted,
  isRemoteMode = false,
  remotePlaying = false,
  remoteKey = 'C',
  remoteVolume = 75,
  onRemotePadClick,
  onRemoteVolumeChange,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentKey, setCurrentKey] = useState<DroneKey>('C');
  const [soundType, setSoundType] = useState<DroneSoundType>('tws-foundation');
  const [volume, setVolume] = useState(75);

  const effectivePlaying = isRemoteMode ? remotePlaying : isPlaying;
  const effectiveKey = isRemoteMode ? remoteKey : currentKey;
  const effectiveVolume = isRemoteMode ? remoteVolume : volume;

  useEffect(() => {
    if (!isRemoteMode) {
      droneEngine.setOnStateChange((playing, key, vol) => {
        setIsPlaying(playing);
        setCurrentKey(key);
        setVolume(vol);
      });
    }
  }, [isRemoteMode]);

  const handlePadClick = (k: DroneKey) => {
    if (isRemoteMode) {
      onRemotePadClick?.(k);
      return;
    }
    if (!engineStarted) return;
    if (isPlaying && currentKey === k) {
      droneEngine.toggle();
    } else {
      droneEngine.play(k);
    }
  };

  const handleSoundChange = (s: DroneSoundType) => {
    setSoundType(s);
    if (!isRemoteMode) {
      droneEngine.setSoundType(s);
    }
  };

  const handleVolumeChange = (v: number) => {
    if (isRemoteMode) {
      onRemoteVolumeChange?.(v);
    } else {
      setVolume(v);
      droneEngine.setVolume(v);
    }
  };

  // Helper for Arturia backlit pad colors
  const getPadColorClass = (idx: number) => {
    const colors = ['cyan', 'orange', 'green', 'red', 'yellow', 'purple'];
    return `pad-color-${colors[idx % colors.length]}`;
  };

  return (
    <div className={`ambient-pad-module-panel ${effectivePlaying ? 'active' : ''}`}>
      {/* Module Header */}
      <div className="module-header">
        <div className="module-title-wrap">
          <div className={`module-led purple-led ${effectivePlaying ? 'active' : ''}`} />
          <span className="module-badge worship-badge">WORSHIP PADS</span>
          {effectivePlaying && (
            <div className="pad-wave-animation pad-wave-mini">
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
            value={soundType}
            onChange={(e) => handleSoundChange(e.target.value as DroneSoundType)}
            disabled={!engineStarted && !isRemoteMode}
          >
            {DRONE_SOUND_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Module Content: Pads Grid + Volume Knob */}
      <div className="pad-module-body">
        {/* 12 Key Backlit Silicone Pads Grid (2 rows x 6 cols) */}
        <div className="drum-pads-matrix">
          {DRONE_KEYS.map((k, idx) => {
            const active = effectivePlaying && effectiveKey === k;
            return (
              <button
                key={k}
                className={`arturia-pad ${active ? 'active' : ''} ${getPadColorClass(idx)}`}
                onClick={() => handlePadClick(k)}
                disabled={!engineStarted && !isRemoteMode}
                title={`Ambient Drone Pad in key of ${k}`}
              >
                <span className="arturia-pad-label">{k}</span>
                {active && <span className="pad-active-glow" />}
              </button>
            );
          })}
        </div>

        {/* Pad Master Volume Knob */}
        <div className="pad-controls-col">
          <Knob
            label="PAD VOL"
            min={0}
            max={127}
            value={effectiveVolume}
            onChange={handleVolumeChange}
            size={40}
          />
        </div>
      </div>
    </div>
  );
};
