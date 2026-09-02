import React, { useEffect, useRef } from 'react';
import { engine } from '../../audio/engine';

export const VuMeter: React.FC = () => {
  const levelRef = useRef<HTMLDivElement>(null);
  const peakRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    let currentLevel = 0;
    let peakLevel = 0;
    let peakHoldTimer = 0;

    const animate = () => {
      if (!engine.isInitialized) {
        rafRef.current = requestAnimationFrame(animate);
        return;
      }

      const targetLevel = engine.getMasterLevel(); // 0 to 1
      
      // Fast attack, slow release
      if (targetLevel > currentLevel) {
        currentLevel += (targetLevel - currentLevel) * 0.4;
      } else {
        currentLevel += (targetLevel - currentLevel) * 0.1;
      }

      // Peak hold logic
      if (currentLevel > peakLevel) {
        peakLevel = currentLevel;
        peakHoldTimer = 60; // hold for 60 frames (~1s)
      } else {
        if (peakHoldTimer > 0) {
          peakHoldTimer--;
        } else {
          peakLevel -= 0.02; // drop peak
        }
      }

      if (levelRef.current) {
        const topInset = 100 - (Math.min(1, currentLevel) * 100);
        levelRef.current.style.clipPath = `inset(${topInset}% 0 0 0)`;
      }
      if (peakRef.current) {
        const peakY = 100 - (Math.min(1, peakLevel) * 100);
        peakRef.current.style.top = `${Math.max(0, peakY)}%`;
      }

      rafRef.current = requestAnimationFrame(animate);
    };

    rafRef.current = requestAnimationFrame(animate);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return (
    <div className="led-meter">
      <div className="led-meter-bg">
        {/* The active level bar */}
        <div className="led-meter-fill" ref={levelRef} />
        {/* The peak indicator line */}
        <div className="led-meter-peak" ref={peakRef} />
        {/* The segment overlay to create individual LEDs */}
        <div className="led-meter-segments">
          {Array.from({ length: 20 }).map((_, i) => (
            <div key={i} className="led-segment-gap" />
          ))}
        </div>
      </div>
      <div className="led-meter-labels">
        <span>+6</span>
        <span>0</span>
        <span>-12</span>
        <span>-24</span>
        <span>-48</span>
      </div>
    </div>
  );
};
