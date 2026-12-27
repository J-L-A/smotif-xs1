import React, { useState, useRef, useCallback } from 'react';

interface FaderProps {
  value: number;     // 0-127
  label: string;
  color: string;
  muted: boolean;
  solo: boolean;
  loaded: boolean;
  reverbSend: number; // 0-1
  /** Keyboard split zone, e.g. "C1–B2" (shown under the label) */
  range?: string;
  onVolumeChange: (v: number) => void;
  onReverbChange: (v: number) => void;
  onMute: () => void;
  onSolo: () => void;
}

export const Fader: React.FC<FaderProps> = ({
  value, label, color, muted, solo, loaded,
  reverbSend, range, onVolumeChange, onReverbChange, onMute, onSolo
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const activePointerId = useRef<number | null>(null);

  const percentage = Math.max(0, Math.min(1, value / 127));

  const updateValueFromClientY = useCallback((clientY: number) => {
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const trackHeight = rect.height;
    // The panel may be scaled to fit the screen: the 36px thumb is scaled with it
    const layoutHeight = trackRef.current.offsetHeight;
    const scale = layoutHeight > 0 ? trackHeight / layoutHeight : 1;
    const thumbHeight = 36 * scale;
    const travel = trackHeight - thumbHeight;
    if (travel <= 0) return;

    const relativeY = clientY - rect.top;
    const clampedY = Math.max(thumbHeight / 2, Math.min(trackHeight - thumbHeight / 2, relativeY));
    const ratio = 1 - (clampedY - thumbHeight / 2) / travel;
    onVolumeChange(Math.round(ratio * 127));
  }, [onVolumeChange]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    activePointerId.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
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
      } catch {}
      activePointerId.current = null;
      setIsDragging(false);
    }
  };

  return (
    <div className={`fader-strip ${muted ? 'muted' : ''} ${!loaded ? 'loading' : ''} ${isDragging ? 'touch-active' : ''}`}>
      {/* Label */}
      <div className="fader-label" style={{ color }}>
        {label}
        {range && <span className="fader-range" title="Keyboard split zone">{range}</span>}
      </div>

      {/* Unified Fader Slot with integrated LED Level Meter & Track */}
      <div
        className="fader-track"
        ref={trackRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ touchAction: 'none', userSelect: 'none' }}
      >
        {/* Hardware calibration scale ticks */}
        <div className="fader-scale-ticks">
          <span>+6</span>
          <span>0</span>
          <span>-6</span>
          <span>-12</span>
          <span>-24</span>
          <span>-∞</span>
        </div>

        {/* LED Level Meter Bar */}
        <div className="fader-track-meter">
          <div
            className="fader-track-meter-fill"
            style={{
              height: `${percentage * 100}%`,
              background: `linear-gradient(to top, ${color}55 0%, ${color} 100%)`,
              boxShadow: percentage > 0 ? `0 0 8px ${color}88` : 'none',
            }}
          />
        </div>

        {/* Central Physical Groove */}
        <div className="fader-track-groove" />

        {/* Smooth Bound-Clamped Fader Thumb */}
        <div
          className="fader-thumb"
          style={{ bottom: `calc(${percentage} * (100% - 36px))` }}
        >
          <div className="fader-thumb-marker" style={{ background: color }} />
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
