import { app, BrowserWindow, Menu, ipcMain, powerSaveBlocker, screen, session, shell } from 'electron';
import { fileURLToPath } from 'url';
import fs from 'fs';
import os from 'os';
import path from 'path';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const IS_WIN = process.platform === 'win32';
const DIST = path.join(__dirname, '../dist');
const PRELOAD = path.join(__dirname, '../electron/preload.cjs');
const VITE_DEV_SERVER_URL = process.env.VITE_DEV_SERVER_URL;

// ─── Small JSON settings stored next to the app's user data ─────────────────────
function readJson(name, fallback) {
  try {
    return { ...fallback, ...JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), name), 'utf8')) };
  } catch {
    return { ...fallback };
  }
}
function writeJson(name, data) {
  try {
    fs.mkdirSync(app.getPath('userData'), { recursive: true });
    fs.writeFileSync(path.join(app.getPath('userData'), name), JSON.stringify(data));
  } catch { /* a read-only profile shouldn't break the app */ }
}

const audioSettings = readJson('audio-settings.json', { exclusive: false });

// ─── Low-latency audio (Windows) ──────────────────────────────────────────────
// The app asks Web Audio for its smallest buffer (latencyHint: 0, see
// src/audio/engine.ts). On Windows 10/11 Chromium then opens the device with
// IAudioClient3 low-latency *shared* mode: on drivers that support it the audio
// engine period drops from 10 ms to as little as ~2.7 ms, and other apps can
// still play through the same output.
//
// We deliberately do NOT pass --audio-buffer-size: forcing a size that isn't the
// device minimum makes Chromium skip IAudioClient3 and fall back to 10 ms periods.
//
// WASAPI exclusive mode is opt-in (Settings → Audio, restart required). It
// guarantees 256-frame (5.3 ms) buffers at 48 kHz even on drivers whose shared
// mode is stuck at 10 ms, but it takes the output device for itself: no other app
// (backing tracks, video) can play through it while SMOTIF is open.
if (IS_WIN && audioSettings.exclusive) {
  app.commandLine.appendSwitch('enable-exclusive-audio');
}

// ─── Smooth UI, no throttling while performing ──────────────────────────────────
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
// Keeps timers (arpeggiator, drum machine, MIDI) at full rate when the window is
// minimized or covered.
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-renderer-backgrounding');

if (IS_WIN) app.setAppUserModelId('com.smotif.xs1');

// ─── One instance only: two copies would fight over the MIDI port and audio ───────
if (!app.requestSingleInstanceLock()) {
  app.quit();
}

let win = null;

// ─── Window size/position is remembered between sessions ────────────────────────
const WINDOW_STATE = 'window-state.json';
function loadWindowState() {
  const state = readJson(WINDOW_STATE, { maximized: true });
  if (state.bounds) {
    // Ignore saved bounds that are no longer on any connected screen (projector unplugged)
    const visible = screen.getAllDisplays().some(({ workArea: a }) =>
      state.bounds.x < a.x + a.width && state.bounds.x + state.bounds.width > a.x &&
      state.bounds.y < a.y + a.height && state.bounds.y + state.bounds.height > a.y);
    if (!visible) delete state.bounds;
  }
  return state;
}
function saveWindowState() {
  if (!win || win.isDestroyed()) return;
  writeJson(WINDOW_STATE, {
    bounds: win.getNormalBounds(),
    maximized: win.isMaximized(),
    fullscreen: win.isFullScreen(),
  });
}

// ─── Process priority ─────────────────────────────────────────────────────────
// The renderer (where notes are triggered) and Chromium's audio service run at
// "High" priority on Windows so a busy PC (browser, updates, antivirus) can't
// delay a note. Chromium already gives the audio thread itself MMCSS "Pro Audio"
// scheduling; this covers the rest of the path.
const boosted = new Set();
function boostAudioProcesses() {
  if (!IS_WIN) return;
  for (const m of app.getAppMetrics()) {
    if (boosted.has(m.pid)) continue;
    const isAudio = m.type === 'Utility' && /audio/i.test(m.serviceName || m.name || '');
    if (m.type !== 'Tab' && m.type !== 'Browser' && !isAudio) continue;
    try {
      os.setPriority(m.pid, os.constants.priority.PRIORITY_HIGH);
      boosted.add(m.pid);
    } catch { /* not allowed on this system: keep normal priority */ }
  }
}

