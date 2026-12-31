// Preload: the only bridge between the web app and the desktop shell.
// CommonJS on purpose: Electron runs sandboxed preloads as plain scripts, not ES
// modules, so an `import` here would make the whole bridge silently fail to load.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  platform: process.platform,
  // { exclusive: boolean, platform: string }
  getAudioSettings: () => ipcRenderer.invoke('audio:get-settings'),
  // Saves the choice and restarts the app (Chromium reads it only at startup)
  setExclusiveAudio: (on) => ipcRenderer.invoke('audio:set-exclusive', !!on),
  audioStarted: () => ipcRenderer.send('audio:started'),
  toggleFullscreen: () => ipcRenderer.invoke('window:toggle-fullscreen'),
});
