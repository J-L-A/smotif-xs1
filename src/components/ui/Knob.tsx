import React, { useState, useRef } from 'react';

interface KnobProps {
  label: string;
  min: number;
  max: number;
  value: number;
  onChange: (val: number) => void;
  size?: number;
}

export const Knob: React.FC<KnobProps> = ({ label, min, max, value, onChange, size }) => {
  const [isDragging, setIsDragging] = useState(false);
  const activePointerId = useRef<number | null>(null);
  const startY = useRef(0);
  const startVal = useRef(0);

  const percentage = (value - min) / (max - min);
  // Map percentage 0-1 to degrees 225 to 495 (270 degrees sweep)
  const angle = 225 + percentage * 270;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    activePointerId.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (_) {}
    setIsDragging(true);
    startY.current = e.clientY;
    startVal.current = value;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    const dy = startY.current - e.clientY; // up is positive
    
    // Sensitivity: 120px drag = full range
    const delta = (dy / 120) * (max - min);
    let newVal = startVal.current + delta;
    newVal = Math.max(min, Math.min(max, newVal));
    
    onChange(newVal);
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
    <div className={`knob-container ${isDragging ? 'touch-active' : ''}`} style={{ touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}>
      <div 
        className="knob" 
        style={size ? { width: size, height: size } : undefined}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <div 
          className="knob-inner"
          style={{ transform: `rotate(${angle}deg)` }}
        >
          <div className="knob-indicator" />
        </div>
      </div>
      <div className="knob-label">{label}</div>
    </div>
  );
};