function createWindow() {
  const state = loadWindowState();
  win = new BrowserWindow({
    width: 1280,
    height: 820,
    ...state.bounds,
    minWidth: 1024,
    minHeight: 680,
    title: 'SMOTIF XS1',
    backgroundColor: '#1a1a1a',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // MIDI-triggered notes must sound without a click first
      autoplayPolicy: 'no-user-gesture-required',
      backgroundThrottling: false,
      spellcheck: false,
    },
  });

  // No File/Edit/View menu: it also removes Ctrl+R (reload) and Ctrl+W, which
  // would kill the sound if pressed by accident during a service.
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null);

  win.once('ready-to-show', () => {
    if (state.maximized) win.maximize();
    if (state.fullscreen) win.setFullScreen(true);
    win.show();
    win.focus();
  });

  // Stage shortcuts: F11 fullscreen, Ctrl+Shift+I developer tools (support)
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') {
      win.setFullScreen(!win.isFullScreen());
      event.preventDefault();
    } else if (input.control && input.shift && input.key.toLowerCase() === 'i') {
      win.webContents.toggleDevTools();
      event.preventDefault();
    }
  });

  // No pinch/ctrl-wheel zoom: an accidental zoom mid-song would scramble the layout
  win.webContents.setVisualZoomLevelLimits(1, 1);
  win.webContents.on('zoom-changed', () => win.webContents.setZoomFactor(1));

  // External links open in the default browser; the app window never navigates away
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (VITE_DEV_SERVER_URL && url.startsWith(VITE_DEV_SERVER_URL)) return;
    event.preventDefault();
    if (/^https?:/i.test(url)) shell.openExternal(url);
  });

  win.webContents.on('did-finish-load', boostAudioProcesses);
  for (const ev of ['resize', 'move', 'maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen']) {
    win.on(ev, () => {
      clearTimeout(win._saveTimer);
      win._saveTimer = setTimeout(saveWindowState, 500);
    });
  }
  win.on('close', saveWindowState);

  if (VITE_DEV_SERVER_URL) {
    win.loadURL(VITE_DEV_SERVER_URL);
    win.webContents.openDevTools({ mode: 'detach' });
  } else {
    win.loadFile(path.join(DIST, 'index.html'));
  }
}

// ─── Renderer bridge (see electron/preload.cjs) ───────────────────────────────
ipcMain.handle('audio:get-settings', () => ({ ...audioSettings, platform: process.platform }));
ipcMain.handle('audio:set-exclusive', (_e, on) => {
  audioSettings.exclusive = !!on;
  writeJson('audio-settings.json', audioSettings);
  // Chromium reads audio switches only at startup: restart the app
  saveWindowState();
  const portable = process.env.PORTABLE_EXECUTABLE_FILE;
  app.relaunch(portable ? { execPath: portable } : undefined);
  app.exit(0);
});
// Called by the renderer once its AudioContext is running (the audio service
// process only exists from then on).
ipcMain.on('audio:started', () => {
  boostAudioProcesses();
  setTimeout(boostAudioProcesses, 1500);
});
ipcMain.handle('window:toggle-fullscreen', () => {
  if (win) win.setFullScreen(!win.isFullScreen());
  return win?.isFullScreen() ?? false;
});

app.on('second-instance', () => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
});

// ─── COOP/COEP headers (cross-origin isolation, precise timers) ─────────────────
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

  // Keep the screen and PC awake while the app is open: a display that turns
  // off or a PC that sleeps in the middle of a set is worse than the power use.
  powerSaveBlocker.start('prevent-display-sleep');

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
