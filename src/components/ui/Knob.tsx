import React, { useState, useRef, useEffect, useCallback } from 'react';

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

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    startY.current = e.clientY;
    startVal.current = value;
  };

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isDragging) return;
    const dy = startY.current - e.clientY; // up is positive
    
    // Sensitivity: 100px drag = full range
    const delta = (dy / 150) * (max - min);
    let newVal = startVal.current + delta;
    newVal = Math.max(min, Math.min(max, newVal));
    
    onChange(newVal);
  }, [isDragging, max, min, onChange]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    } else {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, handleMouseMove, handleMouseUp]);

  return (
    <div className="knob-container">
      <div 
        className="knob" 
        style={size ? { width: size, height: size } : undefined}
        onMouseDown={handleMouseDown}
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
