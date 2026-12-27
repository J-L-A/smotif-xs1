import React, { useState } from 'react';
import {
  engine,
  INSTRUMENT_CATALOG,
  type MultiPatch,
  type LayerConfig,
  type LayerType,
  type InstrumentInfo,
} from '../../audio/engine';

interface CustomizeModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPatch: MultiPatch;
  onSaveAsPatch: (patchName: string, layers: LayerConfig[]) => void;
}

export const CustomizeModal: React.FC<CustomizeModalProps> = ({
  isOpen,
  onClose,
  currentPatch,
  onSaveAsPatch,
}) => {
  const [patchName, setPatchName] = useState(currentPatch.name);
  const [activeLayers, setActiveLayers] = useState<LayerConfig[]>(() =>
    engine.layers.map((l) => ({
      type: l.type,
      label: l.label,
      color: l.color,
      defaultVolume: l.volume,
      defaultReverbSend: l.reverbSend,
      octaveShift: l.octaveShift,
      pan: l.pan,
      attack: l.attack,
      release: l.release,
      tone: l.tone,
      keyLow: l.keyLow,
      keyHigh: l.keyHigh,
    }))
  );
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [isAddingSound, setIsAddingSound] = useState(false);

  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  const [prevPatchId, setPrevPatchId] = useState(currentPatch.id);

  // Sync state whenever modal opens or patch changes without cascading effect renders
  if ((isOpen && !prevIsOpen) || (isOpen && currentPatch.id !== prevPatchId)) {
    setPrevIsOpen(isOpen);
    setPrevPatchId(currentPatch.id);
    setPatchName(currentPatch.name.endsWith('(Custom)') ? currentPatch.name : `${currentPatch.name} (Custom)`);
    setActiveLayers(
      engine.layers.map((l) => ({
        type: l.type,
        label: l.label,
        color: l.color,
        defaultVolume: l.volume,
        defaultReverbSend: l.reverbSend,
        octaveShift: l.octaveShift,
        pan: l.pan,
        attack: l.attack,
        release: l.release,
        tone: l.tone,
        keyLow: l.keyLow,
        keyHigh: l.keyHigh,
      }))
    );
    setIsAddingSound(false);
  } else if (!isOpen && prevIsOpen) {
    setPrevIsOpen(false);
  }

  if (!isOpen) return null;

  const categories = [
    'All',
    'Pads & Ambience',
    'Pianos & Keys',
    'Strings & Orchestral',
    'Synths & Brass',
    'Mallets & Guitars',
    'Organ & Bass',
  ];

  const filteredCatalog = selectedCategory === 'All'
    ? INSTRUMENT_CATALOG
    : INSTRUMENT_CATALOG.filter((inst) => inst.category === selectedCategory);

  const handleAddInstrument = async (inst: InstrumentInfo) => {
    const newLayer: LayerConfig = {
      type: inst.type,
      label: inst.defaultLabel,
      color: inst.defaultColor,
      defaultVolume: 80,
      defaultReverbSend: 0.5,
      octaveShift: 0,
      pan: 0,
    };
    const updated = [...activeLayers, newLayer];
    setActiveLayers(updated);
    await engine.addLayer(newLayer);
    setIsAddingSound(false);
  };

  const handleRemoveLayer = (index: number) => {
    if (activeLayers.length <= 1) {
      alert('A patch must have at least one active sound layer.');
      return;
    }
    const updated = activeLayers.filter((_, i) => i !== index);
    setActiveLayers(updated);
    engine.removeLayer(index);
  };

  const handleOctaveChange = (index: number, shift: number) => {
    const updated = [...activeLayers];
    updated[index].octaveShift = shift;
    setActiveLayers(updated);
    engine.setLayerOctave(index, shift);
  };

  const handlePanChange = (index: number, pan: number) => {
    const updated = [...activeLayers];
    updated[index].pan = pan;
    setActiveLayers(updated);
    engine.setLayerPan(index, pan);
  };

  const handleTypeChange = async (index: number, newType: LayerType) => {
    const inst = INSTRUMENT_CATALOG.find((i) => i.type === newType);
    if (!inst) return;
    const updated = [...activeLayers];
    updated[index].type = newType;
    updated[index].label = inst.defaultLabel;
    updated[index].color = inst.defaultColor;
    setActiveLayers(updated);
    
    // Remove and re-add at same index or reload
    engine.removeLayer(index);
    await engine.addLayer(updated[index]);
  };

  const handleSave = () => {
    const nameToSave = patchName.trim() || 'Custom Patch';
    onSaveAsPatch(nameToSave, activeLayers);
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content customize-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <div className="modal-title-wrap">
            <span className="modal-badge">SMOTIF XS1</span>
            <h2>CUSTOMIZE PATCH & SOUND LAYERS</h2>
          </div>
          <button className="modal-close-btn" onClick={onClose}>×</button>
        </div>

        {/* Patch Name Input */}
        <div className="customize-patch-name-bar">
          <label>PATCH NAME</label>
          <input
            type="text"
            className="patch-name-input"
            value={patchName}
            onChange={(e) => setPatchName(e.target.value)}
            placeholder="e.g. Worship Grand + Lush Pad"
          />
        </div>

        {/* Quick Add Pad Shortcuts */}
        <div className="quick-pad-shortcuts">
          <span className="quick-shortcuts-label">QUICK ADD PAD:</span>
          <button
            className="quick-pad-btn"
            onClick={() => {
              const inst = INSTRUMENT_CATALOG.find((i) => i.type === 'pad-lush')!;
              handleAddInstrument(inst);
            }}
          >
            + Lush Sweep Pad
          </button>
          <button
            className="quick-pad-btn"
            onClick={() => {
              const inst = INSTRUMENT_CATALOG.find((i) => i.type === 'pad-halo')!;
              handleAddInstrument(inst);
            }}
          >
            + Halo Shimmer
          </button>
          <button
            className="quick-pad-btn"
            onClick={() => {
              const inst = INSTRUMENT_CATALOG.find((i) => i.type === 'pad-warm')!;
              handleAddInstrument(inst);
            }}
          >
            + Warm Analog
          </button>
          <button
            className="quick-pad-btn"
            onClick={() => {
              const inst = INSTRUMENT_CATALOG.find((i) => i.type === 'pad-choir')!;
              handleAddInstrument(inst);
            }}
          >
            + Space Choir
          </button>
          <button
            className="quick-pad-btn"
            onClick={() => {
              const inst = INSTRUMENT_CATALOG.find((i) => i.type === 'strings-ensemble')!;
              handleAddInstrument(inst);
            }}
          >
            + Symphonic Strings
          </button>
        </div>

        {/* Active Layers List */}
        <div className="customize-section-title">
          <span>ACTIVE SOUND LAYERS ({activeLayers.length})</span>
          <button
            className="add-sound-trigger-btn"
            onClick={() => setIsAddingSound(!isAddingSound)}
          >
            {isAddingSound ? '✕ Close Sound Browser' : '+ Add Sound From Catalog'}
          </button>
        </div>

        {/* Sound Browser / Catalog (Collapsible or Shown when adding) */}
        {isAddingSound && (
          <div className="sound-catalog-drawer">
            <div className="catalog-category-tabs">
              {categories.map((cat) => (
                <button
                  key={cat}
                  className={`category-tab ${selectedCategory === cat ? 'active' : ''}`}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="catalog-grid">
              {filteredCatalog.map((inst) => (
                <div
                  key={inst.type}
                  className="catalog-card"
                  onClick={() => handleAddInstrument(inst)}
                >
                  <div className="catalog-card-header">
                    <span className="catalog-tag" style={{ background: `${inst.defaultColor}22`, color: inst.defaultColor, borderColor: inst.defaultColor }}>
                      {inst.defaultLabel}
                    </span>
                    <span className="catalog-cat-name">{inst.category}</span>
                  </div>
                  <div className="catalog-inst-name">{inst.name}</div>
                  <div className="catalog-inst-desc">{inst.description}</div>
                  <div className="catalog-add-hint">+ Add Layer</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Layer Strips Editor */}
        <div className="active-layers-editor">
          {activeLayers.map((layer, idx) => {
            const instInfo = INSTRUMENT_CATALOG.find((i) => i.type === layer.type);
            return (
              <div key={`${layer.type}-${idx}`} className="layer-edit-row">
                <div className="layer-color-indicator" style={{ background: layer.color }} />
                
                <div className="layer-info-col">
                  <div className="layer-type-select-wrap">
                    <select
                      className="layer-type-dropdown"
                      value={layer.type}
                      onChange={(e) => handleTypeChange(idx, e.target.value as LayerType)}
                    >
                      {INSTRUMENT_CATALOG.map((i) => (
                        <option key={i.type} value={i.type}>
                          [{i.category}] {i.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <span className="layer-desc-text">{instInfo?.description}</span>
                </div>

                {/* Octave Shift Control */}
                <div className="layer-control-unit">
                  <span className="control-label">OCTAVE</span>
                  <div className="octave-button-group">
                    {[-2, -1, 0, 1, 2].map((oct) => (
                      <button
                        key={oct}
                        className={`oct-btn ${layer.octaveShift === oct ? 'active' : ''}`}
                        onClick={() => handleOctaveChange(idx, oct)}
                      >
                        {oct > 0 ? `+${oct}` : oct}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Pan Control */}
                <div className="layer-control-unit pan-unit">
                  <span className="control-label">
                    PAN: {layer.pan === 0 ? 'C' : layer.pan < 0 ? `L${Math.abs(Math.round(layer.pan * 100))}` : `R${Math.round(layer.pan * 100)}`}
                  </span>
                  <input
                    type="range"
                    min="-100"
                    max="100"
                    value={Math.round(layer.pan * 100)}
                    onChange={(e) => handlePanChange(idx, parseInt(e.target.value) / 100)}
                    className="pan-slider"
                  />
                </div>

                {/* Remove button */}
                <button
                  className="layer-remove-btn"
                  title="Remove sound layer"
                  onClick={() => handleRemoveLayer(idx)}
                >
                  ✕
                </button>
              </div>
            );
          })}
        </div>

        {/* Modal Footer */}
        <div className="modal-footer">
          <button className="modal-btn secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="modal-btn primary" onClick={handleSave}>
            Save As User Patch
          </button>
        </div>
      </div>
    </div>
  );
};
