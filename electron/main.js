import { app, BrowserWindow, shell, session } from 'electron';
import { fileURLToPath } from 'url';
import path from 'path';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ─── Low-latency audio (Windows) ──────────────────────────────────────────────
// Real latency gains come from two places:
//   1. `latencyHint: 0` on the AudioContext (see src/audio/engine.ts), which asks
//      for the smallest buffer the device supports.
//   2. The Chromium switches below.
// Typical output latency on a modern Windows 11 machine is ~10–20ms
// (driver-dependent), versus ~30–100ms in a regular browser tab.
app.commandLine.appendSwitch('audio-buffer-size', '256');
// WASAPI exclusive mode: bypasses the Windows shared-mode mixer. Other apps can't
// play through the same output device while SMOTIF is running.
app.commandLine.appendSwitch('enable-exclusive-audio');

// ─── GPU rasterization for a smooth UI ────────────────────────────────────────
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');

// ─── Disable background throttling ────────────────────────────────────────────
// Keeps timers (arpeggiator, drum machine, MIDI) running at full rate when the
// window is minimized or covered.
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-renderer-backgrounding');

const DIST = path.join(__dirname, '../dist');
const VITE_DEV_SERVER_URL = process.env.VITE_DEV_SERVER_URL;

let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1024,
    minHeight: 680,
    title: 'SMOTIF XS1 — Multi-Timbral Workstation',
    backgroundColor: '#1a1a1a',
    webPreferences: {
      // Allow Web Audio API without user gesture restriction (important for MIDI-triggered sound)
      autoplayPolicy: 'no-user-gesture-required',
      // Required for Web MIDI API access
      nodeIntegration: false,
      contextIsolation: true,
      // Allow SharedArrayBuffer (used by some audio worklets)
      experimentalFeatures: true,
    },
    // macOS-style look on Windows
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    show: false,
  });

  // Show only when fully loaded (avoids white flash)
  win.once('ready-to-show', () => {
    win.show();
    win.focus();
  });

  // Open external links in default browser, not in Electron
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  // Load app
  if (VITE_DEV_SERVER_URL) {
    win.loadURL(VITE_DEV_SERVER_URL);
    win.webContents.openDevTools({ mode: 'detach' });
  } else {
    win.loadFile(path.join(DIST, 'index.html'));
  }
}

// ─── COOP/COEP headers for SharedArrayBuffer support ─────────────────────────
app.whenReady().then(() => {
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Cross-Origin-Opener-Policy': ['same-origin'],
        'Cross-Origin-Embedder-Policy': ['require-corp'],
      },
    });
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
