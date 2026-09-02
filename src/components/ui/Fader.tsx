import React, { useState, useRef, useCallback } from 'react';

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
  const activePointerId = useRef<number | null>(null);

  const percentage = Math.max(0, Math.min(1, value / 127));

  const updateValueFromClientY = useCallback((clientY: number) => {
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const y = clientY - rect.top;
    const ratio = 1 - Math.max(0, Math.min(1, y / rect.height));
    onVolumeChange(Math.round(ratio * 127));
  }, [onVolumeChange]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    activePointerId.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (_) {}
    setIsDragging(true);
    updateValueFromClientY(e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    updateValueFromClientY(e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current === e.pointerId) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch (_) {}
      activePointerId.current = null;
      setIsDragging(false);
    }
  };

  return (
    <div className={`fader-strip ${muted ? 'muted' : ''} ${!loaded ? 'loading' : ''} ${isDragging ? 'touch-active' : ''}`}>
      {/* Label */}
      <div className="fader-label" style={{ color }}>
        {label}
      </div>

      {/* Level meter */}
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
      <div
        className="fader-track"
        ref={trackRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ touchAction: 'none', userSelect: 'none' }}
      >
        <div className="fader-track-groove" />
        <div
          className="fader-thumb"
          style={{ bottom: `calc(${percentage * 100}% - 14px)` }}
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

      {/* Solo / Mute */}
      <div className="fader-buttons">
        <button
          className={`fader-btn solo-btn ${solo ? 'active' : ''}`}
          onClick={onSolo}
        >
          S
        </button>
        <button
          className={`fader-btn mute-btn ${muted ? 'active' : ''}`}
          onClick={onMute}
        >
          M
        </button>
      </div>
    </div>
  );
};
