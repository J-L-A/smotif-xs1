import { useState, useCallback, useRef, useEffect, useMemo, lazy, Suspense } from 'react';
import { IS_DESKTOP_APP } from './platform';
import { engine, MULTI_PATCHES, type MultiPatch, type LayerState } from './audio/engine';
import { midiManager } from './audio/midi';
import { Keyboard } from './components/Keyboard';
import { Wheels } from './components/ui/Wheels';
import { Fader } from './components/ui/Fader';
import { Knob } from './components/ui/Knob';
import { VuMeter } from './components/ui/VuMeter';
import { RemoteBanner } from './components/ui/RemoteBanner';
import { AmbientPadBar } from './components/ui/AmbientPadBar';
import { PatchSelectorBar } from './components/ui/PatchSelectorBar';
import { ArpModal } from './components/ui/ArpModal';
import { arpeggiator } from './audio/arpeggiator';
import { recorder } from './audio/recorder';
import { remoteService, type RemoteMessage, type RemoteLinkStatus } from './services/remote';
import { useFitToScreen } from './hooks/useFitToScreen';
import { droneEngine, type DroneKey, type DroneSoundType, type DroneState } from './audio/drone';
import { usePatchLibrary } from './hooks/usePatchLibrary';
import type { LoadProgress } from 'smplr';
import type { LayerConfig } from './audio/engine';

// Modals load on first open: they (and the QR code library) aren't needed to play.
const CustomizeModal = lazy(() => import('./components/ui/CustomizeModal').then((m) => ({ default: m.CustomizeModal })));
const SettingsModal = lazy(() => import('./components/ui/SettingsModal').then((m) => ({ default: m.SettingsModal })));
const DrumMachine = lazy(() => import('./components/ui/DrumMachine').then((m) => ({ default: m.DrumMachine })));
const RemoteModal = lazy(() => import('./components/ui/RemoteModal').then((m) => ({ default: m.RemoteModal })));


const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const midiName = (n: number) => `${NOTE_NAMES[n % 12]}${Math.floor(n / 12) - 1}`;
/** "C1–B2" style label for a split layer, undefined for a full-keyboard layer. */
function splitRangeLabel(low?: number, high?: number): string | undefined {
  if (low === undefined && high === undefined) return undefined;
  if (low === undefined) return `≤ ${midiName(high!)}`;
  if (high === undefined) return `${midiName(low)} ≥`;
  return `${midiName(low)}–${midiName(high)}`;
}

