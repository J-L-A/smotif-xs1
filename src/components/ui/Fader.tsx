import React, { useState, useRef, useCallback, useEffect } from 'react';

interface FaderProps {
  value: number;     // 0-127
  label: string;
  color: string;
  muted: boolean;
  solo: boolean;
  loaded: boolean;
  reverbSend: number; // 0-1
  onVolumeChange: (v: number) => void;
  onReverbChange: (v: number) => void;
  onMute: () => void;
  onSolo: () => void;
}

export const Fader: React.FC<FaderProps> = ({
  value, label, color, muted, solo, loaded,
  reverbSend, onVolumeChange, onReverbChange, onMute, onSolo
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const percentage = value / 127;

  const updateValue = useCallback((clientY: number) => {
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const y = clientY - rect.top;
    const ratio = 1 - Math.max(0, Math.min(1, y / rect.height));
    onVolumeChange(Math.round(ratio * 127));
  }, [onVolumeChange]);

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    updateValue(e.clientY);
  };

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isDragging) return;
    updateValue(e.clientY);
  }, [isDragging, updateValue]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, handleMouseMove, handleMouseUp]);

  return (
    <div className={`fader-strip ${muted ? 'muted' : ''} ${!loaded ? 'loading' : ''}`}>
      {/* Label */}
      <div className="fader-label" style={{ color }}>
        {label}
      </div>

      {/* Level meter (decorative) */}
      <div className="fader-meter">
        <div
          className="fader-meter-fill"
          style={{
            height: `${percentage * 100}%`,
            background: `linear-gradient(to top, ${color}88, ${color})`,
          }}
        />
      </div>

      {/* Fader Track */}
      <div className="fader-track" ref={trackRef} onMouseDown={handleMouseDown}>
        <div className="fader-track-groove" />
        <div
          className="fader-thumb"
          style={{ bottom: `calc(${percentage * 100}% - 13px)` }}
        >
          <div className="fader-thumb-grip" />
        </div>
      </div>

      {/* Value display */}
      <div className="fader-value">{Math.round(value)}</div>

      {/* Reverb send knob (mini) */}
      <div className="fader-send">
        <div className="fader-send-label">REV</div>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(reverbSend * 100)}
          onChange={(e) => onReverbChange(parseInt(e.target.value) / 100)}
          className="fader-send-knob"
        />
      </div>

      {/* Mute / Solo */}
      <div className="fader-buttons">
        <button
          className={`fader-btn fader-mute ${muted ? 'active' : ''}`}
          onClick={onMute}
        >
          M
        </button>
        <button
          className={`fader-btn fader-solo ${solo ? 'active' : ''}`}
          onClick={onSolo}
        >
          S
        </button>
      </div>
    </div>
  );
};
