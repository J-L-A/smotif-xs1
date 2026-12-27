import React, { useState, useRef, useCallback, useEffect } from 'react';

/*
 * Layer gain follows smplr's curve: gain = (value / 127)², i.e. 40·log10(value / 127) dB.
 * So the top of the fader is unity (0 dB): a layer fader can never boost above 0 dB.
 */
const FADER_MARKS = [0, -3, -6, -12, -24, -Infinity];

/** Fader position (0–1) that gives `db` decibels. */
function dbToFader(db: number): number {
  return Math.pow(10, db / 40);
}

function formatFaderDb(value: number): string {
  if (value <= 0) return '-∞ dB';
  const db = 40 * Math.log10(Math.min(127, value) / 127);
  return `${db > -0.05 ? '0.0' : db.toFixed(1)} dB`;
}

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

  // Reverb send in %, and the last wet amount so DRY can be undone with one tap
  const revPct = Math.round(reverbSend * 100);
  const lastWetRef = useRef(revPct > 0 ? revPct : 35);
  useEffect(() => {
    if (revPct > 0) lastWetRef.current = revPct;
  }, [revPct]);
  const toggleDry = () => onReverbChange(revPct === 0 ? lastWetRef.current / 100 : 0);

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
        {/* Calibrated scale: each mark sits where the fader really gives that gain (top = 0 dB) */}
        <div className="fader-scale-ticks">
          {FADER_MARKS.map((db) => (
            <span key={db} style={{ bottom: `${(db === -Infinity ? 0 : dbToFader(db)) * 100}%` }}>
              {db === -Infinity ? '-∞' : db}
            </span>
          ))}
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
      <div className="fader-value" title={`Level ${Math.round(value)} / 127`}>{formatFaderDb(value)}</div>

      {/* Reverb send: slider + label that toggles fully dry (for fast playing) and back */}
      <div className="fader-send">
        <button
          type="button"
          className={`fader-send-label ${revPct === 0 ? 'dry' : ''}`}
          onClick={toggleDry}
          title={revPct === 0 ? 'Dry: tap to bring the reverb back' : 'Tap for a dry sound (no reverb on this layer)'}
        >
          {revPct === 0 ? 'DRY' : `REV ${revPct}`}
        </button>
        <input
          type="range"
          min={0}
          max={100}
          value={revPct}
          onChange={(e) => onReverbChange(parseInt(e.target.value) / 100)}
          className="fader-send-knob"
          aria-label={`${label} reverb send`}
          style={{ '--rev-fill': `${revPct}%`, '--rev-color': color } as React.CSSProperties}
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
