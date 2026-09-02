import React, { useEffect, useRef } from 'react';
import { engine } from '../../audio/engine';

interface VuMeterProps {
  remoteLevel?: number;
  isRemote?: boolean;
}

export const VuMeter: React.FC<VuMeterProps> = ({ remoteLevel = 0, isRemote = false }) => {
  const levelRef = useRef<HTMLDivElement>(null);
  const peakRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | undefined>(undefined);
  const remoteLevelRef = useRef(remoteLevel);

  useEffect(() => {
    remoteLevelRef.current = remoteLevel;
  }, [remoteLevel]);

  useEffect(() => {
    let currentLevel = 0;
    let peakLevel = 0;
    let peakHoldTimer = 0;

    const animate = () => {
      let targetLevel = 0;
      if (isRemote) {
        targetLevel = remoteLevelRef.current;
      } else if (engine.isInitialized) {
        targetLevel = engine.getMasterLevel(); // 0 to 1
      }

      // Fast attack, smooth release
      if (targetLevel > currentLevel) {
        currentLevel += (targetLevel - currentLevel) * 0.45;
      } else {
        currentLevel += (targetLevel - currentLevel) * 0.08;
      }

      // Peak hold logic
      if (currentLevel > peakLevel) {
        peakLevel = currentLevel;
        peakHoldTimer = 45;
      } else {
        if (peakHoldTimer > 0) {
          peakHoldTimer--;
        } else {
          peakLevel -= 0.015;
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
  }, [isRemote]);

  return (
    <div className="led-meter">
      <div className="led-meter-bg">
        {/* Dim background LEDs */}
        <div className="led-meter-dim" />
        {/* The active level bar */}
        <div className="led-meter-fill" ref={levelRef} />
        {/* The peak indicator line */}
        <div className="led-meter-peak" ref={peakRef} />
        {/* The segment overlay to create individual LEDs */}
        <div className="led-meter-segments">
          {Array.from({ length: 18 }).map((_, i) => (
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
