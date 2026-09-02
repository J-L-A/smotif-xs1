import React, { useState, useEffect } from 'react';
import {
  edirolRack,
  EDIROL_CATALOG,
  EDIROL_PRESETS,
  type EdirolSlot,
  type EdirolPreset,
} from '../../audio/edirol';

interface EdirolRackProps {
  isOpen: boolean;
  onClose: () => void;
}

export const EdirolRack: React.FC<EdirolRackProps> = ({ isOpen, onClose }) => {
  const [slots, setSlots] = useState<EdirolSlot[]>(edirolRack.state);
  const [isPowered, setIsPowered] = useState<boolean>(edirolRack.enabled);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('edirol-luny-perreo');

  useEffect(() => {
    return edirolRack.subscribe((updatedSlots, enabled) => {
      setSlots(updatedSlots);
      setIsPowered(enabled);
    });
  }, []);

  if (!isOpen) return null;

  const handleSelectPreset = (preset: EdirolPreset) => {
    setSelectedPresetId(preset.id);
    edirolRack.loadPreset(preset);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content edirol-rack-chassis" onClick={(e) => e.stopPropagation()}>
        {/* Rack Ears Left / Right */}
        <div className="rack-ear rack-ear-left">
          <div className="rack-screw" />
          <div className="rack-screw" />
        </div>

        <div className="edirol-rack-main">
          {/* Top Vintage Rack Header */}
          <div className="edirol-header">
            <div className="edirol-brand-group">
              <div className="edirol-logo-badge">
                <span className="edirol-logo-text">EDIROL</span>
                <span className="edirol-hq-tag">HQ-OR</span>
              </div>
              <div className="edirol-title-desc">
                <h1>ORCHESTRAL MODULE v1.2</h1>
                <span className="edirol-subtitle">16-BIT MULTI-TIMBRAL EXPANSION RACK</span>
              </div>
            </div>

            {/* Quick Preset Selector */}
            <div className="edirol-preset-box">
              <span className="edirol-preset-lbl">RACK PRESET:</span>
              <select
                value={selectedPresetId}
                onChange={(e) => {
                  const p = EDIROL_PRESETS.find((pr) => pr.id === e.target.value);
                  if (p) handleSelectPreset(p);
                }}
                className="edirol-preset-select"
              >
                {EDIROL_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Master Power & Close */}
            <div className="edirol-top-controls">
              <button
                className={`edirol-power-btn ${isPowered ? 'active' : ''}`}
                onClick={() => edirolRack.togglePower()}
                title="Toggle Edirol Orchestral Rack Engine"
              >
                <div className="edirol-power-led" />
                <span>POWER {isPowered ? 'ON' : 'STANDBY'}</span>
              </button>

              <button className="modal-close-btn" onClick={onClose} title="Close Expansion View">
                ✕
              </button>
            </div>
          </div>

          {/* Preset Description Strip */}
          <div className="edirol-desc-strip">
            <span className="edirol-desc-icon">🎻</span>
            <span className="edirol-desc-text">
              {EDIROL_PRESETS.find((p) => p.id === selectedPresetId)?.description ||
                '8-Part Multi-Timbral Orchestral Rack Expansion for SMOTIF XS 1'}
            </span>
          </div>

          {/* 8-Part Slot Matrix */}
          <div className={`edirol-slots-container ${!isPowered ? 'rack-disabled' : ''}`}>
            <div className="edirol-slots-grid">
              {slots.map((slot) => (
                <div
                  key={slot.id}
                  className={`edirol-slot-card ${slot.active ? 'active' : 'inactive'} ${slot.muted ? 'muted' : ''} ${slot.solo ? 'solo' : ''}`}
                >
                  {/* Slot Header */}
                  <div className="edirol-slot-header">
                    <div className="edirol-slot-num-badge">
                      <button
                        className={`edirol-slot-toggle ${slot.active ? 'active' : ''}`}
                        onClick={() => edirolRack.toggleSlotActive(slot.id)}
                        title="Toggle Slot"
                      >
                        {slot.id}
                      </button>
                    </div>

                    <div className="edirol-slot-cat-badge" style={{ borderColor: slot.color, color: slot.color }}>
                      {slot.category.toUpperCase()}
                    </div>

                    <div className="edirol-slot-mute-solo">
                      <button
                        className={`edirol-ms-btn mute ${slot.muted ? 'active' : ''}`}
                        onClick={() => edirolRack.toggleMute(slot.id)}
                        title="Mute Part"
                      >
                        M
                      </button>
                      <button
                        className={`edirol-ms-btn solo ${slot.solo ? 'active' : ''}`}
                        onClick={() => edirolRack.toggleSolo(slot.id)}
                        title="Solo Part"
                      >
                        S
                      </button>
                    </div>
                  </div>

                  {/* Instrument Selector */}
                  <div className="edirol-inst-selector">
                    <select
                      value={slot.instrumentKey}
                      onChange={(e) => edirolRack.setSlotInstrument(slot.id, e.target.value)}
                      className="edirol-select-inst"
                      disabled={!slot.active}
                    >
                      {EDIROL_CATALOG.map((item) => (
                        <option key={item.key} value={item.key}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Slot Controls (Vol, Pan, Rev, Oct) */}
                  <div className="edirol-slot-controls">
                    <div className="edirol-ctrl-col">
                      <span className="edirol-ctrl-lbl">VOL</span>
                      <input
                        type="range"
                        min="0"
                        max="127"
                        value={slot.volume}
                        onChange={(e) => edirolRack.setSlotVolume(slot.id, parseInt(e.target.value, 10))}
                        className="edirol-slider-vol"
                        disabled={!slot.active}
                      />
                      <span className="edirol-val-txt">{slot.volume}</span>
                    </div>

                    <div className="edirol-ctrl-col">
                      <span className="edirol-ctrl-lbl">PAN</span>
                      <input
                        type="range"
                        min="-1"
                        max="1"
                        step="0.1"
                        value={slot.pan}
                        onChange={(e) => edirolRack.setSlotPan(slot.id, parseFloat(e.target.value))}
                        className="edirol-slider-pan"
                        disabled={!slot.active}
                      />
                      <span className="edirol-val-txt">
                        {slot.pan === 0 ? 'C' : slot.pan < 0 ? `L${Math.round(Math.abs(slot.pan) * 50)}` : `R${Math.round(slot.pan * 50)}`}
                      </span>
                    </div>

                    <div className="edirol-ctrl-col">
                      <span className="edirol-ctrl-lbl">REV</span>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={slot.reverbSend}
                        onChange={(e) => edirolRack.setSlotReverb(slot.id, parseFloat(e.target.value))}
                        className="edirol-slider-rev"
                        disabled={!slot.active}
                      />
                      <span className="edirol-val-txt">{Math.round(slot.reverbSend * 100)}%</span>
                    </div>

                    <div className="edirol-ctrl-col">
                      <span className="edirol-ctrl-lbl">OCT</span>
                      <div className="edirol-oct-stepper">
                        <button
                          className="edirol-oct-btn"
                          onClick={() => edirolRack.setSlotOctave(slot.id, slot.octaveShift - 1)}
                          disabled={slot.octaveShift <= -2 || !slot.active}
                        >
                          -
                        </button>
                        <span className="edirol-oct-val">{slot.octaveShift >= 0 ? `+${slot.octaveShift}` : slot.octaveShift}</span>
                        <button
                          className="edirol-oct-btn"
                          onClick={() => edirolRack.setSlotOctave(slot.id, slot.octaveShift + 1)}
                          disabled={slot.octaveShift >= 2 || !slot.active}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom Rack Footer */}
          <div className="edirol-footer">
            <div className="edirol-footer-left">
              <span className="edirol-status-indicator">
                {isPowered ? '● HQ ORCHESTRAL ENGINE ONLINE' : '○ ENGINE IN STANDBY (ZERO CPU USAGE)'}
              </span>
            </div>
            <div className="edirol-footer-right">
              <button className="edirol-panic-btn" onClick={() => edirolRack.stopAll()}>
                ALL NOTES OFF
              </button>
              <button className="primary-action-btn" onClick={onClose}>
                CLOSE RACK
              </button>
            </div>
          </div>
        </div>

        {/* Rack Ears Right */}
        <div className="rack-ear rack-ear-right">
          <div className="rack-screw" />
          <div className="rack-screw" />
        </div>
      </div>
    </div>
  );
};
