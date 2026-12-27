import React, { useEffect, useRef } from 'react';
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
  /** Remote controller: patches are edited on the host, so only RESET (reload) is offered */
  remoteMode?: boolean;
}

const CATEGORIES = [
  { id: 'ALL', label: 'ALL' },
  { id: 'FAV', label: '★ FAV' },
  { id: 'WORSHIP', label: 'WORSHIP' },
  { id: 'STAGE', label: 'STAGE' },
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
  remoteMode = false,
}) => {
  const filteredPatches = allPatches.filter((p) => {
    if (selectedCategory === 'FAV') {
      return favorites.includes(p.id);
    }
    return selectedCategory === 'ALL' || p.category.toUpperCase() === selectedCategory;
  });

  // Keep the selected patch visible when it changes (LCD arrows, MIDI program change, remote).
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>('[data-active]');
    if (!list || !row) return;
    const top = row.offsetTop; // .patch-list is position: relative
    if (top < list.scrollTop || top + row.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTo({ top: top - list.clientHeight / 2 + row.offsetHeight / 2, behavior: 'smooth' });
    }
  }, [currentPatch.id, selectedCategory]);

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
          {!remoteMode && (
          <button
            className="module-action-btn customize-btn"
            onClick={onOpenCustomize}
            disabled={!engineStarted || isLoading}
            title="Customize sound layers & effects"
          >
            CUSTOMIZE
          </button>
          )}
          <button
            className="module-action-btn"
            onClick={onResetPatch}
            disabled={!engineStarted || isLoading}
            title="Reset to default settings"
          >
            RESET
          </button>
          {!remoteMode && (
          <button
            className="module-action-btn save-btn"
            onClick={onSavePatch}
            disabled={!engineStarted || isLoading}
            title="Save current patch settings"
          >
            SAVE
          </button>
          )}
          {!remoteMode && currentPatch.id.startsWith('user-') && onDeletePatch && (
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

      {/* Browser: category sidebar + patch list */}
      <div className="patch-browser">
        <div className="patch-cat-list" role="tablist" aria-label="Patch categories">
          {CATEGORIES.map((cat) => {
            const count =
              cat.id === 'ALL'
                ? allPatches.length
                : cat.id === 'FAV'
                ? favorites.filter((id) => allPatches.some((p) => p.id === id)).length
                : allPatches.filter((p) => p.category.toUpperCase() === cat.id).length;
            if (count === 0 && cat.id !== 'ALL' && cat.id !== 'FAV') return null;

            const isActive = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                role="tab"
                aria-selected={isActive}
                className={`patch-cat-row ${isActive ? 'active' : ''} ${cat.id === 'FAV' ? 'fav' : ''} ${cat.id === 'WORSHIP' ? 'worship' : ''}`}
                onClick={() => onSelectCategory(cat.id)}
              >
                <span className="patch-cat-name">{cat.label}</span>
                <span className="patch-cat-count">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="patch-list" ref={listRef}>
          {selectedCategory === 'FAV' && filteredPatches.length === 0 ? (
            <div className="empty-favorites-notice">
              <span className="empty-fav-icon">★</span>
              <div className="empty-fav-title">No Favorite Patches Yet</div>
              <div className="empty-fav-desc">
                Tap the ★ on any patch row or on the top LCD display to add it to your Live Favorites.
              </div>
            </div>
          ) : (
            filteredPatches.map((patch, idx) => {
              const isActive = currentPatch.id === patch.id;
              const isFav = favorites.includes(patch.id);
              return (
                <div
                  key={patch.id}
                  role="button"
                  tabIndex={engineStarted && !isLoading ? 0 : -1}
                  aria-pressed={isActive}
                  aria-disabled={!engineStarted || isLoading}
                  data-active={isActive || undefined}
                  className={`patch-row ${isActive ? 'active' : ''} ${!engineStarted || isLoading ? 'disabled' : ''}`}
                  onClick={() => engineStarted && !isLoading && onSelectPatch(patch)}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && engineStarted && !isLoading) {
                      e.preventDefault();
                      onSelectPatch(patch);
                    }
                  }}
                  title={patch.description}
                >
                  <span className="patch-row-num">{String(idx + 1).padStart(2, '0')}</span>
                  <span className="patch-row-name">{patch.name}</span>
                  {selectedCategory !== patch.category.toUpperCase() && (
                    <span className="patch-row-cat">{patch.category}</span>
                  )}
                  <span className="patch-row-layers">{patch.layers.length}L</span>
                  <button
                    type="button"
                    className={`patch-row-fav ${isFav ? 'active' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(patch.id);
                    }}
                    title={isFav ? 'Remove from favorites' : 'Add to favorites'}
                    aria-label={isFav ? `Remove ${patch.name} from favorites` : `Add ${patch.name} to favorites`}
                  >
                    ★
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
