// Preload script: safe bridge between renderer (web app) and Electron main process.
// Keeps contextIsolation: true while exposing only what the app needs.
import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  // Let the renderer detect it's running inside Electron for audio latency tuning
  isElectron: true,
  platform: process.platform,
  // Allow the app to request audio latency info from the system
  getAudioLatencyHint: () => 0, // 0 = minimum possible latency (vs 'interactive' in browser)
});
