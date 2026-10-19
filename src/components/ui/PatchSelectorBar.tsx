import React from 'react';
import type { MultiPatch } from '../../audio/engine';

interface PatchSelectorBarProps {
  allPatches: MultiPatch[];
  currentPatch: MultiPatch;
  selectedCategory: string;
  favorites: string[];
  onSelectCategory: (category: string) => void;
  onSelectPatch: (patch: MultiPatch) => void;
  onToggleFavorite: (patchId: string) => void;
  onOpenCustomize: () => void;
  onResetPatch: () => void;
  onSavePatch: () => void;
  onDeletePatch?: (patchId: string) => void;
  engineStarted: boolean;
  isLoading: boolean;
}

const CATEGORIES = [
  { id: 'ALL', label: 'ALL' },
  { id: 'FAV', label: '★ FAV' },
  { id: 'WORSHIP', label: 'WORSHIP' },
  { id: 'PIANO', label: 'PIANO' },
  { id: 'E.PIANO', label: 'E.PIANO' },
  { id: 'KEYS', label: 'KEYS' },
  { id: 'ORCHESTRAL', label: 'ORCH' },
  { id: 'STRINGS', label: 'STRINGS' },
  { id: 'SYNTH', label: 'SYNTH' },
  { id: 'ORGAN', label: 'ORGAN' },
  { id: 'PAD', label: 'PAD' },
  { id: 'KORG', label: 'KORG' },
  { id: 'NEXUS', label: 'NEXUS' },
  { id: 'REGGAETON', label: 'REGGAETON' },
  { id: 'USER', label: 'USER' },
];

export const PatchSelectorBar: React.FC<PatchSelectorBarProps> = ({
  allPatches,
  currentPatch,
  selectedCategory,
  favorites,
  onSelectCategory,
  onSelectPatch,
  onToggleFavorite,
  onOpenCustomize,
  onResetPatch,
  onSavePatch,
  onDeletePatch,
  engineStarted,
  isLoading,
}) => {
  const filteredPatches = allPatches.filter((p) => {
    if (selectedCategory === 'FAV') {
      return favorites.includes(p.id);
    }
    return selectedCategory === 'ALL' || p.category.toUpperCase() === selectedCategory;
  });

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
            CUSTOMIZE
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
              : cat.id === 'FAV'
              ? allPatches.filter((p) => favorites.includes(p.id)).length
              : allPatches.filter((p) => p.category.toUpperCase() === cat.id).length;
          if (count === 0 && cat.id !== 'ALL' && cat.id !== 'FAV') return null;

          const isActive = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              className={`patch-cat-tab ${isActive ? 'active' : ''} ${cat.id === 'FAV' ? 'fav-cat-tab' : ''} ${cat.id === 'WORSHIP' ? 'worship-cat-tab' : ''}`}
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
        {selectedCategory === 'FAV' && filteredPatches.length === 0 ? (
          <div className="empty-favorites-notice">
            <span className="empty-fav-icon">★</span>
            <div className="empty-fav-title">No Favorite Patches Yet</div>
            <div className="empty-fav-desc">
              Click the ★ star on any sound card or on the top LCD display to add it to your Live Favorites.
            </div>
          </div>
        ) : (
          <div className="preset-grid">
            {filteredPatches.map((patch) => {
              const isActive = currentPatch.id === patch.id;
              const isFav = favorites.includes(patch.id);
              return (
                <button
                  key={patch.id}
                  className={`preset-card ${isActive ? 'active' : ''} ${isFav ? 'favorited' : ''}`}
                  onClick={() => onSelectPatch(patch)}
                  disabled={!engineStarted || isLoading}
                  title={patch.description}
                >
                  <div className="preset-card-top">
                    <span className="preset-category-tag">{patch.category}</span>
                    <div className="preset-card-top-right">
                      <span className="preset-layers-tag">{patch.layers.length}L</span>
                      <button
                        type="button"
                        className={`preset-fav-btn ${isFav ? 'active' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(patch.id);
                        }}
                        title={isFav ? 'Remove from favorites' : 'Add to favorites'}
                        aria-label="Toggle favorite"
                      >
                        ★
                      </button>
                    </div>
                  </div>
                  <div className="preset-card-name">{patch.name}</div>
                  {isActive && <div className="preset-active-indicator" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
