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
  const startY = useRef(0);
  const startVal = useRef(0);

  const percentage = (value - min) / (max - min);
  // Map percentage 0-1 to degrees 225 to 495 (270 degrees sweep)
  const angle = 225 + percentage * 270;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    startY.current = e.clientY;
    startVal.current = value;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    e.preventDefault();
    const dy = startY.current - e.clientY; // up is positive
    
    // Sensitivity: 150px drag = full range
    const delta = (dy / 150) * (max - min);
    let newVal = startVal.current + delta;
    newVal = Math.max(min, Math.min(max, newVal));
    
    onChange(newVal);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDragging) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch (_) {}
      setIsDragging(false);
    }
  };

  return (
    <div className="knob-container" style={{ touchAction: 'none', userSelect: 'none' }}>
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
