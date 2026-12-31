/** Bridge exposed by electron/preload.cjs (undefined in the browser / PWA). */
export interface ElectronAPI {
  isElectron: true;
  platform: string;
  getAudioSettings: () => Promise<{ exclusive: boolean; platform: string }>;
  setExclusiveAudio: (on: boolean) => Promise<void>;
  audioStarted: () => void;
  toggleFullscreen: () => Promise<boolean>;
}

export const electronAPI: ElectronAPI | undefined =
  typeof window !== 'undefined' ? (window as unknown as { electronAPI?: ElectronAPI }).electronAPI : undefined;

/** True inside the installed desktop app. Falls back to the user agent so the
 *  download prompts stay hidden even if the preload bridge failed to load. */
export const IS_DESKTOP_APP =
  electronAPI?.isElectron === true ||
  (typeof navigator !== 'undefined' && /\bElectron\//.test(navigator.userAgent));

export const IS_WINDOWS_DESKTOP = IS_DESKTOP_APP && (electronAPI?.platform ?? '') === 'win32';
