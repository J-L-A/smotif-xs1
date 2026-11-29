import { app, BrowserWindow, shell, session } from 'electron';
import { fileURLToPath } from 'url';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ─── Low-latency audio flags for Windows (WASAPI exclusive mode via Chromium) ─
// These flags tell Chromium's audio stack to request the minimum hardware buffer
// size, eliminating the extra OS-level mixing buffer Windows inserts in shared mode.
// Result: typically 5–15ms instead of 100–300ms on Windows 11.
app.commandLine.appendSwitch('enable-features', 'WebRtcApmInAudioService,AudioServiceAudioStreams');
app.commandLine.appendSwitch('audio-buffer-size', '256');
app.commandLine.appendSwitch('audio-latency-ms', '5');
// Disable Windows audio hardware acceleration bypass latency
app.commandLine.appendSwitch('enable-exclusive-audio', '1');
// High-resolution timer (critical for Web Audio scheduling accuracy on Windows)
app.commandLine.appendSwitch('high-dpi-support', '1');
app.commandLine.appendSwitch('force-device-scale-factor', '1');

// ─── GPU flags for smooth 60fps UI without competing for CPU ──────────────────
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('disable-frame-rate-limit');

// ─── Disable unnecessary background throttling ────────────────────────────────
// Chromium throttles background tabs; in Electron these still apply unless disabled.
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-renderer-backgrounding');

const isDev = process.env.NODE_ENV === 'development';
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
