import React, { useState, useEffect } from 'react';
import { arpeggiator, type ArpConfig, type ArpPattern, type ArpRate } from '../../audio/arpeggiator';

interface ArpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ArpModal: React.FC<ArpModalProps> = ({ isOpen, onClose }) => {
  const [arpState, setArpState] = useState<ArpConfig>(arpeggiator.state);
  const [tapTimes, setTapTimes] = useState<number[]>([]);

  useEffect(() => {
    return arpeggiator.subscribe((state) => {
      setArpState(state);
    });
  }, []);

  if (!isOpen) return null;

  const handleTapTempo = () => {
    const now = performance.now();
    const newTaps = [...tapTimes.filter((t) => now - t < 3000), now];
    setTapTimes(newTaps);

    if (newTaps.length >= 2) {
      const intervals = [];
      for (let i = 1; i < newTaps.length; i++) {
        intervals.push(newTaps[i] - newTaps[i - 1]);
      }
      const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
      const bpm = Math.round(60000 / avgInterval);
      if (bpm >= 50 && bpm <= 240) {
        arpeggiator.setBpm(bpm);
      }
    }
  };

  const PATTERNS: { id: ArpPattern; label: string }[] = [
    { id: 'UP', label: 'UP ▲' },
    { id: 'DOWN', label: 'DOWN ▼' },
    { id: 'UP_DOWN', label: 'UP/DN ▲▼' },
    { id: 'RANDOM', label: 'RANDOM ⚄' },
    { id: 'CHORD_PULSE', label: 'CHORD ❖' },
  ];

  const RATES: ArpRate[] = ['1/8', '1/16', '1/8T', '1/16T'];

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content arp-modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <span className="modal-icon">⚡</span>
            <h2>WORKSTATION ARPEGGIATOR</h2>
          </div>
          <button className="modal-close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="arp-modal-body">
          {/* Main Power & Latch Row */}
          <div className="arp-main-toggles">
            <button
              className={`arp-power-btn ${arpState.enabled ? 'active' : ''}`}
              onClick={() => arpeggiator.toggle()}
            >
              <div className="arp-led" />
              <span>ARPEGGIATOR {arpState.enabled ? 'ON' : 'OFF'}</span>
            </button>

            <button
              className={`arp-latch-btn ${arpState.latch ? 'active' : ''}`}
              onClick={() => arpeggiator.setLatch(!arpState.latch)}
            >
              LATCH (HOLD)
            </button>
          </div>

          {/* BPM & Tempo Controls */}
          <div className="arp-section-card">
            <div className="arp-card-title">TEMPO & CLOCK</div>
            <div className="arp-tempo-row">
              <div className="arp-bpm-display">
                <span className="arp-bpm-value">{arpState.bpm}</span>
                <span className="arp-bpm-label">BPM</span>
              </div>
              <input
                type="range"
                min="50"
                max="220"
                value={arpState.bpm}
                onChange={(e) => arpeggiator.setBpm(parseInt(e.target.value, 10))}
                className="arp-bpm-slider"
              />
              <button className="arp-tap-btn" onClick={handleTapTempo}>
                TAP TEMPO
              </button>
            </div>
          </div>

          {/* Rates */}
          <div className="arp-section-card">
            <div className="arp-card-title">STEP RESOLUTION</div>
            <div className="arp-btn-group">
              {RATES.map((r) => (
                <button
                  key={r}
                  className={`arp-pill-btn ${arpState.rate === r ? 'active' : ''}`}
                  onClick={() => arpeggiator.setRate(r)}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {/* Patterns */}
          <div className="arp-section-card">
            <div className="arp-card-title">PLAYBACK PATTERN</div>
            <div className="arp-btn-group">
              {PATTERNS.map((p) => (
                <button
                  key={p.id}
                  className={`arp-pill-btn ${arpState.pattern === p.id ? 'active' : ''}`}
                  onClick={() => arpeggiator.setPattern(p.id)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Octave Range */}
          <div className="arp-section-card">
            <div className="arp-card-title">OCTAVE RANGE</div>
            <div className="arp-btn-group">
              {[1, 2, 3].map((oct) => (
                <button
                  key={oct}
                  className={`arp-pill-btn ${arpState.octaves === oct ? 'active' : ''}`}
                  onClick={() => arpeggiator.setOctaves(oct)}
                >
                  {oct} OCT
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button className="primary-action-btn" onClick={onClose}>
            DONE
          </button>
        </div>
      </div>
    </div>
  );
};
