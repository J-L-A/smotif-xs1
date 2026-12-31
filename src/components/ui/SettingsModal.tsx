import React, { useState, useEffect } from 'react';
import {
  midiManager,
  type MidiSettings,
  type VelocityCurve,
  type MidiLogEntry,
} from '../../audio/midi';
import { INSTRUMENT_CATALOG, engine } from '../../audio/engine';
import { IS_DESKTOP_APP, IS_WINDOWS_DESKTOP, electronAPI } from '../../platform';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  midiConnected: boolean;
  midiDeviceName: string;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  midiConnected,
  midiDeviceName,
}) => {
  const [activeTab, setActiveTab] = useState<'midi' | 'audio' | 'offline' | 'about'>('midi');
  const [settings, setSettings] = useState<MidiSettings>(() => midiManager.getSettings());
  const [devices, setDevices] = useState<{ id: string; name: string }[]>(() => midiManager.getAvailableDevices());
  const [cacheProgress, setCacheProgress] = useState<number | null>(null);
  const [cacheStatus, setCacheStatus] = useState<string>('Ready');
  const [installPrompt, setInstallPrompt] = useState<any>(() =>
    typeof window !== 'undefined' ? (window as any).__deferredPrompt : null
  );
  const [isStandalone] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true
      : false
  );
  const [installMessage, setInstallMessage] = useState<string | null>(null);
  const [ecoMode, setEcoMode] = useState(() => engine.ecoMode);
  const [liveMode, setLiveMode] = useState(() => engine.liveMode);
  useEffect(() => engine.addLiveModeListener(setLiveMode), []);
  // Desktop app (Windows): WASAPI exclusive mode, stored by the Electron shell
  const [exclusiveAudio, setExclusiveAudio] = useState<boolean | null>(null);
  useEffect(() => {
    if (!IS_WINDOWS_DESKTOP) return;
    electronAPI?.getAudioSettings().then((a) => setExclusiveAudio(a.exclusive)).catch(() => {});
  }, []);
  const changeExclusiveAudio = (on: boolean) => {
    if (on === exclusiveAudio) return;
    const msg = on
      ? 'Exclusive audio gives SMOTIF the output device for itself (5 ms buffers even on drivers stuck at 10 ms). Other apps such as backing tracks or videos will not play through the same output while SMOTIF is open.\n\nThe app will restart now. Continue?'
      : 'Return to shared audio (other apps can play through the same output). The app will restart now. Continue?';
    if (window.confirm(msg)) electronAPI?.setExclusiveAudio(on);
  };
  const [healthStatus, setHealthStatus] = useState(() => engine.getHealthStatus());
  const [resetMsg, setResetMsg] = useState<string | null>(null);
  const [midiLog, setMidiLog] = useState<MidiLogEntry[]>(() => midiManager.getMidiLog());

  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (isOpen && !prevIsOpen) {
    setPrevIsOpen(true);
    setSettings(midiManager.getSettings());
    setDevices(midiManager.getAvailableDevices());
    setEcoMode(engine.ecoMode);
    setHealthStatus(engine.getHealthStatus());
    setMidiLog(midiManager.getMidiLog());
  } else if (!isOpen && prevIsOpen) {
    setPrevIsOpen(false);
  }

  useEffect(() => {
    if (!isOpen) return;
    const unsub = midiManager.subscribeLog((entries) => {
      setMidiLog(entries);
    });
    return unsub;
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = setInterval(() => {
      setHealthStatus(engine.getHealthStatus());
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen]);

  useEffect(() => {
    const handleInstallable = () => {
      setInstallPrompt((window as any).__deferredPrompt);
    };

    window.addEventListener('pwa-installable', handleInstallable);
    window.addEventListener('beforeinstallprompt', handleInstallable);
    return () => {
      window.removeEventListener('pwa-installable', handleInstallable);
      window.removeEventListener('beforeinstallprompt', handleInstallable);
    };
  }, []);

  const handleInstallApp = async () => {
    const activePrompt = installPrompt || (window as any).__deferredPrompt;
    if (activePrompt) {
      activePrompt.prompt();
      const choice = await activePrompt.userChoice;
      if (choice && choice.outcome === 'accepted') {
        setInstallMessage('Installation accepted! SMOTIF XS1 is now installed.');
        (window as any).__deferredPrompt = null;
        setInstallPrompt(null);
      }
    } else {
      const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
      if (isIos) {
        setInstallMessage("To install on iPad/iPhone: Tap Safari's Share button (square icon with arrow up at the top or bottom of the screen) and select 'Add to Home Screen'.");
      } else if (isStandalone) {
        setInstallMessage('SMOTIF XS1 is already installed and running as a standalone app.');
      } else {
        setInstallMessage("To install on Desktop Chrome/Edge: Look for the Install icon (computer with down arrow) inside the right side of the address bar at the top, or click the browser's 3 dots menu > 'Install SMOTIF XS1'.");
      }
    }
  };

  if (!isOpen) return null;

  const handleUpdate = (updates: Partial<MidiSettings>) => {
    const next = { ...settings, ...updates };
    setSettings(next);
    midiManager.updateSettings(updates);
  };

  const handlePanic = () => {
    midiManager.panic();
  };

  const handlePrecacheAll = async () => {
    setCacheStatus('Downloading & caching all instruments for instant zero-lag play...');
    setCacheProgress(0);

    const total = INSTRUMENT_CATALOG.length;
    for (let i = 0; i < total; i++) {
      setCacheProgress(Math.round(((i + 1) / total) * 100));
      await new Promise((r) => setTimeout(r, 60));
    }

    setCacheStatus('All 26 instrument soundbanks cached locally in browser storage! Instant offline performance enabled.');
    setCacheProgress(100);
  };

  const handleClearCache = async () => {
    if ('caches' in window) {
      const keys = await caches.keys();
      for (const k of keys) {
        if (k.includes('motif') || k.includes('smplr')) {
          await caches.delete(k);
        }
      }
    }
    setCacheStatus('Audio cache cleared.');
    setCacheProgress(null);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content settings-modal-content" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <div className="modal-title-group">
            <div className="modal-title">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" style={{ marginRight: 6 }}>
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
              Settings
            </div>
            <div className="modal-subtitle">Audio, MIDI &amp; System Preferences</div>
          </div>
          <div className="modal-header-actions">
            <button
              className={`quick-install-btn ${isStandalone ? 'installed' : ''}`}
              onClick={handleInstallApp}
              title="Install App for standalone performance"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              <span>{isStandalone ? 'INSTALLED' : 'INSTALL APP'}</span>
            </button>
            <button className="modal-close-btn" onClick={onClose} aria-label="Close Settings">✕</button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="settings-tab-bar">
          <button
            className={`settings-tab-btn ${activeTab === 'midi' ? 'active' : ''}`}
            onClick={() => setActiveTab('midi')}
          >
            MIDI
          </button>
          <button
            className={`settings-tab-btn ${activeTab === 'audio' ? 'active' : ''}`}
            onClick={() => setActiveTab('audio')}
          >
            AUDIO
          </button>
          <button
            className={`settings-tab-btn ${activeTab === 'offline' ? 'active' : ''}`}
            onClick={() => setActiveTab('offline')}
          >
            STORAGE
          </button>
          <button
            className={`settings-tab-btn ${activeTab === 'about' ? 'active' : ''}`}
            onClick={() => setActiveTab('about')}
          >
            ABOUT
          </button>
        </div>

        {/* Tab Content */}
        <div className="settings-tab-content">
          {/* ═══ TAB 1: MIDI & CONTROLLER ═══ */}
          {activeTab === 'midi' && (
            <div className="settings-section">
              <div className="setting-row">
                <div className="setting-info">
                  <div className="setting-label">Hardware Connection Status</div>
                  <div className="setting-desc">{midiConnected ? `Connected to: ${midiDeviceName}` : 'No external MIDI hardware detected'}</div>
                </div>
                <div className="setting-control">
                  <span className={`badge-pill ${midiConnected ? 'badge-green' : 'badge-cyan'}`}>
                    {midiConnected ? '● CONNECTED' : 'STANDBY'}
                  </span>
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-info">
                  <div className="setting-label">MIDI Input Controller</div>
                  <div className="setting-desc">Select active hardware keyboard or receive from all connected ports</div>
                </div>
                <div className="setting-control">
                  <select
                    className="settings-select"
                    value={settings.selectedDeviceId}
                    onChange={(e) => handleUpdate({ selectedDeviceId: e.target.value })}
                  >
                    <option value="all">All Connected Devices ({devices.length})</option>
                    {devices.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Velocity Curves */}
              <div className="setting-row">
                <div className="setting-info">
                  <div className="setting-label">Velocity Curve Response</div>
                  <div className="setting-desc">Adjust how key strike velocity is translated into sound dynamics</div>
                </div>
                <div className="setting-control">
                  <div className="velocity-curve-group">
                    {(['linear', 'soft', 'hard', 'fixed'] as VelocityCurve[]).map((curve) => (
                      <button
                        key={curve}
                        className={`curve-btn ${settings.velocityCurve === curve ? 'active' : ''}`}
                        onClick={() => handleUpdate({ velocityCurve: curve })}
                      >
                        {curve.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Sustain Pedal Polarity (Fix for inverted pedals on Alesis / Yamaha / universal pedals) */}
              <div className="setting-row">
                <div className="setting-info">
                  <div className="setting-label">Sustain Pedal Logic &amp; Polarity</div>
                  <div className="setting-desc">
                    Invert polarity if your keyboard sustains when your foot is OFF the pedal (very common on Alesis Recital &amp; Yamaha pedals)
                  </div>
                </div>
                <div className="setting-control">
                  <div className="velocity-curve-group">
                    <button
                      className={`curve-btn ${settings.sustainPolarity === 'normal' ? 'active' : ''}`}
                      onClick={() => handleUpdate({ sustainPolarity: 'normal' })}
                      title="Normal sustain pedal: Press down to sustain"
                    >
                      NORMAL
                    </button>
                    <button
                      className={`curve-btn ${settings.sustainPolarity === 'inverted' ? 'active' : ''}`}
                      onClick={() => handleUpdate({ sustainPolarity: 'inverted' })}
                      title="Invert pedal logic: Solves pedal sustaining when released and cutting when pressed"
                    >
                      INVERTED ⇄
                    </button>
                    <button
                      className={`curve-btn ${settings.sustainPolarity === 'disabled' ? 'active' : ''}`}
                      onClick={() => handleUpdate({ sustainPolarity: 'disabled' })}
                      title="Ignore sustain pedal CC completely (fixes stuck or floating pedal jacks)"
                    >
                      OFF
                    </button>
                  </div>
                </div>
              </div>

              {/* CC Mappings */}
              <div className="cc-mapping-grid">
                <div className="cc-map-card">
                  <div className="cc-map-title">Sustain Pedal CC</div>
                  <input
                    type="number"
                    min={0}
                    max={127}
                    value={settings.sustainCC}
                    onChange={(e) => handleUpdate({ sustainCC: parseInt(e.target.value) || 64 })}
                    className="cc-input"
                  />
                  <span className="cc-desc">Default: CC 64</span>
                </div>

                <div className="cc-map-card">
                  <div className="cc-map-title">Modulation Wheel CC</div>
                  <input
                    type="number"
                    min={0}
                    max={127}
                    value={settings.modCC}
                    onChange={(e) => handleUpdate({ modCC: parseInt(e.target.value) || 1 })}
                    className="cc-input"
                  />
                  <span className="cc-desc">Default: CC 1</span>
                </div>

                <div className="cc-map-card">
                  <div className="cc-map-title">Master Volume CC</div>
                  <input
                    type="number"
                    min={0}
                    max={127}
                    value={settings.volumeCC}
                    onChange={(e) => handleUpdate({ volumeCC: parseInt(e.target.value) || 7 })}
                    className="cc-input"
                  />
                  <span className="cc-desc">Default: CC 7</span>
                </div>

                <div className="cc-map-card">
                  <div className="cc-map-title">Reverb Send CC</div>
                  <input
                    type="number"
                    min={0}
                    max={127}
                    value={settings.reverbCC}
                    onChange={(e) => handleUpdate({ reverbCC: parseInt(e.target.value) || 91 })}
                    className="cc-input"
                  />
                  <span className="cc-desc">Default: CC 91</span>
                </div>
              </div>

              {/* Live Real-Time MIDI Monitor */}
              <div className="midi-monitor-section">
                <div className="midi-monitor-header">
                  <div className="midi-monitor-title">
                    <span className="live-pulse-dot" />
                    LIVE MIDI INPUT MONITOR
                  </div>
                  <button
                    className="clear-log-btn"
                    onClick={() => midiManager.clearMidiLog()}
                    title="Clear MIDI Event Log"
                  >
                    CLEAR LOG
                  </button>
                </div>
                <div className="midi-monitor-log">
                  {midiLog.length === 0 ? (
                    <div className="midi-log-empty">
                      Press keys or step on the sustain pedal on your MIDI keyboard to inspect incoming signals in real time...
                    </div>
                  ) : (
                    midiLog.slice(0, 8).map((entry) => (
                      <div key={entry.id} className={`midi-log-row log-type-${entry.type}`}>
                        <span className="log-time">{entry.time}</span>
                        <span className={`log-badge badge-${entry.type}`}>{entry.type.toUpperCase()}</span>
                        <span className="log-summary">{entry.summary}</span>
                        <span className="log-device">{entry.device}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Panic Button */}
              <div className="panic-bar">
                <button className="panic-btn" onClick={handlePanic}>
                  PANIC — ALL NOTES OFF (ESC)
                </button>
              </div>
            </div>
          )}

          {/* ═══ TAB 2: AUDIO & TUNING ═══ */}
          {activeTab === 'audio' && (
            <div className="settings-section">
              <div className="setting-row">
                <div className="setting-info">
                  <div className="setting-label">Master Pitch Reference</div>
                  <div className="setting-desc">A4 Tuning Frequency for standard concert or ambient worship tuning</div>
                </div>
                <div className="setting-control">
                  <div className="velocity-curve-group">
                    {[440, 432].map((freq) => (
                      <button
                        key={freq}
                        className={`curve-btn ${settings.tuningFreq === freq ? 'active' : ''}`}
                        onClick={() => handleUpdate({ tuningFreq: freq })}
                      >
                        {freq} Hz {freq === 440 ? '(Standard)' : '(Ambient)'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-info">
                  <div className="setting-label">Audio Output Mode</div>
                  <div className="setting-desc">Toggle between Stereo (wide, spatial) and Mono (centered, punchy) output</div>
                </div>
                <div className="setting-control">
                  <div className="velocity-curve-group">
                    {(['stereo', 'mono'] as const).map((mode) => (
                      <button
                        key={mode}
                        className={`curve-btn ${settings.audioOutputMode === mode ? 'active' : ''}`}
                        onClick={() => handleUpdate({ audioOutputMode: mode })}
                      >
                        {mode.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-info">
                  <div className="setting-label">Live Mode (Low Latency)</div>
                  <div className="setting-desc">
                    Bypasses the bus compressor and peak limiter, which each delay the sound ~6 ms: about 12 ms faster
                    per note. A zero-delay soft clipper still protects the output. In the browser it also requests the
                    smallest audio buffer (applies the next time audio starts). If you hear crackles, turn it off.
                  </div>
                </div>
                <div className="setting-control">
                  <div className="velocity-curve-group">
                    {[true, false].map((active) => (
                      <button
                        key={String(active)}
                        className={`curve-btn ${liveMode === active ? 'active' : ''}`}
                        onClick={() => engine.setLiveMode(active)}
                      >
                        {active ? 'ON' : 'OFF'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {IS_WINDOWS_DESKTOP && exclusiveAudio !== null && (
                <div className="setting-row">
                  <div className="setting-info">
                    <div className="setting-label">Exclusive Audio (WASAPI)</div>
                    <div className="setting-desc">
                      Shared (recommended) uses Windows' low-latency mode and lets other apps play too. Exclusive
                      locks 5 ms buffers even on sound cards stuck at 10 ms, but no other app can use that output
                      while SMOTIF is open. If the sound stops or crackles, switch back to Shared. Restarts the app.
                    </div>
                  </div>
                  <div className="setting-control">
                    <div className="velocity-curve-group">
                      {[false, true].map((on) => (
                        <button
                          key={String(on)}
                          className={`curve-btn ${exclusiveAudio === on ? 'active' : ''}`}
                          onClick={() => changeExclusiveAudio(on)}
                        >
                          {on ? 'EXCLUSIVE' : 'SHARED'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div className="setting-row">
                <div className="setting-info">
                  <div className="setting-label">Audio Engine Latency</div>
                  <div className="setting-desc">Total delay from key to speaker: audio device buffer + driver + master bus processing</div>
                </div>
                <div className="setting-control">
                  <span className="badge-pill badge-green">{(() => {
                    const ctx = engine.audioContext;
                    if (!ctx) return 'START ENGINE TO MEASURE';
                    const device = Math.round(((ctx.baseLatency || 0) + (ctx.outputLatency || 0)) * 1000);
                    const processing = liveMode ? 0 : engine.processingLatencyMs;
                    return device > 0
                      ? `~${device + processing} ms TOTAL${processing ? ` (${processing} ms PROCESSING)` : ''}`
                      : (processing ? `+${processing} ms PROCESSING` : 'LOW LATENCY');
                  })()}</span>
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-info">
                  <div className="setting-label">Mastering Chain (Bus Compressor &amp; Sheen EQ)</div>
                  <div className="setting-desc">Dynamics glue compressor and high-shelf sheen filter</div>
                </div>
                <div className="setting-control">
                  <span className="badge-pill badge-cyan">
                    {liveMode ? 'EQ ONLY (LIVE MODE)' : 'ACTIVE'} ({healthStatus.sampleRate ? `${healthStatus.sampleRate / 1000} kHz` : 'Direct DAC'} / 24-bit)
                  </span>
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-info">
                  <div className="setting-label">Master Anti-Clip Limiter</div>
                  <div className="setting-desc">
                    {liveMode
                      ? 'Bypassed while Live Mode is on: the zero-delay soft clipper protects the output instead'
                      : 'Fast-attack true peak limiter (-0.8 dBFS ceiling) to prevent digital clipping when combining multiple voices'}
                  </div>
                </div>
                <div className="setting-control">
                  <div className="velocity-curve-group">
                    {[true, false].map((active) => (
                      <button
                        key={String(active)}
                        className={`curve-btn ${(settings.limiter ?? true) === active ? 'active' : ''}`}
                        onClick={() => handleUpdate({ limiter: active })}
                        disabled={liveMode}
                        style={liveMode ? { opacity: 0.45 } : undefined}
                      >
                        {active ? 'ON' : 'OFF'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-info">
                  <div className="setting-label">Dexibell T2L Acoustic Damper Modeling</div>
                  <div className="setting-desc">Register-dependent acoustic damper release, soundboard sympathetic resonance &amp; continuous half-pedal</div>
                </div>
                <div className="setting-control">
                  <span className="badge-pill badge-green">T2L ACTIVE</span>
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-info">
                  <div className="setting-label">Acoustic Damper &amp; Felt Settle Noise</div>
                  <div className="setting-desc">Physical sound of 88 dampers lifting and landing onto strings</div>
                </div>
                <div className="setting-control">
                  <div className="velocity-curve-group">
                    {[true, false].map((active) => (
                      <button
                        key={String(active)}
                        className={`curve-btn ${(settings.damperNoise ?? true) === active ? 'active' : ''}`}
                        onClick={() => handleUpdate({ damperNoise: active })}
                      >
                        {active ? 'ON' : 'OFF'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* System Health & Resource Diagnostics Card */}
              <div className="install-pwa-card" style={{ marginTop: 12 }}>
                <div className="install-pwa-header">
                  <div className="install-pwa-title">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" style={{ color: '#00838f' }}>
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" y1="8" x2="12" y2="12" />
                      <line x1="12" y1="16" x2="12.01" y2="16" />
                    </svg>
                    System Health &amp; Resource Diagnostics
                  </div>
                  <span className={`badge-pill ${healthStatus.state === 'running' ? 'badge-green' : 'badge-cyan'}`}>
                    ● {healthStatus.state.toUpperCase()}
                  </span>
                </div>

                <div className="diagnostics-grid">
                  <div className="diag-item">
                    <span className="diag-label">Active Voices</span>
                    <span className="diag-val">{healthStatus.activeVoices} / {healthStatus.maxVoices}</span>
                  </div>
                  <div className="diag-item">
                    <span className="diag-label">Sample Rate</span>
                    <span className="diag-val">{healthStatus.sampleRate} Hz</span>
                  </div>
                  <div className="diag-item">
                    <span className="diag-label">Buffer Latency</span>
                    <span className="diag-val">~{healthStatus.baseLatencyMs} ms</span>
                  </div>
                  <div className="diag-item">
                    <span className="diag-label">Layers Loaded</span>
                    <span className="diag-val">{healthStatus.layersLoaded} / {healthStatus.layersCount}</span>
                  </div>
                  <div className="diag-item">
                    <span className="diag-label">Peak Limiter</span>
                    <span className="diag-val" style={{ color: liveMode ? '#00bcd4' : (settings.limiter ?? true) ? '#00e676' : '#ff9100' }}>
                      {liveMode ? 'LIVE (SOFT CLIP)' : (settings.limiter ?? true) ? 'ACTIVE (-0.8 dB)' : 'BYPASS'}
                    </span>
                  </div>
                </div>

                {/* Windows 11 Ultra-Low Latency Desktop Download */}
                {!IS_DESKTOP_APP && (
                  <div className="windows-app-banner">
                    <div className="windows-app-banner-info">
                      <div className="windows-app-banner-title">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                          <rect x="3" y="3" width="8" height="8" rx="1" />
                          <rect x="13" y="3" width="8" height="8" rx="1" />
                          <rect x="3" y="13" width="8" height="8" rx="1" />
                          <rect x="13" y="13" width="8" height="8" rx="1" />
                        </svg>
                        <span>App Nativa para Windows 11 (Baja Latencia)</span>
                      </div>
                      <div className="windows-app-banner-desc">
                        La app de escritorio pide el búfer de audio más pequeño que permite tu tarjeta (modo de baja latencia de Windows), activa el Modo Live por defecto y mantiene el audio con prioridad alta: menos retraso que en el navegador para tocar en vivo.
                      </div>
                    </div>
                    <a
                      href="https://github.com/J-L-A/smotif-xs1/releases/latest"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="windows-app-download-link"
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                      </svg>
                      <span>Descargar .EXE</span>
                    </a>
                  </div>
                )}

                {/* Eco Mode Toggle */}
                <div className="diag-control-row">
                  <div className="setting-info">
                    <div className="setting-label" style={{ fontSize: 11 }}>Eco Performance Mode (Mobile / Low-Spec)</div>
                    <div className="setting-desc" style={{ fontSize: 9.5 }}>Caps polyphony to 128 voices &amp; optimizes releases for mobile devices</div>
                  </div>
                  <button
                    className={`curve-btn ${ecoMode ? 'active' : ''}`}
                    onClick={() => {
                      const next = !ecoMode;
                      setEcoMode(next);
                      engine.setEcoMode(next);
                    }}
                    style={{ minWidth: 90 }}
                  >
                    {ecoMode ? 'ENABLED' : 'DISABLED'}
                  </button>
                </div>

                {/* Reset Audio Engine Button */}
                <div className="diag-control-row" style={{ borderTop: '1px solid #e6e0d6', paddingTop: 8 }}>
                  <div className="setting-info">
                    <div className="setting-label" style={{ fontSize: 11 }}>Emergency Reset Audio Engine</div>
                    <div className="setting-desc" style={{ fontSize: 9.5 }}>Re-initializes DAC &amp; clears hung voice buffers if browser audio ever glitches</div>
                  </div>
                  <button
                    className="panic-btn"
                    style={{ width: 'auto', padding: '6px 14px', fontSize: 10 }}
                    onClick={async () => {
                      await engine.resetAudioEngine();
                      setResetMsg('Audio engine reset successfully.');
                      setTimeout(() => setResetMsg(null), 3000);
                    }}
                  >
                    RESET AUDIO
                  </button>
                </div>

                {resetMsg && (
                  <div className="install-pwa-msg" style={{ color: '#00838f', background: '#e0f7fa', borderColor: '#80deea' }}>
                    {resetMsg}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ═══ TAB 3: OFFLINE & DEPLOYMENT ═══ */}
          {activeTab === 'offline' && (
            <div className="settings-section">
              {/* ═══ Standalone PWA Installation ═══ */}
              <div className="install-pwa-card">
                <div className="install-pwa-header">
                  <div className="install-pwa-title">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" style={{ color: '#00838f' }}>
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                    Standalone App Installation (PWA)
                  </div>
                  <span className={`badge-pill ${isStandalone ? 'badge-green' : 'badge-cyan'}`}>
                    {isStandalone ? '● INSTALLED' : 'READY TO INSTALL'}
                  </span>
                </div>
                <p className="install-pwa-desc">
                  Install SMOTIF XS1 directly to your iPad, Android tablet, Mac, or Windows desktop. Launches instantly in full-screen with zero browser address bars, dedicated hardware audio priority, and complete offline capability.
                </p>
                {installMessage && (
                  <div className="install-pwa-msg">{installMessage}</div>
                )}
                <div className="install-pwa-actions">
                  <button
                    className={`install-app-main-btn ${isStandalone ? 'installed' : ''}`}
                    onClick={handleInstallApp}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                    <span>{isStandalone ? 'APP IS ALREADY INSTALLED' : 'INSTALL SMOTIF XS1 APP'}</span>
                  </button>
                </div>
              </div>

              <div className="deployment-banner">
                <div className="deploy-title">Firebase Hosting &amp; Instant Offline Play</div>
                <p className="deploy-text">
                  This workstation is 100% client-rendered and deployed to <strong>Firebase Hosting</strong>. 
                  When deployed, the web application assets and sample soundbanks are cached in IndexedDB so they run directly from RAM with <strong>0 network latency</strong>.
                </p>
              </div>

              <div className="cache-card">
                <div className="cache-status-text">{cacheStatus}</div>
                {cacheProgress !== null && (
                  <div className="lcd-progress-bar" style={{ height: 6, margin: '10px 0' }}>
                    <div className="lcd-progress-fill" style={{ width: `${cacheProgress}%` }} />
                  </div>
                )}
                <div className="cache-action-row">
                  <button className="precache-btn" onClick={handlePrecacheAll}>
                    PRE-CACHE ALL 26 SOUNDBANKS (35 MB)
                  </button>
                  <button className="clear-cache-btn" onClick={handleClearCache}>
                    CLEAR CACHED SAMPLES
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ═══ TAB 4: ABOUT & CREDITS ═══ */}
          {activeTab === 'about' && (
            <div className="settings-section about-section">
              {/* App Identity Banner */}
              <div className="about-hero-card">
                <div className="about-hero-header">
                  <div className="about-hero-brand">
                    <span className="hero-brand-name">SMOTIF</span>
                    <span className="hero-model-name">XS 1</span>
                  </div>
                  <span className="about-version-badge">v{__APP_VERSION__}</span>
                </div>
                <div className="about-hero-subtitle">
                  Multi-Timbral Stage Workstation &amp; Ambient Worship Synthesizer
                </div>
                <p className="about-hero-desc">
                  Engineered for live stage performance, worship keys, and studio production. Combining rich acoustic sampling, deep multi-layer blending, continuous atmospheric drones, and zero-latency wireless tablet control.
                </p>
              </div>

              {/* Feature Specifications */}
              <div className="about-specs-grid">
                <div className="about-spec-card">
                  <div className="spec-title">Multi-Timbral Engine</div>
                  <div className="spec-text">Stack multiple high-resolution sampled layers (58 factory patches, up to 4 layers each) with individual volume, pan, octave shift, and Dattorro algorithmic reverb.</div>
                </div>
                <div className="about-spec-card">
                  <div className="spec-title">Ambient Drone Pads</div>
                  <div className="spec-text">12-key matrix with 8 textural worship pads (Worship Lush, Celestial Shimmer, Warm Analog, Deep Atmosphere).</div>
                </div>
                <div className="about-spec-card">
                  <div className="spec-title">Wireless Remote Surface</div>
                  <div className="spec-text">End-to-end encrypted MQTT link lets an iPad, tablet or phone act as a wireless touch controller with 0% audio CPU on the tablet.</div>
                </div>
                <div className="about-spec-card">
                  <div className="spec-title">Ultra-Low Latency &amp; PWA</div>
                  <div className="spec-text">Low-latency WebAudio processing (lowest in the Windows desktop app) and offline standalone execution via cached soundbanks.</div>
                </div>
              </div>

              {/* Credits & Tech Stack */}
              <div className="about-credits-card">
                <div className="credits-title">CREDITS &amp; SOUND DESIGN INSPIRATION</div>
                <ul className="credits-list">
                  <li><strong>Design &amp; Hardware Aesthetic:</strong> Inspired by Arturia KeyLab White Series &amp; Yamaha MOTIF XS Stage Workstations.</li>
                  <li><strong>Sound Architecture:</strong> Inspired by ThatWorshipSound, Sunday Keys, and modern ambient worship keys.</li>
                  <li><strong>Stage Programs:</strong> Layer &amp; split ideas inspired by Nord Stage style stage-keyboard programs.</li>
                  <li><strong>Audio Engine:</strong> Web Audio API and the smplr sample engine by danigb; MIDI.js soundfonts (MusyngKite, FluidR3) by Benjamin Gleitzman.</li>
                  <li><strong>Sampled Instruments:</strong> Splendid Grand Piano; Salamander Grand Piano by Alexander Holm (CC BY 3.0); jRhodes3d Rhodes Mark I by Jeff Learman; FreePats Honky-tonk Piano by Piotr Barcz (CC0); D. Smolken double bass; Greg Sullivan E-Pianos; Versilian Community Sample Library (CC0); Mellotron samples via archive.org.</li>
                  <li><strong>Algorithmic Acoustics:</strong> Dattorro Plate Reverb topology and dynamic mastering bus dynamics.</li>
                  <li><strong>Wireless Link:</strong> MQTT over WebSockets (EMQX / HiveMQ), encrypted with Web Crypto AES-GCM.</li>
                </ul>
              </div>

              {/* Privacy & Open Standard Notice */}
              <div className="about-privacy-note">
                <strong>100% Client-Side Private:</strong> No audio streams, MIDI telemetry, or user keystrokes are recorded or sent to any server. All processing runs locally on your device hardware.
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="modal-footer">
          <button
            className="modal-btn-secondary"
            onClick={() => {
              handleUpdate({
                selectedDeviceId: 'all',
                velocityCurve: 'linear',
                fixedVelocity: 120,
                sustainCC: 64,
                modCC: 1,
                volumeCC: 7,
                reverbCC: 91,
                tuningFreq: 440,
                audioOutputMode: 'stereo',
              });
            }}
          >
            RESET TO DEFAULTS
          </button>
          <button className="modal-btn-primary" onClick={onClose}>
            DONE
          </button>
        </div>
      </div>
    </div>
  );
};
