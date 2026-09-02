import React, { useState, useEffect } from 'react';
import {
  edirolRack,
  EDIROL_CATALOG,
  EDIROL_PRESETS,
  type EdirolSlot,
  type EdirolPreset,
} from '../../audio/edirol';

interface DarkSideEdirolStationProps {
  onExitDarkSide: () => void;
  layerWithSmotif: boolean;
  onToggleLayerWithSmotif: () => void;
}

export const DarkSideEdirolStation: React.FC<DarkSideEdirolStationProps> = ({
  onExitDarkSide,
  layerWithSmotif,
  onToggleLayerWithSmotif,
}) => {
  const [slots, setSlots] = useState<EdirolSlot[]>(edirolRack.state);
  const [isPowered, setIsPowered] = useState<boolean>(edirolRack.enabled);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('edirol-luny-perreo');

  useEffect(() => {
    return edirolRack.subscribe((updatedSlots, enabled) => {
      setSlots(updatedSlots);
      setIsPowered(enabled);
    });
  }, []);

  const handleSelectPreset = (preset: EdirolPreset) => {
    setSelectedPresetId(preset.id);
    edirolRack.loadPreset(preset);
  };

  return (
    <div className="dark-side-station">
      {/* Top Station Header */}
      <div className="dark-side-header">
        <div className="dark-side-brand-row">
          <div className="dark-side-badge">
            <span className="dark-side-logo-text">EDIROL</span>
            <span className="dark-side-tag">HQ-OR v1.2</span>
          </div>
          <div className="dark-side-title-col">
            <h2>DARK SIDE • ORCHESTRAL WORKSTATION</h2>
            <span className="dark-side-sub">8-PART MULTI-TIMBRAL EXPANSION RACK</span>
          </div>
        </div>

        {/* Preset Selector */}
        <div className="dark-side-preset-selector">
          <span className="dark-side-preset-label">ORCHESTRAL PRESET:</span>
          <select
            value={selectedPresetId}
            onChange={(e) => {
              const p = EDIROL_PRESETS.find((pr) => pr.id === e.target.value);
              if (p) handleSelectPreset(p);
            }}
            className="dark-side-select"
          >
            {EDIROL_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        {/* Routing & Power Controls */}
        <div className="dark-side-actions">
          <button
            className={`dark-side-routing-btn ${layerWithSmotif ? 'active' : ''}`}
            onClick={onToggleLayerWithSmotif}
            title="Layer with SMOTIF XS 1 Synth or play Edirol exclusively"
          >
            <div className="dark-side-led" />
            <span>{layerWithSmotif ? 'LAYER + SMOTIF' : 'EDIROL SOLO'}</span>
          </button>

          <button
            className={`dark-side-power-btn ${isPowered ? 'active' : ''}`}
            onClick={() => edirolRack.togglePower()}
            title="Toggle Edirol Engine Power"
          >
            <div className="dark-side-led green" />
            <span>{isPowered ? 'POWER ON' : 'STANDBY'}</span>
          </button>

          <button className="dark-side-exit-btn" onClick={onExitDarkSide} title="Return to Light SMOTIF XS 1 Mode">
            <span>☀️ SMOTIF XS 1</span>
          </button>
        </div>
      </div>

      {/* Preset Description Bar */}
      <div className="dark-side-desc-bar">
        <span className="dark-side-desc-icon">🎻</span>
        <span className="dark-side-desc-text">
          {EDIROL_PRESETS.find((p) => p.id === selectedPresetId)?.description ||
            '8-Part Multi-Timbral Orchestral Rack Expansion for SMOTIF XS 1'}
        </span>
      </div>

      {/* 8-Part Channel Strips Grid */}
      <div className={`dark-side-grid-wrapper ${!isPowered ? 'station-disabled' : ''}`}>
        <div className="dark-side-grid">
          {slots.map((slot) => (
            <div
              key={slot.id}
              className={`dark-side-card ${slot.active ? 'active' : 'inactive'} ${slot.muted ? 'muted' : ''} ${slot.solo ? 'solo' : ''}`}
            >
              {/* Card Top */}
              <div className="dark-side-card-top">
                <button
                  className={`dark-side-slot-num ${slot.active ? 'active' : ''}`}
                  onClick={() => edirolRack.toggleSlotActive(slot.id)}
                  title="Toggle Slot Active"
                >
                  {slot.id}
                </button>

                <div className="dark-side-cat-pill" style={{ borderColor: slot.color, color: slot.color }}>
                  {slot.category.toUpperCase()}
                </div>

                <div className="dark-side-ms-group">
                  <button
                    className={`dark-side-ms-btn mute ${slot.muted ? 'active' : ''}`}
                    onClick={() => edirolRack.toggleMute(slot.id)}
                    title="Mute Channel"
                  >
                    M
                  </button>
                  <button
                    className={`dark-side-ms-btn solo ${slot.solo ? 'active' : ''}`}
                    onClick={() => edirolRack.toggleSolo(slot.id)}
                    title="Solo Channel"
                  >
                    S
                  </button>
                </div>
              </div>

              {/* Instrument Select */}
              <div className="dark-side-inst-box">
                <select
                  value={slot.instrumentKey}
                  onChange={(e) => edirolRack.setSlotInstrument(slot.id, e.target.value)}
                  className="dark-side-inst-dropdown"
                  disabled={!slot.active}
                >
                  {EDIROL_CATALOG.map((item) => (
                    <option key={item.key} value={item.key}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Sliders Grid */}
              <div className="dark-side-sliders-grid">
                <div className="dark-side-slider-col">
                  <span className="dark-side-lbl">VOL</span>
                  <input
                    type="range"
                    min="0"
                    max="127"
                    value={slot.volume}
                    onChange={(e) => edirolRack.setSlotVolume(slot.id, parseInt(e.target.value, 10))}
                    className="dark-side-slider-input"
                    disabled={!slot.active}
                  />
                  <span className="dark-side-val">{slot.volume}</span>
                </div>

                <div className="dark-side-slider-col">
                  <span className="dark-side-lbl">PAN</span>
                  <input
                    type="range"
                    min="-1"
                    max="1"
                    step="0.1"
                    value={slot.pan}
                    onChange={(e) => edirolRack.setSlotPan(slot.id, parseFloat(e.target.value))}
                    className="dark-side-slider-input pan"
                    disabled={!slot.active}
                  />
                  <span className="dark-side-val">
                    {slot.pan === 0 ? 'C' : slot.pan < 0 ? `L${Math.round(Math.abs(slot.pan) * 50)}` : `R${Math.round(slot.pan * 50)}`}
                  </span>
                </div>

                <div className="dark-side-slider-col">
                  <span className="dark-side-lbl">REV</span>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={slot.reverbSend}
                    onChange={(e) => edirolRack.setSlotReverb(slot.id, parseFloat(e.target.value))}
                    className="dark-side-slider-input rev"
                    disabled={!slot.active}
                  />
                  <span className="dark-side-val">{Math.round(slot.reverbSend * 100)}%</span>
                </div>

                <div className="dark-side-slider-col">
                  <span className="dark-side-lbl">OCT</span>
                  <div className="dark-side-oct-stepper">
                    <button
                      className="dark-side-oct-btn"
                      onClick={() => edirolRack.setSlotOctave(slot.id, slot.octaveShift - 1)}
                      disabled={slot.octaveShift <= -2 || !slot.active}
                    >
                      -
                    </button>
                    <span className="dark-side-oct-val">{slot.octaveShift >= 0 ? `+${slot.octaveShift}` : slot.octaveShift}</span>
                    <button
                      className="dark-side-oct-btn"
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
    </div>
  );
};
