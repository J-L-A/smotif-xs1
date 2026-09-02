import React from 'react';
import type { MultiPatch } from '../../audio/engine';

interface PatchSelectorBarProps {
  allPatches: MultiPatch[];
  currentPatch: MultiPatch;
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  onSelectPatch: (patch: MultiPatch) => void;
  onOpenCustomize: () => void;
  onResetPatch: () => void;
  onSavePatch: () => void;
  onDeletePatch?: (patchId: string) => void;
  engineStarted: boolean;
  isLoading: boolean;
}

const CATEGORIES = [
  { id: 'ALL', label: 'ALL' },
  { id: 'REGGAETON', label: 'REGGAETON' },
  { id: 'KORG', label: 'KORG' },
  { id: 'NEXUS', label: 'NEXUS' },
  { id: 'PIANO', label: 'PIANO' },
  { id: 'E.PIANO', label: 'E.PIANO' },
  { id: 'KEYS', label: 'KEYS' },
  { id: 'ORCHESTRAL', label: 'ORCH' },
  { id: 'STRINGS', label: 'STRINGS' },
  { id: 'SYNTH', label: 'SYNTH' },
  { id: 'ORGAN', label: 'ORGAN' },
  { id: 'PAD', label: 'PAD' },
  { id: 'USER', label: 'USER' },
];

export const PatchSelectorBar: React.FC<PatchSelectorBarProps> = ({
  allPatches,
  currentPatch,
  selectedCategory,
  onSelectCategory,
  onSelectPatch,
  onOpenCustomize,
  onResetPatch,
  onSavePatch,
  onDeletePatch,
  engineStarted,
  isLoading,
}) => {
  const filteredPatches = allPatches.filter(
    (p) => selectedCategory === 'ALL' || p.category.toUpperCase() === selectedCategory
  );

  return (
    <div className="patch-module-panel">
      {/* Module Header */}
      <div className="module-header">
        <div className="module-title-wrap">
          <div className="module-led cyan-led active" />
          <span className="module-badge">PATCHES</span>
        </div>

        {/* Quick Actions */}
        <div className="module-actions">
          <button
            className="module-action-btn customize-btn"
            onClick={onOpenCustomize}
            disabled={!engineStarted || isLoading}
            title="Customize sound layers & effects"
          >
            <span className="action-icon">⚙</span> CUSTOMIZE
          </button>
          <button
            className="module-action-btn"
            onClick={onResetPatch}
            disabled={!engineStarted || isLoading}
            title="Reset to default settings"
          >
            RESET
          </button>
          <button
            className="module-action-btn save-btn"
            onClick={onSavePatch}
            disabled={!engineStarted || isLoading}
            title="Save current patch settings"
          >
            SAVE
          </button>
          {currentPatch.id.startsWith('user-') && onDeletePatch && (
            <button
              className="module-action-btn delete-btn"
              onClick={() => onDeletePatch(currentPatch.id)}
              disabled={!engineStarted || isLoading}
              title="Delete this custom preset"
            >
              DEL
            </button>
          )}
        </div>
      </div>

      {/* Category Tabs */}
      <div className="patch-category-bar">
        {CATEGORIES.map((cat) => {
          const count =
            cat.id === 'ALL'
              ? allPatches.length
              : allPatches.filter((p) => p.category.toUpperCase() === cat.id).length;
          if (count === 0 && cat.id !== 'ALL') return null;

          const isActive = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              className={`patch-cat-tab ${isActive ? 'active' : ''}`}
              onClick={() => onSelectCategory(cat.id)}
            >
              <span className="cat-label">{cat.label}</span>
              <span className="cat-badge">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Presets Grid */}
      <div className="preset-grid-container">
        <div className="preset-grid">
          {filteredPatches.map((patch) => {
            const isActive = currentPatch.id === patch.id;
            return (
              <button
                key={patch.id}
                className={`preset-card ${isActive ? 'active' : ''}`}
                onClick={() => onSelectPatch(patch)}
                disabled={!engineStarted || isLoading}
                title={patch.description}
              >
                <div className="preset-card-top">
                  <span className="preset-category-tag">{patch.category}</span>
                  <span className="preset-layers-tag">{patch.layers.length}L</span>
                </div>
                <div className="preset-card-name">{patch.name}</div>
                {isActive && <div className="preset-active-indicator" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
