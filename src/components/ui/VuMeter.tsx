import React, { useEffect, useRef } from 'react';
import { engine } from '../../audio/engine';

interface VuMeterProps {
  remoteLevel?: number;
  isRemote?: boolean;
  /** 'line': slim horizontal bar for tight spaces (phone dock) */
  variant?: 'led' | 'line';
}

export const VuMeter: React.FC<VuMeterProps> = ({ remoteLevel = 0, isRemote = false, variant = 'led' }) => {
  const horizontal = variant === 'line';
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
    let lastFrameTime = 0;
    // Target ~24fps for the VU meter — enough for a smooth needle,
    // half the cost of 60fps on the audio thread.
    const FRAME_INTERVAL_MS = 1000 / 24;

    const animate = (timestamp: number) => {
      rafRef.current = requestAnimationFrame(animate);

      // Throttle: skip frames to stay near 24fps
      if (timestamp - lastFrameTime < FRAME_INTERVAL_MS) return;
      lastFrameTime = timestamp;

      let targetLevel = 0;
      if (isRemote) {
        targetLevel = remoteLevelRef.current;
      } else if (engine.isInitialized) {
        // Always read: it's 128 samples per frame. (Skipping the read while the meter
        // was at zero meant it could never leave zero.)
        targetLevel = engine.getMasterLevel(); // 0 to 1
      }

      if (!Number.isFinite(targetLevel) || isNaN(targetLevel)) {
        targetLevel = 0;
      }
      targetLevel = Math.max(0, Math.min(1, targetLevel));

      // Fast attack, smooth release
      if (targetLevel > currentLevel) {
        currentLevel += (targetLevel - currentLevel) * 0.6;
      } else {
        currentLevel += (targetLevel - currentLevel) * 0.12;
      }

      if (!Number.isFinite(currentLevel) || isNaN(currentLevel)) {
        currentLevel = 0;
      }

      // Peak hold logic
      if (currentLevel > peakLevel) {
        peakLevel = currentLevel;
        peakHoldTimer = 28; // ~1.2s at 24fps
      } else {
        if (peakHoldTimer > 0) {
          peakHoldTimer--;
        } else {
          peakLevel -= 0.012;
        }
      }

      if (!Number.isFinite(peakLevel) || isNaN(peakLevel)) {
        peakLevel = 0;
      }

      const safeLevel = Math.max(0, Math.min(1, currentLevel));
      const safePeak = Math.max(0, Math.min(1, peakLevel));

      if (levelRef.current) {
        const inset = 100 - (safeLevel * 100);
        levelRef.current.style.clipPath = horizontal ? `inset(0 ${inset}% 0 0)` : `inset(${inset}% 0 0 0)`;
      }
      if (peakRef.current) {
        if (horizontal) peakRef.current.style.left = `${safePeak * 100}%`;
        else peakRef.current.style.top = `${100 - (safePeak * 100)}%`;
      }
    };

    rafRef.current = requestAnimationFrame(animate);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isRemote, horizontal]);

  if (horizontal) {
    return (
      <div className="line-meter" role="meter" aria-label="Master level">
        <div className="line-meter-track">
          <div className="line-meter-fill" ref={levelRef} />
          <div className="line-meter-peak" ref={peakRef} />
        </div>
        <div className="line-meter-scale">
          <span>-48</span>
          <span>-24</span>
          <span>-12</span>
          <span>0</span>
          <span>+6</span>
        </div>
      </div>
    );
  }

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