function App() {
  const urlParams = new URLSearchParams(window.location.search);
  const isRemoteMode = urlParams.get('remote') === 'true';
  const sessionParam = urlParams.get('session') || '';

  const [engineStarted, setEngineStarted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [layerProgress, setLayerProgress] = useState<Map<number, LoadProgress>>(new Map());
  const [midiConnected, setMidiConnected] = useState(false);
  const [midiDevice, setMidiDevice] = useState('');
  const [midiActivity, setMidiActivity] = useState(false);
  const midiActivityRef = useRef(false);
  const midiTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const { allPatches: localPatches, userPatches, favorites, toggleFavorite, upsertUserPatch, removeUserPatch } = usePatchLibrary();
  // On a remote, the patch list is the host's: factory patches + the host's user patches
  const [hostUserPatches, setHostUserPatches] = useState<MultiPatch[]>([]);
  const allPatches = useMemo(
    () => (isRemoteMode ? [...MULTI_PATCHES, ...hostUserPatches] : localPatches),
    [isRemoteMode, hostUserPatches, localPatches]
  );

  const [currentPatch, setCurrentPatch] = useState<MultiPatch>(MULTI_PATCHES[0]);
  const [layers, setLayers] = useState<LayerState[]>(() => {
    return MULTI_PATCHES[0].layers.map((l) => ({
      ...l,
      loaded: true,
      muted: false,
      solo: false,
      volume: l.defaultVolume,
      reverbSend: l.defaultReverbSend,
      instrument: null,
    }));
  });
  const [masterVolume, setMasterVolume] = useState(100);
  const [reverbDecay, setReverbDecay] = useState(80);
  const [reverbMix, setReverbMix] = useState(65);
  const [presence, setPresence] = useState(() => engine.presence);
  const [maximizer, setMaximizer] = useState(() => engine.maximizer);
  const [sustainOn, setSustainOn] = useState(false);
  const [limiterOn, setLimiterOn] = useState(() => engine.limiterEnabled);
  // Live mode (Settings → Audio) bypasses the limiter for lower latency; on a remote it mirrors the host
  const [liveMode, setLiveMode] = useState(() => engine.liveMode);
  useEffect(() => engine.addLiveModeListener(setLiveMode), []);
  const [transpose, setTranspose] = useState(0);

  const [isRecording, setIsRecording] = useState(false);
  const [recordTime, setRecordTime] = useState(0);
  const [isCustomizeOpen, setIsCustomizeOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [selectedPatchCategory, setSelectedPatchCategory] = useState<string>('ALL');

  // Wireless Remote Tablet Surface State
  const [isRemoteModalOpen, setIsRemoteModalOpen] = useState(false);
  const [sessionCode, setSessionCode] = useState(sessionParam);
  const [remoteConnectedCount, setRemoteConnectedCount] = useState(0);
  const [remoteLink, setRemoteLink] = useState<RemoteLinkStatus>('connecting');
  // Worship pad state: mirrors droneEngine on the host, the host's broadcast on a remote
  const [pad, setPad] = useState<DroneState>(() => droneEngine.state);
  const [remoteMeterLevel, setRemoteMeterLevel] = useState(0);
  const [cpuUsage, setCpuUsage] = useState(2);
  const [isArpOpen, setIsArpOpen] = useState(false);
  const [isDrumsOpen, setIsDrumsOpen] = useState(false);
  const [arpActive, setArpActive] = useState(false);

  useEffect(() => {
    return arpeggiator.subscribe((state) => {
      setArpActive(state.enabled);
    });
  }, []);

  const checkIsMobile = () => {
    if (typeof window === 'undefined') return false;
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const isSmallWidth = window.innerWidth < 640;
    const isSmallLandscape = isTouch && window.innerHeight < 500 && window.innerWidth < 950;
    return isSmallWidth || isSmallLandscape;
  };

  const [isMobilePhone, setIsMobilePhone] = useState(checkIsMobile);
  // Touch-only device (phone/tablet, no mouse): desktop-only extras are hidden
  const isTouchOnly = typeof window !== 'undefined' && window.matchMedia?.('(hover: none) and (pointer: coarse)').matches;
  const [mobileTab, setMobileTab] = useState<'mixer' | 'keys' | 'pads' | 'patches' | 'drums'>('mixer');

  // Toggle scroll mode when drum machine is open
  useEffect(() => {
    const root = document.getElementById('root');
    if (!root) return;
    if (isDrumsOpen && !isMobilePhone) {
      root.classList.add('drums-active');
    } else {
      root.classList.remove('drums-active');
    }
  }, [isDrumsOpen, isMobilePhone]);

  useEffect(() => {
    const handleResize = () => {
      setIsMobilePhone(checkIsMobile());
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  // Once the app is idle, fetch the on-demand chunks in the background so the
  // service worker caches them: dialogs and MP3 export then also work offline.
  useEffect(() => {
    const warm = () => {
      void import('./components/ui/SettingsModal');
      void import('./components/ui/CustomizeModal');
      void import('./components/ui/RemoteModal');
      void import('./components/ui/DrumMachine');
      void import('@breezystack/lamejs');
    };
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    if (w.requestIdleCallback) {
      w.requestIdleCallback(warm, { timeout: 8000 });
    } else {
      const t = setTimeout(warm, 4000);
      return () => clearTimeout(t);
    }
  }, []);

  // Measure estimated real-time WebAudio / DSP load
  useEffect(() => {
    let lastTime = performance.now();
    const interval = setInterval(() => {
      const now = performance.now();
      const delta = now - lastTime;
      lastTime = now;

      const activeVoices = engine.getActiveVoiceCount();
      const baseJitter = delta > 2050 ? (delta - 2000) * 0.05 : 1;
      const voiceLoad = activeVoices * 0.6;
      const computed = Math.min(99, Math.max(1, Math.round(baseJitter + voiceLoad + (engineStarted ? 2 : 0))));
      setCpuUsage((prev) => Math.round(prev * 0.65 + computed * 0.35));
    }, 2000);
    return () => clearInterval(interval);
  }, [engineStarted, isRemoteMode]);

  // Subscribe to layer changes from engine in host mode
  useEffect(() => {
    if (!isRemoteMode) {
      engine.setOnLayersChanged((newLayers) => {
        setLayers([...newLayers]);
      });
      // Sample-load progress arrives once per sample (180+ for some instruments):
      // collect it and commit at most once per frame instead of re-rendering per sample.
      const pendingProgress = new Map<number, LoadProgress>();
      let progressFrame = 0;
      engine.setOnLoadProgress((idx, progress) => {
        pendingProgress.set(idx, progress);
        if (progressFrame) return;
        progressFrame = requestAnimationFrame(() => {
          progressFrame = 0;
          const updates = new Map(pendingProgress);
          pendingProgress.clear();
          setLayerProgress((prev) => {
            const next = new Map(prev);
            updates.forEach((p, i) => next.set(i, p));
            return next;
          });
        });
      });
      
      recorder.setCallbacks(
        (recording) => setIsRecording(recording),
        (time) => setRecordTime(time)
      );
    }
  }, [isRemoteMode]);

  const broadcastState = useCallback(() => {
    if (isRemoteMode) return;
    remoteService.sendToRemotes({
      type: 'STATE_SYNC',
      payload: {
        patchId: currentPatch.id,
        // Name/category so a remote can show a host-only patch it doesn't know
        patch: { id: currentPatch.id, name: currentPatch.name, category: currentPatch.category, description: currentPatch.description },
        userPatches: userPatches.map((p) => ({ id: p.id, name: p.name, category: p.category, description: p.description })),
        limiterOn,
        liveMode,
        layers: layers.map((l) => ({
          volume: l.volume,
          reverbSend: l.reverbSend,
          muted: l.muted,
          solo: l.solo,
          loaded: l.loaded,
          label: l.label,
          color: l.color,
          keyLow: l.keyLow,
          keyHigh: l.keyHigh,
        })),
        masterVolume,
        reverbDecay,
        reverbMix,
        presence,
        maximizer,
        harmonizer: maximizer,
        sustainOn,
        transpose,
        dronePlaying: pad.playing,
        droneKey: pad.key,
        droneVolume: pad.volume,
        droneSound: pad.sound,
      },
    });
  }, [isRemoteMode, currentPatch, userPatches, limiterOn, liveMode, pad, layers, masterVolume, reverbDecay, reverbMix, presence, maximizer, sustainOn, transpose]);

  const switchPatch = useCallback(async (patch: MultiPatch) => {
    setCurrentPatch(patch);
    if (isRemoteMode) {
      remoteService.sendToHost({ type: 'SET_PATCH', patchId: patch.id });
    } else if (engineStarted) {
      setIsLoading(true);
      setLayerProgress(new Map());
      await engine.loadMultiPatch(patch);
      setIsLoading(false);
      setLayerProgress(new Map());
    }
  }, [isRemoteMode, engineStarted]);

  // Handle incoming remote commands on host
  const handleRemoteAction = useCallback((msg: RemoteMessage) => {
    switch (msg.type) {
      case 'SET_PATCH': {
        const found = allPatches.find((p) => p.id === msg.patchId);
        if (found) switchPatch(found);
        break;
      }
      case 'SET_LAYER_VOL':
        engine.setLayerVolume(msg.layerIndex, msg.volume);
        break;
      case 'SET_LAYER_REVERB':
        engine.setLayerReverbSend(msg.layerIndex, msg.reverbSend);
        break;
      case 'SET_LAYER_MUTE':
        engine.toggleMute(msg.layerIndex);
        break;
      case 'SET_LAYER_SOLO':
        engine.toggleSolo(msg.layerIndex);
        break;
      case 'SET_MASTER_VOL':
        setMasterVolume(msg.volume);
        engine.setMasterVolume(msg.volume);
        break;
      case 'SET_REVERB_MIX':
        setReverbMix(msg.mix);
        engine.setReverbMix(msg.mix / 127);
        break;
      case 'SET_DECAY':
        setReverbDecay(msg.decay);
        engine.setDecay(msg.decay);
        break;
      case 'SET_PRESENCE':
        setPresence(msg.presence);
        engine.setPresence(msg.presence);
        break;
      case 'SET_MAXIMIZER':
        setMaximizer(msg.maximizer);
        engine.setMaximizer(msg.maximizer);
        break;
      case 'SET_HARMONIZER':
        setMaximizer(msg.harmonizer);
        engine.setMaximizer(msg.harmonizer);
        break;
      case 'SET_SUSTAIN':
        engine.setSustain(msg.on);
        setSustainOn(msg.on);
        break;
      case 'SET_LIMITER':
        engine.setLimiterEnabled(msg.on);
        setLimiterOn(msg.on);
        midiManager.updateSettings({ limiter: msg.on });
        break;
      case 'SET_TRANSPOSE':
        engine.setTranspose(msg.transpose);
        setTranspose(msg.transpose);
        break;
      case 'TRIGGER_PAD':
        if (msg.isToggle) {
          droneEngine.toggle();
        } else {
          droneEngine.play(msg.key as DroneKey);
        }
        break;
      case 'SET_PAD_VOL':
        droneEngine.setVolume(msg.volume);
        break;
      case 'SET_PAD_SOUND':
        droneEngine.setSoundType(msg.sound as DroneSoundType);
        break;
      case 'STOP_PAD':
        droneEngine.stop();
        break;
      case 'REQUEST_SYNC':
        broadcastState();
        break;
      case 'PANIC':
        midiManager.panic();
        engine.panic();
        break;
    }
  }, [allPatches, switchPatch, broadcastState]);

  const broadcastStateRef = useRef(broadcastState);
  useEffect(() => {
    broadcastStateRef.current = broadcastState;
  }, [broadcastState]);

  const handleRemoteActionRef = useRef(handleRemoteAction);
  useEffect(() => {
    handleRemoteActionRef.current = handleRemoteAction;
  }, [handleRemoteAction]);

  const allPatchesRef = useRef(allPatches);
  useEffect(() => {
    allPatchesRef.current = allPatches;
  }, [allPatches]);

  // Remote: when each control was last moved locally (see the echo guard in the sync handler)
  const localEditsRef = useRef(new Map<string, number>());
  const markEdited = useCallback((key: string) => { localEditsRef.current.set(key, Date.now()); }, []);
  const recentlyEdited = useCallback((key: string) => Date.now() - (localEditsRef.current.get(key) ?? 0) < 900, []);

  // Initialize Remote Controller on Tablet
  useEffect(() => {
    if (isRemoteMode && sessionParam) {
      remoteService.initRemote(
        sessionParam,
        (state) => {
          // Values the user is dragging right now win over the host's echo of an older value
          const fresh = (key: string) => (state[key] !== undefined && !recentlyEdited(key));
          let hostUser: MultiPatch[] | null = null;
          if (Array.isArray(state.userPatches)) {
            hostUser = state.userPatches.map((p: Omit<MultiPatch, 'layers'>) => ({ ...p, layers: [] }));
            setHostUserPatches(hostUser!);
          }
          if (state.patchId) {
            const p = [...MULTI_PATCHES, ...(hostUser ?? allPatchesRef.current)].find((x) => x.id === state.patchId);
            if (p) setCurrentPatch(p);
            else if (state.patch) setCurrentPatch({ ...state.patch, layers: [] });
          }
          if (fresh('masterVolume')) setMasterVolume(state.masterVolume);
          if (fresh('reverbDecay')) setReverbDecay(state.reverbDecay);
          if (fresh('reverbMix')) setReverbMix(state.reverbMix);
          if (fresh('presence')) setPresence(state.presence);
          if (fresh('maximizer')) setMaximizer(state.maximizer);
          else if (state.maximizer === undefined && state.harmonizer !== undefined) setMaximizer(state.harmonizer);
          if (state.limiterOn !== undefined) setLimiterOn(state.limiterOn);
          setLiveMode(state.liveMode === true);
          if (state.sustainOn !== undefined) setSustainOn(state.sustainOn);
          if (state.transpose !== undefined) setTranspose(state.transpose);
          setPad((prev) => ({
            playing: state.dronePlaying ?? prev.playing,
            key: state.droneKey ?? prev.key,
            volume: fresh('droneVolume') ? state.droneVolume : prev.volume,
            sound: recentlyEdited('droneSound') ? prev.sound : (state.droneSound ?? prev.sound),
          }));
          if (state.meterLevel !== undefined) setRemoteMeterLevel(state.meterLevel);
          if (state.layers) {
            setLayers((prev) => state.layers.map((l: any, i: number) => ({
              ...l,
              type: l.type || 'acoustic_grand_piano',
              pan: 0,
              octaveShift: 0,
              volume: recentlyEdited(`vol${i}`) && prev[i] ? prev[i].volume : l.volume,
              reverbSend: recentlyEdited(`rev${i}`) && prev[i] ? prev[i].reverbSend : l.reverbSend,
            })));
          }
        },
        (status) => setRemoteLink(status)
      );

      // Tablets drop the socket when they sleep: resync as soon as the screen is back
      const onVisible = () => {
        if (document.visibilityState === 'visible') remoteService.requestSync();
      };
      document.addEventListener('visibilitychange', onVisible);

      // Keep the controller screen awake during a service (where supported)
      let wakeLock: { release: () => Promise<void> } | null = null;
      const requestWakeLock = () => {
        const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock;
        if (!wl || document.visibilityState !== 'visible') return;
        wl.request('screen').then((lock) => { wakeLock = lock; }).catch(() => { /* not allowed: ignore */ });
      };
      requestWakeLock();
      document.addEventListener('visibilitychange', requestWakeLock);
      
      return () => {
        document.removeEventListener('visibilitychange', onVisible);
        document.removeEventListener('visibilitychange', requestWakeLock);
        wakeLock?.release().catch(() => {});
        remoteService.disconnect();
      };
    }
  }, [isRemoteMode, sessionParam, recentlyEdited]);

  // Lock viewport on tablet remote mode to prevent rubber-banding and scrolling
  useEffect(() => {
    if (isRemoteMode) {
      document.body.style.overflow = 'hidden';
      document.body.style.overscrollBehavior = 'none';
      document.body.style.touchAction = 'none';
      document.documentElement.style.overflow = 'hidden';
      document.documentElement.style.overscrollBehavior = 'none';
      document.documentElement.style.touchAction = 'none';
    }
  }, [isRemoteMode]);

  // Host auto-broadcasts state changes to connected tablets
  useEffect(() => {
    if (!isRemoteMode && remoteConnectedCount > 0) {
      broadcastState();
    }
  }, [isRemoteMode, remoteConnectedCount, broadcastState]);

  // Host streams live visualizer level to connected tablets
  useEffect(() => {
    if (!isRemoteMode && remoteConnectedCount > 0 && engineStarted) {
      const interval = setInterval(() => {
        const level = engine.getMasterLevel();
        if (level > 0.005) {
          remoteService.sendToRemotes({ type: 'STATE_SYNC', payload: { meterLevel: level } });
        }
      }, 120);
      return () => clearInterval(interval);
    }
  }, [isRemoteMode, remoteConnectedCount, engineStarted]);

  // Auto-initialize Host listener on mount so host is always listening and ready for remotes
  const hostInitRef = useRef(false);
  useEffect(() => {
    if (!isRemoteMode && !hostInitRef.current) {
      hostInitRef.current = true;
      remoteService.initHost(
        (msg) => handleRemoteActionRef.current(msg),
        (_connected, count) => {
          setRemoteConnectedCount(count);
          broadcastStateRef.current();
        }
      ).then((code) => {
        setSessionCode(code);
      }).catch((err) => {
        console.warn('Host init error:', err);
        hostInitRef.current = false;
      });
    }
  }, [isRemoteMode]);

  const handleOpenRemoteModal = async () => {
    if (!sessionCode) {
      const code = await remoteService.initHost(
        (msg) => handleRemoteActionRef.current(msg),
        (_connected, count) => {
          setRemoteConnectedCount(count);
          broadcastStateRef.current();
        }
      );
      setSessionCode(code);
    }
    setIsRemoteModalOpen(true);
  };

  const handleRegenerateCode = async () => {
    remoteService.resetHostSession();
    remoteService.disconnect();
    setRemoteConnectedCount(0);
    
    const code = await remoteService.initHost(
      (msg) => handleRemoteActionRef.current(msg),
      (_connected, count) => {
        setRemoteConnectedCount(count);
        broadcastStateRef.current();
      }
    );
    setSessionCode(code);
  };

  const initMidi = useCallback(() => {
    if (isRemoteMode) return;
    midiManager.init(
      (connected, deviceName) => {
        setMidiConnected(connected);
        setMidiDevice(deviceName);
      },
      () => {
        if (!midiActivityRef.current) {
          midiActivityRef.current = true;
          setMidiActivity(true);
        }
        if (midiTimeout.current) clearTimeout(midiTimeout.current);
        midiTimeout.current = setTimeout(() => {
          midiActivityRef.current = false;
          setMidiActivity(false);
        }, 100);
      },
      (on) => {
        setSustainOn(on);
      }
    );
  }, [isRemoteMode]);

  // Immediately detect and connect to MIDI hardware on page load
  useEffect(() => {
    initMidi();
  }, [initMidi]);

  const startEngine = useCallback(async () => {
    if (isRemoteMode) return;
    setIsLoading(true);
    await engine.init();
    await engine.resume();
    await engine.loadMultiPatch(currentPatch);
    setIsLoading(false);
    setLayerProgress(new Map());
    setEngineStarted(true);
    initMidi();
  }, [isRemoteMode, currentPatch, initMidi]);

  // Auto-power on engine if user strikes a physical MIDI key while in standby
  useEffect(() => {
    if (isRemoteMode) return;
    midiManager.setOnFirstNote(() => {
      if (!engineStarted) {
        startEngine();
      }
    });
  }, [isRemoteMode, engineStarted, startEngine]);

  const savePatch = useCallback(() => {
    const currentConfigLayers = layers.map((l) => ({
      type: l.type,
      label: l.label,
      color: l.color,
      defaultVolume: l.volume,
      defaultReverbSend: l.reverbSend,
      octaveShift: l.octaveShift,
      pan: l.pan,
      attack: l.attack,
      release: l.release,
      tone: l.tone,
      keyLow: l.keyLow,
      keyHigh: l.keyHigh,
    }));

    const isUserPatch = currentPatch.id.startsWith('user-');
    const newId = isUserPatch ? currentPatch.id : `user-${Date.now()}`;
    const newName = isUserPatch ? currentPatch.name : `${currentPatch.name} (Custom)`;

    const newPatch: MultiPatch = {
      id: newId,
      name: newName,
      category: 'User',
      description: 'Custom user patch',
      layers: currentConfigLayers,
    };

    upsertUserPatch(newPatch);
    setCurrentPatch(newPatch);
  }, [layers, currentPatch, upsertUserPatch]);

  const handleSaveAsPatch = useCallback((name: string, customLayers: LayerConfig[]) => {
    const isUserPatch = currentPatch.id.startsWith('user-');
    const newId = isUserPatch && currentPatch.name === name ? currentPatch.id : `user-${Date.now()}`;
    const newPatch: MultiPatch = {
      id: newId,
      name,
      category: 'User',
      description: 'Custom user patch',
      layers: customLayers,
    };

    upsertUserPatch(newPatch);
    setCurrentPatch(newPatch);
  }, [currentPatch, upsertUserPatch]);

  const deleteUserPatch = useCallback((patchId: string) => {
    if (!confirm('Are you sure you want to delete this custom user patch?')) return;
    removeUserPatch(patchId);
    switchPatch(MULTI_PATCHES[0]);
  }, [removeUserPatch, switchPatch]);

  const resetPatch = useCallback(() => {
    if (confirm('Reset this patch to its saved state?')) {
      switchPatch(currentPatch);
    }
  }, [currentPatch, switchPatch]);

  const handleMasterVolume = useCallback((v: number) => {
    setMasterVolume(v);
    if (isRemoteMode) {
      markEdited('masterVolume');
      remoteService.sendToHostThrottled('masterVolume', { type: 'SET_MASTER_VOL', volume: v });
    } else {
      engine.setMasterVolume(v);
    }
  }, [isRemoteMode, markEdited]);

  const handleDecay = useCallback((v: number) => {
    setReverbDecay(v);
    if (isRemoteMode) {
      markEdited('reverbDecay');
      remoteService.sendToHostThrottled('reverbDecay', { type: 'SET_DECAY', decay: v });
    } else {
      engine.setDecay(v);
    }
  }, [isRemoteMode, markEdited]);

  const handleReverbMix = useCallback((v: number) => {
    setReverbMix(v);
    if (isRemoteMode) {
      markEdited('reverbMix');
      remoteService.sendToHostThrottled('reverbMix', { type: 'SET_REVERB_MIX', mix: v });
    } else {
      engine.setReverbMix(v / 127);
    }
  }, [isRemoteMode, markEdited]);

  const handlePresence = useCallback((v: number) => {
    setPresence(v);
    if (isRemoteMode) {
      markEdited('presence');
      remoteService.sendToHostThrottled('presence', { type: 'SET_PRESENCE', presence: v });
    } else {
      engine.setPresence(v);
    }
  }, [isRemoteMode, markEdited]);

  const handleMaximizer = useCallback((v: number) => {
    setMaximizer(v);
    if (isRemoteMode) {
      markEdited('maximizer');
      remoteService.sendToHostThrottled('maximizer', { type: 'SET_MAXIMIZER', maximizer: v });
    } else {
      engine.setMaximizer(v);
    }
  }, [isRemoteMode, markEdited]);

  // Compute total loading progress
  const totalLoaded = Array.from(layerProgress.values()).reduce((sum, p) => sum + p.loaded, 0);
  const totalSamples = Array.from(layerProgress.values()).reduce((sum, p) => sum + p.total, 0);
  const loadPercent = totalSamples > 0 ? Math.round((totalLoaded / totalSamples) * 100) : 0;

  // Transpose handler
  const handleTranspose = useCallback((amount: number) => {
    let newTranspose = transpose + amount;
    newTranspose = Math.max(-24, Math.min(24, newTranspose));
    setTranspose(newTranspose);
    if (isRemoteMode) {
      remoteService.sendToHost({ type: 'SET_TRANSPOSE', transpose: newTranspose });
    } else {
      engine.setTranspose(newTranspose);
    }
  }, [transpose, isRemoteMode]);

  // Sustain toggle handler
  const handleSustainToggle = useCallback(() => {
    if (isRemoteMode) {
      const next = !sustainOn;
      setSustainOn(next);
      remoteService.sendToHost({ type: 'SET_SUSTAIN', on: next });
    } else {
      const newState = engine.toggleSustain();
      setSustainOn(newState);
    }
  }, [isRemoteMode, sustainOn]);

  // Limiter toggle handler
  const handleLimiterToggle = useCallback(() => {
    if (isRemoteMode) {
      const next = !limiterOn;
      setLimiterOn(next);
      remoteService.sendToHost({ type: 'SET_LIMITER', on: next });
      return;
    }
    const next = engine.toggleLimiter();
    setLimiterOn(next);
    midiManager.updateSettings({ limiter: next });
  }, [isRemoteMode, limiterOn]);

  // ─── Worship pads (host drives droneEngine, a remote sends commands) ───
  useEffect(() => (isRemoteMode ? undefined : droneEngine.addStateListener(setPad)), [isRemoteMode]);

  const handlePadClick = useCallback((k: DroneKey) => {
    const isToggle = pad.playing && pad.key === k;
    if (isRemoteMode) {
      remoteService.sendToHost({ type: 'TRIGGER_PAD', key: k, isToggle });
      return;
    }
    if (!engineStarted) return;
    if (isToggle) droneEngine.stop();
    else droneEngine.play(k);
  }, [isRemoteMode, engineStarted, pad.playing, pad.key]);

  const handlePadStop = useCallback(() => {
    if (isRemoteMode) remoteService.sendToHost({ type: 'STOP_PAD' });
    else droneEngine.stop();
  }, [isRemoteMode]);

  const handlePadVolume = useCallback((v: number) => {
    if (isRemoteMode) {
      setPad((prev) => ({ ...prev, volume: v }));
      markEdited('droneVolume');
      remoteService.sendToHostThrottled('droneVolume', { type: 'SET_PAD_VOL', volume: v });
      return;
    }
    droneEngine.setVolume(v);
  }, [isRemoteMode, markEdited]);

  const handlePadSound = useCallback((sound: DroneSoundType) => {
    if (isRemoteMode) {
      setPad((prev) => ({ ...prev, sound }));
      markEdited('droneSound');
      remoteService.sendToHost({ type: 'SET_PAD_SOUND', sound });
      return;
    }
    droneEngine.setSoundType(sound);
  }, [isRemoteMode, markEdited]);

  // Emergency Panic: Cuts all voices, breaks loops, and silences any stuck notes immediately
  const handlePanic = useCallback(() => {
    midiManager.panic();
    engine.panic();
  }, []);

  const handleRecordToggle = useCallback(() => {
    if (!engineStarted || isRemoteMode) return;
    recorder.toggle();
  }, [engineStarted, isRemoteMode]);

  // Keyboard shortcuts: Space for sustain, ESC for Emergency Panic
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handlePanic();
        return;
      }
      if (e.code === 'Space' && !e.repeat && (engineStarted || isRemoteMode)) {
        e.preventDefault();
        if (!sustainOn) {
          handleSustainToggle();
        }
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && (engineStarted || isRemoteMode)) {
        e.preventDefault();
        if (sustainOn) {
          handleSustainToggle();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [engineStarted, isRemoteMode, sustainOn, handleSustainToggle, handlePanic]);

  // Patch navigation
  const filteredPatches = allPatches.filter((p) => {
    if (selectedPatchCategory === 'FAV') {
      return favorites.includes(p.id);
    }
    return selectedPatchCategory === 'ALL' || p.category.toUpperCase() === selectedPatchCategory;
  });
  const currentPatchIndex = filteredPatches.findIndex((p) => p.id === currentPatch.id);

  const handleNextPatch = useCallback(() => {
    if ((!engineStarted && !isRemoteMode) || isLoading || filteredPatches.length === 0) return;
    const nextIdx = currentPatchIndex === -1 ? 0 : (currentPatchIndex + 1) % filteredPatches.length;
    switchPatch(filteredPatches[nextIdx]);
  }, [engineStarted, isRemoteMode, isLoading, currentPatchIndex, filteredPatches, switchPatch]);

  const chassisRef = useRef<HTMLDivElement>(null);
  useFitToScreen(chassisRef, !isRemoteMode && !isMobilePhone, [layers.length, isDrumsOpen, engineStarted]);

  const handlePrevPatch = useCallback(() => {
    if ((!engineStarted && !isRemoteMode) || isLoading || filteredPatches.length === 0) return;
    const prevIdx = currentPatchIndex === -1 ? 0 : (currentPatchIndex - 1 + filteredPatches.length) % filteredPatches.length;
    switchPatch(filteredPatches[prevIdx]);
  }, [engineStarted, isRemoteMode, isLoading, currentPatchIndex, filteredPatches, switchPatch]);

  return (
    <>
    <div ref={chassisRef} className={`synth-chassis ${isRemoteMode ? 'remote-touch-mode' : ''}`}>
      <div className="wood-panel-left" />
      <div className="wood-panel-right" />

      <div className="synth-content">
        {/* Remote Surface Banner when in Tablet Mode */}
        {isRemoteMode && (
          <RemoteBanner
            sessionCode={sessionCode}
            status={remoteLink}
            patchName={currentPatch.name}
            onExitRemote={() => {
              window.location.href = '/';
            }}
          />
        )}

        {/* ═══ Top Control Bar ═══ */}
        <div className="top-bar">
          <div className="top-bar-left">
            <div className="brand-section">
              <div className="brand-logo-row">
                <span className="brand-name">SMOTIF</span>
                <span className="model-badge">XS 1</span>
              </div>
              <div className="brand-subtitle">MULTI-TIMBRAL WORKSTATION</div>
            </div>
          </div>

          <div className="top-bar-center">
            <div className="lcd-display">
              {/* LCD Top Header Row: Status, Category, and CPU % */}
              <div className="lcd-header-row">
                <span className="lcd-header-left">44.1kHz</span>
                <span className="lcd-title">{isLoading ? 'LOADING' : currentPatch.category.toUpperCase()}</span>
                <div className="lcd-status-badge" title="Real-time WebAudio Engine Load">
                  <span 
                    className="lcd-cpu-dot" 
                    style={{ 
                      background: cpuUsage > 75 ? '#ff3d00' : cpuUsage > 45 ? '#ffd600' : '#00e676',
                      boxShadow: `0 0 5px ${cpuUsage > 75 ? '#ff3d00' : cpuUsage > 45 ? '#ffd600' : '#00e676'}`
                    }} 
                  />
                  <span className="lcd-cpu-text">CPU {cpuUsage}%</span>
                </div>
              </div>

              {isLoading ? (
                <>
                  <span className="lcd-value">{currentPatch.name}</span>
                  <div className="lcd-progress-bar">
                    <div className="lcd-progress-fill" style={{ width: `${loadPercent}%` }} />
                  </div>
                  <span className="lcd-hint">{loadPercent}% — Loading samples…</span>
                </>
              ) : (
                <>
                  <div className="lcd-patch-nav">
                    <button className="lcd-nav-btn" onClick={handlePrevPatch} disabled={(!engineStarted && !isRemoteMode) || isLoading}>◀</button>
                    <div className="lcd-patch-name-wrap">
                      <span className="lcd-value" style={{ marginTop: 0 }}>{currentPatch.name}</span>
                      <button 
                        type="button" 
                        className={`lcd-fav-toggle-btn ${favorites.includes(currentPatch.id) ? 'active' : ''}`}
                        onClick={() => toggleFavorite(currentPatch.id)}
                        title={favorites.includes(currentPatch.id) ? 'Favorited (Click to remove)' : 'Add to Favorites'}
                        aria-label="Toggle favorite"
                      >
                        ★
                      </button>
                    </div>
                    <button className="lcd-nav-btn" onClick={handleNextPatch} disabled={(!engineStarted && !isRemoteMode) || isLoading}>▶</button>
                  </div>
                  <span className="lcd-hint">{currentPatch.description}</span>
                </>
              )}
            </div>

            <div className="transpose-controls">
              <button 
                className="transpose-btn" 
                onClick={() => handleTranspose(-1)}
                disabled={(!engineStarted && !isRemoteMode) || transpose <= -24}
              >
                -
              </button>
              <div className="transpose-display">
                <span className="transpose-label">TRANSPOSE</span>
                <span className="transpose-value">{transpose > 0 ? `+${transpose}` : transpose}</span>
              </div>
              <button 
                className="transpose-btn" 
                onClick={() => handleTranspose(1)}
                disabled={(!engineStarted && !isRemoteMode) || transpose >= 24}
              >
                +
              </button>
            </div>
          </div>

          <div className="top-bar-right">
            {engineStarted && !isRemoteMode && (
              <div className="recorder-section">
                {isRecording && (
                  <span className="record-time">
                    {Math.floor(recordTime / 60).toString().padStart(2, '0')}:
                    {(recordTime % 60).toString().padStart(2, '0')}
                  </span>
                )}
                <button 
                  className={`record-btn ${isRecording ? 'recording' : ''}`}
                  onClick={handleRecordToggle}
                  title="Record Audio"
                >
                  <div className="record-dot" />
                  {isRecording ? 'STOP' : 'REC'}
                </button>
              </div>
            )}

            {!isRemoteMode && (
              <div
                className="midi-status"
                onClick={() => setIsSettingsOpen(true)}
                title="Click to open MIDI Settings & Live Event Monitor"
                style={{ cursor: 'pointer' }}
              >
                <div className={`midi-led ${midiConnected ? 'connected' : ''} ${midiActivity ? 'active' : ''}`} />
                <span className="midi-label">{midiConnected ? midiDevice : 'MIDI'}</span>
              </div>
            )}

            {/* Wireless Remote Button on Host */}
            {!isRemoteMode && (
              <button
                className={`remote-pair-btn ${remoteConnectedCount > 0 ? 'active' : ''}`}
                onClick={handleOpenRemoteModal}
                title="Wireless Tablet Remote Control"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <rect x="5" y="2" width="14" height="20" rx="2" ry="2" />
                  <line x1="12" y1="18" x2="12.01" y2="18" />
                </svg>
                <span>REMOTE</span>
                {remoteConnectedCount > 0 && <span className="remote-badge-count">{remoteConnectedCount}</span>}
              </button>
            )}

            {/* Arpeggiator Quick Button (phones use the tab bar) */}
            {!isRemoteMode && !isMobilePhone && (
              <button
                className={`arp-quick-btn ${arpActive ? 'active' : ''}`}
                onClick={() => setIsArpOpen(true)}
                title="Workstation Arpeggiator Settings"
              >
                <span className="arp-quick-led" />
                <span>ARP</span>
              </button>
            )}

            {/* Drum Machine Quick Button (phones use the tab bar) */}
            {!isRemoteMode && !isMobilePhone && (
              <button
                className={`arp-quick-btn ${isDrumsOpen ? 'active' : ''}`}
                onClick={() => setIsDrumsOpen(!isDrumsOpen)}
                title="Drum Machine"
              >
                <span className="arp-quick-led" />
                <span>DRUMS</span>
              </button>
            )}

            {/* Download Desktop App Button: Windows only matters on desktops, not inside
                the app itself, a remote controller, phones or touch tablets */}
            {!IS_DESKTOP_APP && !isRemoteMode && !isMobilePhone && !isTouchOnly && (
              <a
                href="https://github.com/J-L-A/smotif-xs1/releases/latest"
                target="_blank"
                rel="noopener noreferrer"
                className="download-desktop-btn"
                title="Download SMOTIF XS1 for Windows: lower audio latency (~10–20 ms) for live use"
                aria-label="Download Desktop App"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" style={{ flexShrink: 0 }}>
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                <span>PC APP</span>
              </a>
            )}

            {/* Gear Settings Button */}
            <button
              className="gear-settings-btn"
              onClick={() => setIsSettingsOpen(true)}
              title="MIDI, Latency & System Settings"
              aria-label="Settings"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </button>

            {!engineStarted && !isRemoteMode && (
              <button className="power-btn" onClick={startEngine}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M18.36 6.64a9 9 0 1 1-12.73 0" /><line x1="12" y1="2" x2="12" y2="12" />
                </svg>
                POWER ON
              </button>
            )}
          </div>
        </div>

        {/* ═══ Workstation Body (Blurred when Engine is Powered Off) ═══ */}
        <div 
          className={`workstation-body ${!engineStarted && !isRemoteMode ? 'standby-blurred' : ''} ${isMobilePhone ? 'mobile-phone-mode' : ''}`}
          onClick={!engineStarted && !isRemoteMode ? startEngine : undefined}
          title={!engineStarted && !isRemoteMode ? 'Click POWER ON or click here to start audio engine' : undefined}
        >
          {/* Phone Navigation Tabs (Mobile View Only) */}
          {isMobilePhone && (
            <div className={`mobile-view-nav ${isRemoteMode ? 'remote-nav' : ''}`}>
              <button 
                className={`mobile-nav-pill ${mobileTab === 'mixer' ? 'active' : ''}`} 
                onClick={(e) => { e.stopPropagation(); setMobileTab('mixer'); }}
              >
                MIXER
              </button>
              {!isRemoteMode && (
                <button 
                  className={`mobile-nav-pill ${mobileTab === 'keys' ? 'active' : ''}`} 
                  onClick={(e) => { e.stopPropagation(); setMobileTab('keys'); }}
                >
                  PIANO
                </button>
              )}
              <button 
                className={`mobile-nav-pill ${mobileTab === 'pads' ? 'active' : ''}`} 
                onClick={(e) => { e.stopPropagation(); setMobileTab('pads'); }}
              >
                PADS
              </button>
              <button 
                className={`mobile-nav-pill ${mobileTab === 'patches' ? 'active' : ''}`} 
                onClick={(e) => { e.stopPropagation(); setMobileTab('patches'); }}
              >
                SOUNDS
              </button>
              {!isRemoteMode && (
                <button 
                  className={`mobile-nav-pill ${mobileTab === 'drums' ? 'active' : ''}`} 
                  onClick={(e) => { e.stopPropagation(); setMobileTab('drums'); }}
                >
                  DRUMS
                </button>
              )}
              {!isRemoteMode && (
                <button 
                  className={`mobile-nav-pill arp-pill ${arpActive ? 'active' : ''}`} 
                  onClick={(e) => { e.stopPropagation(); setIsArpOpen(true); }}
                >
                  ⚡ ARP
                </button>
              )}

            </div>
          )}

              {/* Middle Row: Patches & Ambient Worship Pads (Shown if desktop/tablet or matching phone tab) */}
              {(!isMobilePhone || mobileTab === 'patches' || mobileTab === 'pads') && (
                <div className="middle-dashboard-row">
                  {(!isMobilePhone || mobileTab === 'patches') && (
                    <PatchSelectorBar
                      allPatches={allPatches}
                      currentPatch={currentPatch}
                      selectedCategory={selectedPatchCategory}
                      favorites={favorites}
                      onSelectCategory={setSelectedPatchCategory}
                      onSelectPatch={switchPatch}
                      onToggleFavorite={toggleFavorite}
                      onOpenCustomize={() => setIsCustomizeOpen(true)}
                      onResetPatch={resetPatch}
                      onSavePatch={savePatch}
                      onDeletePatch={deleteUserPatch}
                      engineStarted={engineStarted || isRemoteMode}
                      isLoading={isLoading}
                      remoteMode={isRemoteMode}
                    />
                  )}
                  {(!isMobilePhone || mobileTab === 'pads') && (
                    <AmbientPadBar
                      enabled={engineStarted || isRemoteMode}
                      playing={pad.playing}
                      currentKey={pad.key}
                      volume={pad.volume}
                      sound={pad.sound}
                      onPadClick={handlePadClick}
                      onStop={handlePadStop}
                      onVolumeChange={handlePadVolume}
                      onSoundChange={handlePadSound}
                    />
                  )}
                </div>
              )}

              {/* ═══ Drum Machine (Shown if toggled on desktop/tablet, or drums tab on phone) ═══ */}
              {((!isMobilePhone && isDrumsOpen) || (isMobilePhone && mobileTab === 'drums')) && (
                 <Suspense fallback={null}>
                   <DrumMachine engineStarted={engineStarted || isRemoteMode} />
                 </Suspense>
              )}

              {/* ═══ Mixer + Controls (Shown if desktop/tablet or mixer tab) ═══ */}
              {(!isMobilePhone || mobileTab === 'mixer') && (
                <div className="mixer-section">
                  {/* Channel Strips */}
                  <div className="mixer-channels">
                    {layers.map((layer, idx) => (
                      <Fader
                        key={`${currentPatch.id}-${idx}`}
                        value={layer.volume}
                        label={layer.label}
                        color={layer.color}
                        muted={layer.muted}
                        solo={layer.solo}
                        loaded={layer.loaded}
                        reverbSend={layer.reverbSend}
                        range={splitRangeLabel(layer.keyLow, layer.keyHigh)}
                        onVolumeChange={(v) => {
                          if (isRemoteMode) {
                            setLayers((prev) => {
                              const next = [...prev];
                              if (next[idx]) next[idx] = { ...next[idx], volume: v };
                              return next;
                            });
                            markEdited(`vol${idx}`);
                            remoteService.sendToHostThrottled(`vol${idx}`, { type: 'SET_LAYER_VOL', layerIndex: idx, volume: v });
                          } else {
                            engine.setLayerVolume(idx, v);
                          }
                        }}
                        onReverbChange={(v) => {
                          if (isRemoteMode) {
                            setLayers((prev) => {
                              const next = [...prev];
                              if (next[idx]) next[idx] = { ...next[idx], reverbSend: v };
                              return next;
                            });
                            markEdited(`rev${idx}`);
                            remoteService.sendToHostThrottled(`rev${idx}`, { type: 'SET_LAYER_REVERB', layerIndex: idx, reverbSend: v });
                          } else {
                            engine.setLayerReverbSend(idx, v);
                          }
                        }}
                        onMute={() => {
                          if (isRemoteMode) {
                            remoteService.sendToHost({ type: 'SET_LAYER_MUTE', layerIndex: idx, muted: !layer.muted });
                          } else {
                            engine.toggleMute(idx);
                          }
                        }}
                        onSolo={() => {
                          if (isRemoteMode) {
                            remoteService.sendToHost({ type: 'SET_LAYER_SOLO', layerIndex: idx, solo: !layer.solo });
                          } else {
                            engine.toggleSolo(idx);
                          }
                        }}
                      />
                    ))}

                    {/* Quick Add Layer Button (Desktop Host Only) */}
                    {!isRemoteMode && engineStarted && !isMobilePhone && (
                      <div
                        className="add-layer-card"
                        onClick={() => setIsCustomizeOpen(true)}
                        title="Add a new sound or pad layer"
                      >
                        <div className="add-layer-plus">+</div>
                        <div className="add-layer-text">ADD LAYER</div>
                      </div>
                    )}
                  </div>

                  {/* Master Section */}
                  <div className="master-section">
                    <div className="master-header">
                      <div className="master-led" />
                      <span className="master-title">MASTER</span>
                    </div>

                    <div className="master-controls">
                      {/* Stereo VU Meter */}
                      <VuMeter remoteLevel={remoteMeterLevel} isRemote={isRemoteMode} />

                      {/* Prominent Master Volume Knob */}
                      <div className="master-volume-wrap">
                        <Knob label="VOLUME" min={0} max={127} value={masterVolume} onChange={handleMasterVolume} size={38} />
                      </div>

                      {/* 2x2 Master Control Knobs Matrix */}
                      <div className="master-knobs-grid">
                        <div className="grid-knob-cell">
                          <Knob label="REVERB" min={0} max={127} value={reverbMix} onChange={handleReverbMix} size={32} />
                        </div>
                        <div className="grid-knob-cell">
                          <Knob label="DECAY" min={0} max={127} value={reverbDecay} onChange={handleDecay} size={32} />
                        </div>
                        <div className="grid-knob-cell">
                          <Knob label="PRESENCE" min={0} max={127} value={presence} onChange={handlePresence} size={32} />
                        </div>
                        <div className="grid-knob-cell">
                          <Knob label="MAXIMIZER" min={0} max={127} value={maximizer} onChange={handleMaximizer} size={32} />
                        </div>
                      </div>

                      {/* Master Action Switches (Sustain & Limiter - Stacked Vertically) */}
                      <div className="master-switches-row" style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%' }}>
                        <button
                          className={`sustain-btn ${sustainOn ? 'active' : ''}`}
                          onClick={(e) => { e.stopPropagation(); handleSustainToggle(); }}
                          disabled={!engineStarted && !isRemoteMode}
                          title="Toggle Sustain Pedal (Large lush worship bloom)"
                        >
                          <div className="sustain-led" />
                          <span>SUSTAIN</span>
                        </button>
                        <button
                          className={`sustain-btn limiter-btn ${limiterOn && !liveMode ? 'active' : ''} ${liveMode ? 'live-mode' : ''}`}
                          onClick={(e) => { e.stopPropagation(); handleLimiterToggle(); }}
                          disabled={(!engineStarted && !isRemoteMode) || liveMode}
                          title={liveMode
                            ? 'Live Mode is on: limiter bypassed for ~12 ms lower latency (change in Settings → Audio)'
                            : 'Toggle Master Anti-Clip Limiter (Brickwall true-peak protection)'}
                        >
                          <div className={`sustain-led ${liveMode ? 'live-led-active' : limiterOn ? 'limiter-led-active' : ''}`} />
                          <span>{liveMode ? 'LIVE MODE' : 'LIMITER'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

          {/* ═══ Keyboard & Wheels Dock (Host Only — Shown on desktop/tablet or keys tab) ═══ */}
          {!isRemoteMode && (!isMobilePhone || mobileTab === 'keys') && (
            <div className="keyboard-container-wrap" style={{ display: 'flex', width: '100%', alignItems: 'flex-end', gap: '12px', marginTop: '8px' }}>
              {!isMobilePhone && (
                <div className="wheels-wrapper" style={{ flex: '0 0 84px', width: '84px', minWidth: '84px' }}>
                  <Wheels
                    onPitchBend={(v) => engine.setPitchBend(v)}
                    onModulation={(v) => engine.setModulation(v)}
                  />
                </div>
              )}
              <div className="keyboard-keys-wrapper" style={{ flex: '1 1 0%', minWidth: 0, width: '100%' }}>
                <Keyboard startOctave={2} numOctaves={isMobilePhone ? 2 : 4} />
              </div>
            </div>
          )}

          {/* ═══ Mobile Floating Quick Master Dock (on keys, pads, and sounds tabs) ═══ */}
          {isMobilePhone && mobileTab !== 'mixer' && (
            <div className="mobile-master-dock">
              <div className="mobile-dock-level">
                <VuMeter remoteLevel={remoteMeterLevel} isRemote={isRemoteMode} variant="line" />
              </div>
              <div className="mobile-dock-knobs">
                <Knob label="VOL" min={0} max={127} value={masterVolume} onChange={handleMasterVolume} size={34} />
                <Knob label="REV" min={0} max={127} value={reverbMix} onChange={handleReverbMix} size={34} />
              </div>
              <div style={{ display: 'flex', gap: '4px' }}>
                <button
                  className={`mobile-dock-sustain ${sustainOn ? 'active' : ''}`}
                  onClick={(e) => { e.stopPropagation(); handleSustainToggle(); }}
                  disabled={!engineStarted && !isRemoteMode}
                >
                  SUSTAIN
                </button>
                <button
                  className={`mobile-dock-sustain ${limiterOn && !liveMode ? 'active' : ''} ${liveMode ? 'live-mode' : ''}`}
                  style={limiterOn && !liveMode ? { borderColor: '#00838f', color: '#00e5ff' } : {}}
                  onClick={(e) => { e.stopPropagation(); handleLimiterToggle(); }}
                  disabled={(!engineStarted && !isRemoteMode) || liveMode}
                  title={liveMode ? 'Live Mode is on: limiter bypassed for lower latency' : 'Toggle Master Anti-Clip Limiter'}
                >
                  {liveMode ? 'LIVE' : 'LIMITER'}
                </button>
              </div>
            </div>
          )}

          {!isRemoteMode && !isMobilePhone && (
            <div className="keyboard-hint">
              Press <kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><kbd>F</kbd> … to play · <kbd>W</kbd><kbd>E</kbd><kbd>T</kbd><kbd>Y</kbd> for sharps · Hold <kbd>Space</kbd> for sustain · Connect MIDI for full range
            </div>
          )}
        </div>

      </div>
    </div>

    {/* Modals live outside the chassis: the fit-to-screen transform on the chassis
        would otherwise make their position:fixed overlays relative to it */}
        <Suspense fallback={null}>
          {/* ═══ Customize Modal ═══ */}
          {isCustomizeOpen && (
            <CustomizeModal
              isOpen
              onClose={() => setIsCustomizeOpen(false)}
              currentPatch={currentPatch}
              onSaveAsPatch={handleSaveAsPatch}
            />
          )}

          {/* ═══ Settings Modal ═══ */}
          {isSettingsOpen && (
            <SettingsModal
              isOpen
              onClose={() => setIsSettingsOpen(false)}
              midiConnected={midiConnected}
              midiDeviceName={midiDevice}
            />
          )}

          {/* ═══ Remote Controller Pairing Modal ═══ */}
          {isRemoteModalOpen && (
            <RemoteModal
              isOpen
              onClose={() => setIsRemoteModalOpen(false)}
              sessionCode={sessionCode}
              connectedCount={remoteConnectedCount}
              onRegenerateCode={handleRegenerateCode}
            />
          )}
        </Suspense>

        {/* ═══ Arpeggiator Modal ═══ */}
        <ArpModal
          isOpen={isArpOpen}
          onClose={() => setIsArpOpen(false)}
        />
    </>
  );
}

export default App;
