import React, { useState, useRef, useEffect } from 'react';
import './Wheels.css';

interface WheelsProps {
  onPitchBend: (value: number) => void;
  onModulation: (value: number) => void;
}

export const Wheels: React.FC<WheelsProps> = ({ onPitchBend, onModulation }) => {
  const [pitch, setPitch] = useState(0.5); // 0.0 to 1.0, center is 0.5
  const [mod, setMod] = useState(0); // 0.0 to 1.0, bottom is 0

  const pitchRef = useRef<HTMLDivElement>(null);
  const modRef = useRef<HTMLDivElement>(null);
  const isDraggingPitch = useRef(false);
  const isDraggingMod = useRef(false);

  const calculateValue = (e: MouseEvent | TouchEvent, rect: DOMRect) => {
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    let val = 1 - (clientY - rect.top) / rect.height;
    val = Math.max(0, Math.min(1, val));
    return val;
  };

  useEffect(() => {
    const handleGlobalMove = (e: MouseEvent | TouchEvent) => {
      if (isDraggingPitch.current && pitchRef.current) {
        const val = calculateValue(e, pitchRef.current.getBoundingClientRect());
        setPitch(val);
        onPitchBend((val - 0.5) * 2); // -1.0 to 1.0
      }
      if (isDraggingMod.current && modRef.current) {
        const val = calculateValue(e, modRef.current.getBoundingClientRect());
        setMod(val);
        onModulation(val);
      }
    };

    const handleGlobalUp = () => {
      if (isDraggingPitch.current) {
        isDraggingPitch.current = false;
        // Pitch bend is spring-loaded, returns to center
        setPitch(0.5);
        onPitchBend(0);
      }
      if (isDraggingMod.current) {
        isDraggingMod.current = false;
      }
    };

    window.addEventListener('mousemove', handleGlobalMove);
    window.addEventListener('mouseup', handleGlobalUp);
    window.addEventListener('touchmove', handleGlobalMove, { passive: false });
    window.addEventListener('touchend', handleGlobalUp);

    return () => {
      window.removeEventListener('mousemove', handleGlobalMove);
      window.removeEventListener('mouseup', handleGlobalUp);
      window.removeEventListener('touchmove', handleGlobalMove);
      window.removeEventListener('touchend', handleGlobalUp);
    };
  }, [onPitchBend, onModulation]);

  const handlePitchDown = (e: React.MouseEvent | React.TouchEvent) => {
    isDraggingPitch.current = true;
    if (pitchRef.current) {
      const val = calculateValue(e.nativeEvent as MouseEvent | TouchEvent, pitchRef.current.getBoundingClientRect());
      setPitch(val);
      onPitchBend((val - 0.5) * 2);
    }
  };

  const handleModDown = (e: React.MouseEvent | React.TouchEvent) => {
    isDraggingMod.current = true;
    if (modRef.current) {
      const val = calculateValue(e.nativeEvent as MouseEvent | TouchEvent, modRef.current.getBoundingClientRect());
      setMod(val);
      onModulation(val);
    }
  };

  return (
    <div className="wheels-container" title="Pitch Bend & Modulation Wheels">
      <div className="wheel-module">
        <div 
          className="wheel-track" 
          ref={pitchRef} 
          onMouseDown={handlePitchDown}
          onTouchStart={handlePitchDown}
        >
          <div 
            className="wheel pitch-wheel" 
            style={{ transform: `translateY(${(0.5 - pitch) * 48}px) rotateX(${(0.5 - pitch) * 32}deg)` }}
          >
            <div className="wheel-texture"></div>
            <div className="wheel-center-line"></div>
          </div>
          <div className="wheel-notch-center"></div>
        </div>
        <div className="wheel-label">PITCH</div>
      </div>

      <div className="wheel-module">
        <div 
          className="wheel-track" 
          ref={modRef} 
          onMouseDown={handleModDown}
          onTouchStart={handleModDown}
        >
          <div 
            className="wheel mod-wheel" 
            style={{ transform: `translateY(${(0.5 - mod) * 48}px) rotateX(${(0.5 - mod) * 32}deg)` }}
          >
            <div className="wheel-texture"></div>
            <div className="wheel-mod-pip" style={{ opacity: mod > 0.05 ? 1 : 0.4 }}></div>
          </div>
          <div className="wheel-mod-level-bar" style={{ height: `${mod * 100}%` }}></div>
        </div>
        <div className="wheel-label">MOD</div>
      </div>
    </div>
  );
};
