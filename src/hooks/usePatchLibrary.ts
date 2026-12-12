import { useCallback, useMemo, useState } from 'react';
import { MULTI_PATCHES, type MultiPatch } from '../audio/patches';

const USER_PATCHES_KEY = 'smotif-user-patches';
const FAVORITES_KEY = 'smotif-favorite-patches';
const DEFAULT_FAVORITES = ['tws-hillsong-grand', 'tws-elevation-shimmer', 'worship-master'];

function load<T>(key: string, fallback: T): T {
  try {
    const saved = localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : fallback;
  } catch {
    return fallback;
  }
}

function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked (private mode): keep working in memory.
  }
}

/** Factory + user patches and favorites, persisted to localStorage. */
export function usePatchLibrary() {
  const [userPatches, setUserPatches] = useState<MultiPatch[]>(() => load(USER_PATCHES_KEY, []));
  const [favorites, setFavorites] = useState<string[]>(() => load(FAVORITES_KEY, DEFAULT_FAVORITES));

  const allPatches = useMemo(() => [...MULTI_PATCHES, ...userPatches], [userPatches]);

  const toggleFavorite = useCallback((patchId: string) => {
    setFavorites((prev) => {
      const next = prev.includes(patchId) ? prev.filter((id) => id !== patchId) : [...prev, patchId];
      save(FAVORITES_KEY, next);
      return next;
    });
  }, []);

  /** Replaces the user patch with the same id, or appends it if new. */
  const upsertUserPatch = useCallback((patch: MultiPatch) => {
    setUserPatches((prev) => {
      const exists = prev.some((p) => p.id === patch.id);
      const next = exists ? prev.map((p) => (p.id === patch.id ? patch : p)) : [...prev, patch];
      save(USER_PATCHES_KEY, next);
      return next;
    });
  }, []);

  const removeUserPatch = useCallback((patchId: string) => {
    setUserPatches((prev) => {
      const next = prev.filter((p) => p.id !== patchId);
      save(USER_PATCHES_KEY, next);
      return next;
    });
  }, []);

  return { userPatches, allPatches, favorites, toggleFavorite, upsertUserPatch, removeUserPatch };
}
