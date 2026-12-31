import { IS_DESKTOP_APP, electronAPI } from '../platform';
import {
  SplendidGrandPiano,
  Soundfont,
  ElectricPiano,
  Mallet,
  Versilian,
  Mellotron,
  Sampler,
  Smolken,
  Reverb,
  CacheStorage,
  type Smplr,
  type LoadProgress,
} from 'smplr';
import { recorder } from './recorder';
import { droneEngine } from './drone';
import { WorshipPadSynth } from './worshipPad';

import type { LayerConfig, LayerState, LayerType, MultiPatch } from './patches';
import { resolveLayerType } from './patches';
import { rhodesMk1Preset, salamanderGrandPreset, honkyTonkPreset } from './freeLibraries';

// Re-exported so existing `from './audio/engine'` imports keep working.
export * from './patches';

// ─── Engine ───────────────────────────────────────────────────

export interface TriggeredVoice {
  instrument: Smplr;
  shiftedNote: number;
  layerType?: LayerType;
  startTime?: number;
  /** Input key that triggered this voice */
  note?: number;
  /** Stops exactly this voice with its natural release */
  stop?: (time?: number) => void;
  /** True once key-up/pedal-up release (or a steal) has started */
  released?: boolean;
  /** AudioBufferSourceNodes instantiated for this voice */
  sources?: AudioBufferSourceNode[];
  /** Per-sample parts: buffer source + its smplr envelope gain (when the layout is recognised) */
  parts?: { src: AudioBufferSourceNode; env?: GainNode; vel?: GainNode }[];
  /** Release time (s) computed at note-on */
  release?: number;
  /** Start time and time-constant of the exponential release currently applied */
  relStart?: number;
  relTau?: number;
}

// ─── Velocity → Brightness Voicing ─────────────────────────────
// Per-voice low-pass cutoff = base + velocity^shape * range (Hz).
//   base:  how dark the softest note is
//   range: how much brighter it gets at full velocity
//   shape: >1 = stays mellow until you dig in (bark), <1 = opens up quickly
// Giving every instrument its own curve is a big part of what makes them feel
// different under the fingers, even before the samples are considered.
/** Running inside the Electron desktop app (exposed by the preload script). */
const IS_ELECTRON = IS_DESKTOP_APP;

/**
 * Each DynamicsCompressorNode delays the signal by a fixed ~6 ms look-ahead (Chrome, Safari,
 * Firefox and Electron alike), so the glue compressor + peak limiter add ~12 ms to every note.
 */
export const COMPRESSOR_LOOKAHEAD_MS = 6;

/** Maps dBFS onto the master meter scale (-48 / -24 / -12 / 0 / +6 at 0, ¼, ½, ¾, 1). */
export function meterPosition(db: number): number {
  if (!Number.isFinite(db) || db <= -48) return 0;
  if (db <= -24) return ((db + 48) / 24) * 0.25;
  if (db <= -12) return 0.25 + ((db + 24) / 12) * 0.25;
  if (db <= 0) return 0.5 + ((db + 12) / 12) * 0.25;
  return Math.min(1, 0.75 + (db / 6) * 0.25);
}

const VELOCITY_BRIGHTNESS: Partial<Record<LayerType, [base: number, range: number, shape: number]>> = {
  // Acoustic pianos
  'splendid-grand-piano':     [2800, 17200, 1.35], // felt hammers: warm soft, brilliant hard
  'korg-m1-piano':            [5200, 14800, 0.9],  // bright digital piano, little velocity filtering
  'yamaha-grand':             [4200, 15800, 1.1],  // Yamaha: brighter and more forward than the Steinway
  'honky-tonk-piano':         [3000, 15000, 1.0],  // worn hammers, always a bit jangly
  'rhodes-mk1':               [2200, 15000, 1.5],  // real tines: velvet soft, bark comes from the samples

  // Electric pianos
  'electric-piano-cp80':      [2600, 15000, 1.2],  // bright electric grand
  'electric-piano-wurlitzer': [1300,  9500, 1.7],  // dark and round, reedy bark when struck hard
  'roland-rd1000-ep':         [3600, 16000, 1.1],  // glassy ballad bell
  'dx7-fm':                   [5500, 14500, 0.8],  // FM: crystalline at every dynamic
  'casio-cz-ep':              [3000, 12000, 0.9],  // nasal, punchy, opens quickly
  'clavinet':                 [2000, 16000, 1.0],  // funky: velocity = bite
  'harpsichord':              [6000, 14000, 1.0],  // plucked: always bright, a little velocity colour

  // Mallets, guitars, harp
  'vibraphone':               [2200, 14000, 1.3],
  'marimba':                  [1500, 10500, 1.4],  // wooden, darker than vibes
  'nylon-guitar':             [1800, 11000, 1.4],  // warm classical
  'acoustic-guitar-steel':    [3000, 16000, 1.2],  // bright folk strum
  'orchestral-harp':          [2400, 17600, 1.3],
  'pizzicato-strings':        [2000, 14000, 1.3],

  // Brass and leads: real brass gets dramatically brighter when played louder
  'brass-section':            [1200, 14500, 1.6],
  'synth-brass':              [1600, 13000, 1.3],  // filter-envelope feel
  'tenor-sax':                [1400, 14000, 1.5],  // subtone when soft, honk and growl when pushed
  'nexus-supersaw':           [4500, 15500, 0.9],
  'nexus-pluck':              [2500, 17500, 0.8],  // velocity-sensitive pluck brightness
  'bass':                     [1200,  6500, 1.3],  // round fingered bass, growl when dug in
  'upright-bass':             [1400,  8000, 1.2],  // woody pizz, finger noise when plucked hard
};

export class SynthEngine {
  private ctx: AudioContext | null = null;
  private reverb: ReturnType<typeof Reverb> | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private analyserData: Float32Array | null = null;
  // Loaded instruments by layer type, in least-recently-used order (Map keeps
  // insertion order; a cache hit is re-inserted at the end).
  private instrumentCache: Map<string, Smplr> = new Map();
  // Instruments whose reverb send is already wired. smplr's addEffect() adds a new
  // send on every call, so wiring it again on a cache hit would stack sends.
  private reverbWired = new WeakSet<object>();
  private storage = CacheStorage('motif-xs8');

  private _layers: LayerState[] = [];
  private _isInitialized = false;
  private _masterVolume = 100; // 0-127
  private _decay = 64; // 0-127 (controls voice release time & reverb decay)
  private _globalTranspose = 0; // -12 to +12
  private _sustain = false;
  private _pedalValue = 0; // 0-127 continuous pedal position (Dexibell continuous sustain)
  private _halfPedal = false;
  private _pedalDepth = 0; // 0.0 to 1.0 normalized half-pedal depth
  private _sustainedNotes: Set<number> = new Set();
  private _damperNoiseEnabled = true;
  private _damperNoiseVolume = 0.6; // subtle, natural acoustic soundboard noise
  private _pedalReleaseTimeout: ReturnType<typeof setTimeout> | null = null;
  private soundboardResonance: BiquadFilterNode | null = null;
  private _ecoMode = false;
  // Debounce flag for updateSympatheticAcousticBloom — prevents 10+ setTargetAtTime calls per chord
  private _bloomScheduled = false;
  // Node-creation log, only non-null while instrument.start() is running inside noteOn()
  private _captureLog: { kind: 'src' | 'gain'; node: AudioNode }[] | null = null;
  private _reverbMix = 65 / 127; // REVERB knob (0-1), base level of the reverb return
  private _audioOutputMode: 'stereo' | 'mono' = 'stereo';
  private outputGain: GainNode | null = null;
  private _limiterEnabled = true;
  private limiterNode: DynamicsCompressorNode | null = null;
  // Live mode: route around both compressors (glue + limiter) to remove their look-ahead delay
  private _liveMode = IS_ELECTRON;
  private _keepAwake: GainNode | null = null;
  private _liveModeListeners: Set<(on: boolean) => void> = new Set();
  private glueIn: GainNode | null = null;
  private glueBypass: GainNode | null = null;
  private limiterIn: GainNode | null = null;
  private limiterBypass: GainNode | null = null;
  private eqPresence: BiquadFilterNode | null = null;
  private eqAir: BiquadFilterNode | null = null;
  private _presence = 64; // 0-127, default 64 (neutral acoustic presence)
  private _maximizer = 0; // 0-127, default 0 (BBE 882 Sound Maximizer: Lo Contour + Process Definition)
  private maximizerIn: GainNode | null = null;
  private maximizerOut: GainNode | null = null;
  private maximizerDry: GainNode | null = null;
  private maximizerWet: GainNode | null = null;
  private maximizerWetIn: GainNode | null = null;
  private bbeLowDelay: DelayNode | null = null;
  private bbeMidDelay: DelayNode | null = null;
  private bbeLoContourFilter: BiquadFilterNode | null = null;
  private bbeMidDeBoxFilter: BiquadFilterNode | null = null;
  private bbeProcessFilter: BiquadFilterNode | null = null;
  private bbeAirFilter: BiquadFilterNode | null = null;
  
  // Tracks input note -> array of triggered layer voices
  private _playingNotes: Map<number, TriggeredVoice[]> = new Map();
  // Every voice still producing sound (held, sustained, or in its release tail), oldest first
  private _liveVoices: Set<TriggeredVoice> = new Set();
  private _voiceSeq = 0;

  constructor() {
    try {
      const savedLimiter = localStorage.getItem('smotif-limiter-enabled');
      if (savedLimiter !== null) {
        this._limiterEnabled = JSON.parse(savedLimiter);
      }
      const savedLive = localStorage.getItem('smotif-live-mode');
      if (savedLive !== null) {
        this._liveMode = JSON.parse(savedLive) === true;
      }
      const savedPresence = localStorage.getItem('smotif-presence');
      if (savedPresence !== null) {
        this._presence = Number(savedPresence);
      }
      const savedMaximizer = localStorage.getItem('smotif-maximizer') ?? localStorage.getItem('smotif-harmonizer');
      if (savedMaximizer !== null) {
        this._maximizer = Number(savedMaximizer);
      }
    } catch {}
  }

  private noteListeners: Set<(note: number, isOn: boolean) => void> = new Set();
  private _panicHandlers: Set<() => void> = new Set();

  registerPanicHandler(handler: () => void): () => void {
    this._panicHandlers.add(handler);
    return () => { this._panicHandlers.delete(handler); };
  }

  addNoteListener(cb: (note: number, isOn: boolean) => void) {
    this.noteListeners.add(cb);
    return () => { this.noteListeners.delete(cb); };
  }

  private onLoadProgressCb: ((layerIdx: number, progress: LoadProgress) => void) | null = null;
  private onLayersChangedCb: ((layers: LayerState[]) => void) | null = null;

  get isInitialized() { return this._isInitialized; }
  get layers() { return this._layers; }
  get masterVolume() { return this._masterVolume; }
  get decay() { return this._decay; }
  get sustain() { return this._sustain; }
  get pedalValue() { return this._pedalValue; }
  get halfPedal() { return this._halfPedal; }
  get pedalDepth() { return this._pedalDepth; }
  get damperNoiseEnabled() { return this._damperNoiseEnabled; }
  setDamperNoiseEnabled(val: boolean) { this._damperNoiseEnabled = val; }
  get damperNoiseVolume() { return this._damperNoiseVolume; }
  setDamperNoiseVolume(val: number) { this._damperNoiseVolume = Math.max(0, Math.min(1, val)); }
  get transpose() { return this._globalTranspose; }
  get ecoMode() { return this._ecoMode; }
  setEcoMode(val: boolean) { this._ecoMode = val; }
  get limiterEnabled() { return this._limiterEnabled; }
  get liveMode() { return this._liveMode; }
  /** Extra delay the master bus processing adds right now, in ms. */
  get processingLatencyMs() { return this._liveMode ? 0 : 2 * COMPRESSOR_LOOKAHEAD_MS; }
  setLiveMode(val: boolean) {
    if (val === this._liveMode) return;
    this._liveMode = val;
    try {
      localStorage.setItem('smotif-live-mode', JSON.stringify(val));
    } catch {}
    this.applyLiveRouting(0.03);
    this._liveModeListeners.forEach(cb => cb(val));
  }
  addLiveModeListener(cb: (on: boolean) => void) {
    this._liveModeListeners.add(cb);
    return () => { this._liveModeListeners.delete(cb); };
  }
  setLimiterEnabled(val: boolean) {
    this._limiterEnabled = val;
    this.applyLimiterSettings();
    try {
      localStorage.setItem('smotif-limiter-enabled', JSON.stringify(val));
    } catch {}
  }
  toggleLimiter(): boolean {
    this.setLimiterEnabled(!this._limiterEnabled);
    return this._limiterEnabled;
  }
  get presence() { return this._presence; }
  setPresence(val: number) {
    this._presence = Math.max(0, Math.min(127, Math.round(val)));
    try {
      localStorage.setItem('smotif-presence', String(this._presence));
    } catch {}
    if (!this.ctx || !this.eqPresence || !this.eqAir) return;
    const now = this.ctx.currentTime;
    const norm = (this._presence - 64) / 64; // -1.0 to +1.0
    this.eqPresence.gain.setTargetAtTime(1.1 + norm * 4.5, now, 0.02);
    this.eqAir.gain.setTargetAtTime(1.4 + norm * 5.0, now, 0.02);
  }

  get maximizer() { return this._maximizer; }
  get harmonizer() { return this._maximizer; } // backward-compatibility alias

  setMaximizer(val: number) {
    this._maximizer = Math.max(0, Math.min(127, Math.round(val)));
    try {
      localStorage.setItem('smotif-maximizer', String(this._maximizer));
    } catch {}

    if (
      !this.ctx ||
      !this.maximizerDry ||
      !this.maximizerWet ||
      !this.bbeLoContourFilter ||
      !this.bbeProcessFilter ||
      !this.bbeAirFilter ||
      !this.bbeMidDeBoxFilter
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    const norm = this._maximizer / 127; // 0.0 to 1.0

    if (this._maximizer === 0) {
      // Bit-exact true bypass: disconnect wet path input, 100% dry, zero delay, zero coloration, zero DSP
      this.maximizerDry.gain.setTargetAtTime(1.0, now, 0.015);
      this.maximizerWet.gain.setTargetAtTime(0.0, now, 0.015);
      this.maximizerWetIn?.gain.setTargetAtTime(0.0, now, 0.015);
      this.bbeLoContourFilter.gain.setTargetAtTime(0, now, 0.02);
      this.bbeProcessFilter.gain.setTargetAtTime(0, now, 0.02);
      this.bbeAirFilter.gain.setTargetAtTime(0, now, 0.02);
      this.bbeMidDeBoxFilter.gain.setTargetAtTime(0, now, 0.02);
      return;
    }

    // Active BBE processing: enable wet branch input
    this.maximizerWetIn?.gain.setTargetAtTime(1.0, now, 0.015);

    // Smooth equal-power blend into BBE Sonic Maximizer
    const dryGain = Math.cos(norm * 0.5 * Math.PI);
    const wetGain = Math.sin(norm * 0.5 * Math.PI);
    this.maximizerDry.gain.setTargetAtTime(dryGain, now, 0.02);
    this.maximizerWet.gain.setTargetAtTime(wetGain, now, 0.02);

    // BBE Lo Contour: 0 dB to +4.5 dB tight low-end punch at 55 Hz
    const loContourDb = norm * 4.5;
    this.bbeLoContourFilter.gain.setTargetAtTime(loContourDb, now, 0.02);

    // BBE De-box: 0 dB to -1.2 dB clarity dip at 360 Hz (removes cardboard boxiness)
    const deBoxDb = -norm * 1.2;
    this.bbeMidDeBoxFilter.gain.setTargetAtTime(deBoxDb, now, 0.02);

    // BBE Process Definition: 0 dB to +4.2 dB presence at 5.8 kHz
    const processDb = norm * 4.2;
    this.bbeProcessFilter.gain.setTargetAtTime(processDb, now, 0.02);

    // BBE Process Air: 0 dB to +3.6 dB sheen at 11.5 kHz
    const airDb = norm * 3.6;
    this.bbeAirFilter.gain.setTargetAtTime(airDb, now, 0.02);
  }

  setHarmonizer(val: number) {
    this.setMaximizer(val);
  }
  get audioContext() { return this.ctx; }
  get masterGainNode() { return this.synthBus || this.masterGain; }
  /** Final master gain (after the synth bus processing), for engines that bypass the synth bus */
  get masterOutputNode() { return this.masterGain; }

  setOnLoadProgress(cb: (layerIdx: number, progress: LoadProgress) => void) {
    this.onLoadProgressCb = cb;
  }

  setOnLayersChanged(cb: (layers: LayerState[]) => void) {
    this.onLayersChangedCb = cb;
  }

  private notifyLayersChanged() {
    this.onLayersChangedCb?.([...this._layers]);
  }

  private synthBus: GainNode | null = null;
  private modDelay: DelayNode | null = null;
  private modLfo: OscillatorNode | null = null;
  private modLfoGain: GainNode | null = null;
  private modFilter: BiquadFilterNode | null = null;
  private _pitchBend = 0; // -1.0 to +1.0
  private _modulation = 0; // 0.0 to 1.0
  // Shared LFO pool — one set of oscillators for all chorus/shimmer/ensemble effects
  // Replaces ~12 separate OscillatorNodes that would otherwise run permanently per patch load
  private _sharedLfo1: OscillatorNode | null = null; // ~0.8 Hz slow chorus
  private _sharedLfo2: OscillatorNode | null = null; // ~1.6 Hz medium chorus
  private _sharedLfo3: OscillatorNode | null = null; // ~2.3 Hz fast shimmer
  private activeBufferSources = new Set<AudioBufferSourceNode>();

  async init() {
    if (this._isInitialized) return;
    // Use lowest-latency AudioContext without forcing 44.1kHz sample rate.
    // On macOS and modern devices, hardware is natively 48kHz; omitting sampleRate
    // eliminates the browser/OS-level resampling buffer (+10ms to +25ms latency penalty).
    // In Electron (desktop app), use latencyHint: 0 for minimum possible buffer (5–15ms on Windows).
    // In browser, 'interactive' is safer as 0 may cause glitches on some OS/driver combinations.
    // Live mode asks the browser for its smallest buffer too (applies when audio starts).
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    this.ctx = new AudioContextClass({
      latencyHint: IS_ELECTRON || this._liveMode ? 0 : 'interactive',
    });

    // Intercept node creation ONLY while a keyboard voice is being started, so each voice
    // knows its own buffer sources + envelope gains (pitch bend, natural release shaping).
    // Drums, damper noise and pads are no longer tracked, so pitch bend doesn't detune them.
    const originalCreateBufferSource = this.ctx.createBufferSource.bind(this.ctx);
    const originalCreateGain = this.ctx.createGain.bind(this.ctx);
    this.ctx.createBufferSource = () => {
      const source = originalCreateBufferSource();
      if (this._captureLog) {
        this._captureLog.push({ kind: 'src', node: source });
        this.activeBufferSources.add(source);
        const onEnded = () => {
          this.activeBufferSources.delete(source);
          source.removeEventListener('ended', onEnded);
        };
        source.addEventListener('ended', onEnded);
      }
      return source;
    };
    this.ctx.createGain = () => {
      const gain = originalCreateGain();
      if (this._captureLog) this._captureLog.push({ kind: 'gain', node: gain });
      return gain;
    };

    // Master gain
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this._masterVolume / 127;

    // Synth Bus (all layers and sound sources sum into this bus before master)
    // 0.58 gain (-4.7 dB) provides clean summing headroom for 4 layered sounds
    this.synthBus = this.ctx.createGain();
    this.synthBus.gain.value = 0.58;

    // Real-Time Modulation & Vibrato Stage
    // Initialized at 5ms safe baseline delay to prevent buffer underflow and negative delay values
    this.modDelay = this.ctx.createDelay(0.05);
    this.modDelay.delayTime.value = 0.005; // 5ms safe baseline delay

    this.modLfoGain = this.ctx.createGain();
    this.modLfoGain.gain.value = 0; // Vibrato depth starts at 0

    this.modLfo = this.ctx.createOscillator();
    this.modLfo.type = 'sine';
    this.modLfo.frequency.value = 5.6; // 5.6Hz classic musical vibrato
    this.modLfo.connect(this.modLfoGain);
    this.modLfoGain.connect(this.modDelay.delayTime);
    this.modLfo.start();

    // ─── Shared LFO Pool ─────────────────────────────────────
    // 3 oscillators shared across ALL chorus/shimmer/ensemble effects in this engine instance.
    // Saves ~12 OscillatorNodes that would otherwise be created per patch and run permanently.
    this._sharedLfo1 = this.ctx.createOscillator();
    this._sharedLfo1.type = 'sine';
    this._sharedLfo1.frequency.value = 0.8;
    this._sharedLfo1.start();

    this._sharedLfo2 = this.ctx.createOscillator();
    this._sharedLfo2.type = 'sine';
    this._sharedLfo2.frequency.value = 1.6;
    this._sharedLfo2.start();

    this._sharedLfo3 = this.ctx.createOscillator();
    this._sharedLfo3.type = 'sine';
    this._sharedLfo3.frequency.value = 2.3;
    this._sharedLfo3.start();

    // Soundboard Sympathetic Resonance Filter (Dexibell T2L European spruce modeling)
    this.soundboardResonance = this.ctx.createBiquadFilter();
    this.soundboardResonance.type = 'peaking';
    this.soundboardResonance.frequency.value = 210; // 210Hz warm spruce soundboard acoustic fundamental
    this.soundboardResonance.Q.value = 1.0;
    this.soundboardResonance.gain.value = 0; // 0 dB when dampers rest on strings

    // Modulation Filter (warmth & presence sweep)
    this.modFilter = this.ctx.createBiquadFilter();
    this.modFilter.type = 'lowpass';
    this.modFilter.frequency.value = 20000;

    // Route: synthBus -> soundboardResonance -> modFilter -> modDelay -> [BBE Sound Maximizer] -> masterGain
    this.synthBus.connect(this.soundboardResonance);
    this.soundboardResonance.connect(this.modFilter);
    this.modFilter.connect(this.modDelay);

    // Initialize BBE Sound Maximizer DSP (BB2 / 882i Sonic Maximizer)
    this.initMaximizerDSP();
    
    // ─── Mastering Chain: Studio Acoustic Realism & Glue ──────
    // 1. Transparent Acoustic Glue Compressor
    // Preserves polyphonic dynamic expression and transients with soft musical knee
    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 26;
    compressor.ratio.value = 1.4; // Transparent, musical glue
    compressor.attack.value = 0.040; // 40ms attack preserves authentic felt hammer punch
    compressor.release.value = 0.280; // 280ms smooth musical decay

    // 2. Subsonic Rumble Highpass Filter (22Hz, 12dB/oct)
    // Eliminates DC offset and infrasonic rumble to maximize DAC headroom
    const eqSub = this.ctx.createBiquadFilter();
    eqSub.type = 'highpass';
    eqSub.frequency.value = 22;
    eqSub.Q.value = 0.707;

    // 3. Acoustic Soundboard Warmth & Low Fundamental (150Hz Low Shelf)
    // Enriches piano wooden soundboard resonance and acoustic body depth
    const eqWarmth = this.ctx.createBiquadFilter();
    eqWarmth.type = 'lowshelf';
    eqWarmth.frequency.value = 150;
    eqWarmth.gain.value = 1.2;

    // 4. Acoustic Clarity & De-Boxer Notch (380Hz Peaking)
    // Removes cardboard boxiness and digital midrange congestion in dense chords
    const eqDeBox = this.ctx.createBiquadFilter();
    eqDeBox.type = 'peaking';
    eqDeBox.frequency.value = 380;
    eqDeBox.Q.value = 0.9;
    eqDeBox.gain.value = -1.2;

    // 5. Felt Hammer & Tactile Presence Bell (3,200Hz Peaking)
    // Enhances acoustic tactile touch, felt hammer texture and string definition without harshness
    this.eqPresence = this.ctx.createBiquadFilter();
    this.eqPresence.type = 'peaking';
    this.eqPresence.frequency.value = 3200;
    this.eqPresence.Q.value = 0.85;
    const initPresNorm = (this._presence - 64) / 64;
    this.eqPresence.gain.value = 1.1 + initPresNorm * 4.5;

    // 6. Silky Air & Celestial Sheen (11,500Hz High Shelf)
    // Replaces harsh 6kHz digital bite with ultra-smooth acoustic "air"
    this.eqAir = this.ctx.createBiquadFilter();
    this.eqAir.type = 'highshelf';
    this.eqAir.frequency.value = 11500;
    this.eqAir.gain.value = 1.4 + initPresNorm * 5.0;
    
    // Master Brickwall Anti-Clip Peak Limiter
    // Hard true-peak limiting (-0.8 dBFS ceiling) to prevent digital overs and clipping
    this.limiterNode = this.ctx.createDynamicsCompressor();
    this.applyLimiterSettings();

    // Analyser for VU Meter
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.8;
    this.analyserData = new Float32Array(this.analyser.frequencyBinCount);
    
    // Output Stage (Mono/Stereo control)
    this.outputGain = this.ctx.createGain();
    
    // Connect the chain:
    // masterGain -> [glue compressor | live bypass] -> eqSub -> eqWarmth -> eqDeBox -> eqPresence
    //   -> eqAir -> [limiter | live bypass] -> soft clipper -> analyser -> outputGain -> destination
    // The compressor/bypass pairs are cross-faded by applyLiveRouting() so switching never clicks.
    this.glueIn = this.ctx.createGain();
    this.glueBypass = this.ctx.createGain();
    this.limiterIn = this.ctx.createGain();
    this.limiterBypass = this.ctx.createGain();
    this.masterGain.connect(this.glueIn);
    this.glueIn.connect(compressor);
    compressor.connect(eqSub);
    this.masterGain.connect(this.glueBypass);
    this.glueBypass.connect(eqSub);
    eqSub.connect(eqWarmth);
    eqWarmth.connect(eqDeBox);
    eqDeBox.connect(this.eqPresence);
    this.eqPresence.connect(this.eqAir);
    // Final safety soft-clipper: bit-transparent below -2 dBFS, rounds off any overs the
    // compressor-based limiter lets through instead of harsh digital clipping.
    const clipDrive = this.ctx.createGain();
    clipDrive.gain.value = 0.5; // curve spans ±2.0 (+6 dB of over-range)
    const safetyClipper = this.ctx.createWaveShaper();
    safetyClipper.curve = this.createSafetyClipCurve() as any;
    safetyClipper.oversample = '2x';

    this.eqAir.connect(this.limiterIn);
    this.limiterIn.connect(this.limiterNode);
    this.limiterNode.connect(clipDrive);
    this.eqAir.connect(this.limiterBypass);
    this.limiterBypass.connect(clipDrive);
    this.applyLiveRouting(0);
    clipDrive.connect(safetyClipper);
    safetyClipper.connect(this.analyser);
    this.analyser.connect(this.outputGain);
    this.outputGain.connect(this.ctx.destination);

    // Keep-awake signal: Chromium pauses the audio device after ~30 s of exact
    // digital silence and has to restart it on the next note, which makes the first
    // note after a pause (between songs) late. A constant -120 dBFS offset (far below
    // hearing and below 16-bit resolution) keeps the device running. Only in the
    // desktop app / Live mode, so phones still get the battery saving.
    const keepAwake = this.ctx.createConstantSource();
    keepAwake.offset.value = 1e-6;
    this._keepAwake = this.ctx.createGain();
    this._keepAwake.gain.value = IS_ELECTRON || this._liveMode ? 1 : 0;
    keepAwake.connect(this._keepAwake);
    this._keepAwake.connect(this.ctx.destination);
    keepAwake.start();

    this.setAudioOutputMode(this._audioOutputMode);

    // Global reverb (Jon Dattorro figure-of-eight algorithmic plate / acoustic hall)
    this.reverb = Reverb(this.ctx);
    await this.reverb.ready();
    this.reverb.connect(this.masterGain);



    // Set lush acoustic hall defaults based on current decay
    const initialReverbDecay = 0.08 + (this._decay / 127) * 0.86;
    this.reverb.getParam('decay')?.setValueAtTime(initialReverbDecay, this.ctx.currentTime);
    this.reverb.getParam('preDelay')?.setValueAtTime(0.024, this.ctx.currentTime); // 24ms pre-delay preserves hammer transient intimacy
    this.reverb.getParam('bandwidth')?.setValueAtTime(0.88, this.ctx.currentTime); // High-frequency natural air absorption
    this.reverb.getParam('damping')?.setValueAtTime(0.38, this.ctx.currentTime); // Warm acoustic wood diffusion (absorbs metallic zing)
    this.reverb.getParam('excursionRate')?.setValueAtTime(0.65, this.ctx.currentTime); // 0.65Hz subtle spatial modulation
    this.reverb.getParam('excursionDepth')?.setValueAtTime(0.32, this.ctx.currentTime); // Eliminates flutter / metallic comb filtering
    this.reverb.getParam('inputDiffusion1')?.setValueAtTime(0.75, this.ctx.currentTime);
    this.reverb.getParam('inputDiffusion2')?.setValueAtTime(0.62, this.ctx.currentTime);
    this.reverb.getParam('decayDiffusion1')?.setValueAtTime(0.70, this.ctx.currentTime);
    this.reverb.getParam('decayDiffusion2')?.setValueAtTime(0.50, this.ctx.currentTime);
    // Pure send/return: the layers already reach the master dry, so the reverb must output
    // ONLY the wet signal. (dry > 0 here re-added a second dry copy of every send.)
    this.reverb.getParam('wet')?.setValueAtTime(this.getBaseReverbWet(), this.ctx.currentTime);
    this.reverb.getParam('dry')?.setValueAtTime(0, this.ctx.currentTime);
    
    // Initialize the recorder with our context and master gain
    recorder.init(this.ctx, this.masterGain);

    // Initialize the continuous ambient pad drone engine
    droneEngine.init(this.ctx, this.masterGain);
    // The drum machine lives in its own lazily loaded chunk and attaches itself to
    // masterOutputNode / registerPanicHandler when it is first opened.

    this._isInitialized = true;
    this.notifyDesktopAudioStarted();
  }

  async resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume();
      this.notifyDesktopAudioStarted();
    }
  }

  /** Lets the desktop app raise the priority of the audio processes once they exist. */
  private notifyDesktopAudioStarted() {
    try { electronAPI?.audioStarted(); } catch {}
  }

  // ─── Master Anti-Clip Limiter ───────────────────────────

  /** Cross-fades between the compressed path and the zero-delay live path. */
  private applyLiveRouting(fadeSec: number) {
    if (!this.ctx || !this.glueIn || !this.glueBypass || !this.limiterIn || !this.limiterBypass) return;
    const now = this.ctx.currentTime;
    const live = this._liveMode;
    this._keepAwake?.gain.setValueAtTime(IS_ELECTRON || live ? 1 : 0, now);
    const set = (node: GainNode, target: number) => {
      node.gain.cancelScheduledValues(now);
      if (fadeSec <= 0) {
        node.gain.setValueAtTime(target, now);
      } else {
        node.gain.setValueAtTime(node.gain.value, now);
        node.gain.linearRampToValueAtTime(target, now + fadeSec);
      }
    };
    set(this.glueIn, live ? 0 : 1);
    set(this.glueBypass, live ? 1 : 0);
    set(this.limiterIn, live ? 0 : 1);
    set(this.limiterBypass, live ? 1 : 0);
  }

  private applyLimiterSettings() {
    if (!this.limiterNode || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (this._limiterEnabled) {
      // Mastering Soft-Knee Anti-Clip Limiter (-1.5 dBFS ceiling, 6dB musical knee, 16:1 ratio, 3ms fast attack, 80ms release)
      this.limiterNode.threshold.setTargetAtTime(-1.5, now, 0.01);
      this.limiterNode.knee.setTargetAtTime(6.0, now, 0.01);
      this.limiterNode.ratio.setTargetAtTime(16, now, 0.01);
      this.limiterNode.attack.setTargetAtTime(0.003, now, 0.01);
      this.limiterNode.release.setTargetAtTime(0.08, now, 0.01);
    } else {
      // 1:1 ratio = 0dB gain change / linear bit-exact bypass without node disconnection clicks
      this.limiterNode.threshold.setTargetAtTime(0, now, 0.01);
      this.limiterNode.ratio.setTargetAtTime(1, now, 0.01);
      this.limiterNode.knee.setTargetAtTime(0, now, 0.01);
      this.limiterNode.attack.setTargetAtTime(0.01, now, 0.01);
      this.limiterNode.release.setTargetAtTime(0.1, now, 0.01);
    }
  }

  setMasterVolume(v: number) {
    this._masterVolume = v;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(v / 127, this.ctx.currentTime, 0.01);
    }
  }

  setAudioOutputMode(mode: 'stereo' | 'mono') {
    this._audioOutputMode = mode;
    if (this.outputGain) {
      if (mode === 'mono') {
        this.outputGain.channelCount = 1;
        this.outputGain.channelCountMode = 'explicit';
      } else {
        this.outputGain.channelCount = 2;
        this.outputGain.channelCountMode = 'max';
      }
    }
  }

  setDecay(v: number) {
    this._decay = Math.max(0, Math.min(127, v));
    this.updateSympatheticAcousticBloom();
  }

  // ─── Dexibell T2L Harmonic Bloom & Soundboard Excitation ──
  
  private updateSympatheticAcousticBloom() {
    if (!this.ctx || !this.soundboardResonance) return;
    if (this._bloomScheduled) return;
    this._bloomScheduled = true;
    setTimeout(() => {
      this._bloomScheduled = false;
      this.applySympatheticAcousticBloom();
    }, 45);
  }

  private applySympatheticAcousticBloom() {
    if (!this.ctx || !this.soundboardResonance) return;

    const now = this.ctx.currentTime;
    const activeNoteCount = this._playingNotes.size; // number of physically triggered keys
    const isPedalActive = this._sustain;
    const pedalDepth = this._pedalDepth;
    const pedalNorm = this._pedalValue / 127;
    const isHalfPedal = this._halfPedal;

    // Dexibell T2L Dynamic Acoustic String & Soundboard Excitation:
    // When dampers are lifted, playing chords excites neighboring strings and the wooden soundboard.
    // 0 notes: idle lifted soundboard (0.4 dB)
    // 1-3 notes: gentle excitation (1.2 dB - 1.8 dB)
    // 4-8 notes (two-hand chords): cumulative body bloom (2.2 dB - 3.2 dB)
    // 9+ notes (dense chords/runs): peak acoustic resonance (+3.6 dB)
    // Kept subtle (max ~+2 dB): a larger whole-bus boost at 210 Hz made the pedal sound
    // like a volume jump and muddied dense chords.
    let dynamicExcitation = 0;
    if (isPedalActive) {
      const noteDensityFactor = Math.min(0.9, Math.sqrt(Math.max(1, activeNoteCount)) * 0.30);
      const baseGain = isHalfPedal ? 0.6 : 1.1;
      dynamicExcitation = (baseGain + noteDensityFactor) * pedalDepth;
    }

    // Smooth relaxation (0.75s) so releasing the pedal allows body warmth to decay naturally
    this.soundboardResonance.gain.setTargetAtTime(dynamicExcitation, now, isPedalActive ? 0.05 : 0.75);

    // Reverb decay bloom: expands with sustain pedal, and dissolves musically on release
    // so existing reverberation tanks ring out naturally without being cut off
    if (this.reverb) {
      const baseDecay = 0.16 + (this._decay / 127) * 0.70;
      if (isPedalActive) {
        const chordResonanceBloom = Math.min(0.08, activeNoteCount * 0.006);
        const sustainedDecay = Math.min(0.86, baseDecay + ((isHalfPedal ? 0.06 : 0.12) + chordResonanceBloom) * pedalNorm);
        this.reverb.getParam('decay')?.setTargetAtTime(sustainedDecay, now, 0.08);
        // Bloom is relative to the REVERB knob, so the knob keeps working while playing
        const baseWet = this.getBaseReverbWet();
        this.reverb.getParam('wet')?.setTargetAtTime(Math.min(1, baseWet * (1 + 0.22 * pedalNorm)), now, 0.10);
      } else {
        // Musical 0.8s time constant keeps reverberation tails singing freely on release
        this.reverb.getParam('decay')?.setTargetAtTime(baseDecay, now, 0.8);
        this.reverb.getParam('wet')?.setTargetAtTime(this.getBaseReverbWet(), now, 0.6);
      }
    }
  }

  // ─── Dexibell T2L Physical Damper Noise Modeling ──────────

  private _noiseCache = new Map<string, AudioBuffer>();
  /** Noise bursts are rebuilt only once: pedal presses used to fill a new buffer each time. */
  private cachedNoise(key: string, build: () => AudioBuffer): AudioBuffer {
    let buffer = this._noiseCache.get(key);
    if (!buffer) {
      buffer = build();
      this._noiseCache.set(key, buffer);
    }
    return buffer;
  }
  
  private playDamperLiftNoise(pedalNorm: number = 1.0) {
    if (!this.ctx || !this._damperNoiseEnabled || this.ctx.state !== 'running') return;
    try {
      const now = this.ctx.currentTime;
      const duration = 0.13;
      const sampleRate = this.ctx.sampleRate;
      // Pink noise (Paul Kellet's filter) for organic soundboard body, generated once
      const buffer = this.cachedNoise('damper-lift', () => {
        const length = Math.round(sampleRate * duration);
        const b = this.ctx!.createBuffer(1, length, sampleRate);
        const data = b.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          data[i] = (b0 + b1 + b2) * 0.35;
        }
        return b;
      });

      const src = this.ctx.createBufferSource();
      src.buffer = buffer;

      // Bandpass 1: Soundboard wood body resonance (~125 Hz)
      const woodFilter = this.ctx.createBiquadFilter();
      woodFilter.type = 'bandpass';
      woodFilter.frequency.value = 125;
      woodFilter.Q.value = 1.5;

      // Bandpass 2: Felt whisper / strings friction (~3200 Hz)
      const feltFilter = this.ctx.createBiquadFilter();
      feltFilter.type = 'bandpass';
      feltFilter.frequency.value = 3200;
      feltFilter.Q.value = 1.2;

      const gain = this.ctx.createGain();
      const peakGain = 0.016 * pedalNorm * this._damperNoiseVolume;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + 0.022);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      // Route wood and felt in parallel into gain -> synthBus
      src.connect(woodFilter);
      src.connect(feltFilter);
      woodFilter.connect(gain);
      feltFilter.connect(gain);
      gain.connect(this.synthBus || this.masterGain!);

      src.start(now);
      src.stop(now + duration);
    } catch {}
  }

  private playDamperDropNoise() {
    if (!this.ctx || !this._damperNoiseEnabled || this.ctx.state !== 'running') return;
    try {
      const now = this.ctx.currentTime;
      const duration = 0.08;
      const sampleRate = this.ctx.sampleRate;
      // Filtered felt impact noise, generated once
      const buffer = this.cachedNoise('damper-drop', () => {
        const length = Math.round(sampleRate * duration);
        const b = this.ctx!.createBuffer(1, length, sampleRate);
        const data = b.getChannelData(0);
        for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * 0.4;
        return b;
      });

      const src = this.ctx.createBufferSource();
      src.buffer = buffer;

      // Bandpass: Felt damper landing on strings (~190 Hz)
      const damperFilter = this.ctx.createBiquadFilter();
      damperFilter.type = 'bandpass';
      damperFilter.frequency.value = 190;
      damperFilter.Q.value = 2.0;

      const gain = this.ctx.createGain();
      const peakGain = 0.013 * this._damperNoiseVolume;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(damperFilter);
      damperFilter.connect(gain);
      gain.connect(this.synthBus || this.masterGain!);

      src.start(now);
      src.stop(now + duration);
    } catch {}
  }

  /**
   * Dexibell T2L Acoustic Damper & Release Physics Modeling:
   * 
   * 1. Register-Dependent Acoustic Damping (Grand Piano):
   *    - Bass (A0-B2, notes 21-47): Heavy copper-wound strings vibrate with massive body.
   *      Natural decay: 0.95s to 1.80s.
   *    - Tenor/Mid (C3-B4, notes 48-71): Trichord steel strings damp smoothly with felt cushion.
   *      Natural decay: 0.75s to 1.45s.
   *    - Treble (C5-E6, notes 72-88): Short steel strings with bridge & soundboard bloom.
   *      Natural decay: 0.60s to 1.15s.
   *    - Top Treble (F#6-C8, notes 89-108): NO DAMPERS! Acoustic grand pianos have NO dampers
   *      on the top 1.5 octaves. Notes ring freely with their natural decay: 2.8s to 4.8s!
   * 
   * 2. Polyphonic Sympathetic Coupling:
   *    - When chords or multiple keys are played together, acoustic string coupling
   *      naturally enriches the damper release (+15% to +35%), so chords fade
   *      cohesively and beautifully together rather than stopping dead.
   * 
   * 3. Modulation by DECAY knob & Sustain Pedal:
   *    - Knob at ~64: Pure authentic concert grand physics.
   *    - When sustain pedal is engaged, notes bloom with lush singing decay (1.8s - 3.8s).
   */
  getAcousticVoiceReleaseTime(note: number, layerType: LayerType, forcePedaled = false, ignorePedal = false): number {
    const norm = this._decay / 127;
    // Scale smoothly with DECAY knob: 0.70x at min, 1.0x at mid (~64), 2.2x at max
    const knobScale = 0.70 + Math.pow(norm, 1.2) * 1.50;

    // Polyphonic density factor: chords resonate together with sympathetic warmth
    const activeKeys = Math.max(1, this._playingNotes.size);
    const polyCoupling = 1.0 + Math.min(0.40, (activeKeys - 1) * 0.09);

    // When pedal is engaged (or note is sustained), provide an expansive, singing, prolonged acoustic fade out
    const isPedaled = !ignorePedal && (forcePedaled || this._sustain || this._pedalDepth > 0);
    const sustainBonus = isPedaled ? (3.6 + this._pedalDepth * 2.0) : 1.0;

    // ── 1. Acoustic Concert Grand Pianos ────────────────────────
    if (
      layerType === 'splendid-grand-piano' ||
      layerType === 'korg-m1-piano' ||
      layerType === 'yamaha-grand' ||
      layerType === 'honky-tonk-piano'
    ) {
      // Top 1.5 octaves (above F6 / note 88): Real grand pianos DO NOT HAVE DAMPERS!
      if (note >= 89) {
        const naturalDecay = (3.5 + (108 - Math.min(108, note)) * 0.08 + norm * 2.5) * (isPedaled ? 1.4 : 1.0);
        return this._ecoMode ? Math.min(5.5, naturalDecay) : naturalDecay;
      }

      // Treble with felt dampers (C5 to E6, notes 72-88)
      if (note >= 72) {
        const base = 0.65 + (88 - note) * 0.015; // 0.65s - 0.89s
        const release = base * knobScale * polyCoupling * sustainBonus;
        return this._ecoMode ? Math.min(5.0, release) : release;
      }

      // Tenor / Mid range (C3 to B4, notes 48-71)
      if (note >= 48) {
        const base = 0.80 + (71 - note) * 0.018; // 0.80s - 1.21s
        const release = base * knobScale * polyCoupling * sustainBonus;
        return this._ecoMode ? Math.min(7.0, release) : release;
      }

      // Bass range (A0 to B2, notes 21-47): Heavy copper wound strings
      const base = 1.05 + (47 - Math.max(21, note)) * 0.024; // 1.05s - 1.67s
      const release = base * knobScale * polyCoupling * sustainBonus;
      return this._ecoMode ? Math.min(9.0, release) : release;
    }

    // ── 2. Electric Pianos (CP80, Wurly, DX7, Rhodes, MKS-20, Juno) ─
    if (
      layerType === 'electric-piano-cp80' ||
      layerType === 'electric-piano-wurlitzer' ||
      layerType === 'dx7-fm' ||
      layerType === 'roland-rd1000-ep' ||
      layerType === 'casio-cz-ep' ||
      layerType === 'rhodes-mk1'
    ) {
      if (note >= 90) {
        const topRelease = (1.20 + norm * 1.5) * (isPedaled ? 2.2 : 1.0);
        return this._ecoMode ? Math.min(5.0, topRelease) : topRelease;
      }
      const baseEP = note < 48 ? 1.15 : (note < 72 ? 0.95 : 0.75);
      const epScale = (1.0 + norm * 1.2) * polyCoupling * (isPedaled ? (3.2 + this._pedalDepth * 1.6) : 1.2);
      const release = baseEP * epScale;
      return this._ecoMode ? Math.min(7.5, release) : release;
    }

    // ── 3. Ambient & Worship Pads ──────────────────────────────
    if (
      layerType === 'pad-warm' ||
      layerType === 'pad-lush' ||
      layerType === 'pad-halo' ||
      layerType === 'pad-polysynth' ||
      layerType === 'pad-choir' ||
      layerType === 'pad-sweep' ||
      layerType === 'korg-triton-pad' ||
      layerType === 'korg-wavestation'
    ) {
      const basePad = 1.4 + Math.pow(norm, 1.2) * 1.6; // 1.4s to 3.0s base singing release
      const padRelease = isPedaled ? basePad * (1.5 + this._pedalDepth * 0.4) : basePad;
      return this._ecoMode ? Math.min(3.5, padRelease) : Math.min(4.8, padRelease);
    }

    // ── 4. Orchestral Strings & Mellotron ──────────────────────
    if (
      layerType === 'strings-ensemble' ||
      layerType === 'mellotron-strings' ||
      layerType === 'mellotron-flute'
    ) {
      const baseStr = 0.9 + norm * 1.2; // 0.9s to 2.1s base release
      const strRelease = isPedaled ? baseStr * 1.8 : baseStr;
      return this._ecoMode ? Math.min(3.0, strRelease) : Math.min(4.2, strRelease);
    }

    // ── 5. Mallets & Guitars ───────────────────────────────────
    if (layerType === 'vibraphone') {
      const vibeRelease = (0.95 + norm * 1.5) * (isPedaled ? 2.8 : 1.0);
      return this._ecoMode ? Math.min(6.0, vibeRelease) : vibeRelease;
    }
    if (
      layerType === 'marimba' ||
      layerType === 'nylon-guitar' ||
      layerType === 'acoustic-guitar-steel' ||
      layerType === 'orchestral-harp'
    ) {
      return (0.55 + norm * 0.85) * (isPedaled ? (2.4 + this._pedalDepth * 1.0) : 1.0);
    }

    // ── 6. Plucks & Pizzicato ──────────────────────────────────
    if (layerType === 'pizzicato-strings' || layerType === 'nexus-pluck') {
      return (0.45 + norm * 0.60) * (isPedaled ? 1.8 : 1.0);
    }

    // ── 7. Organ & Clavinet ────────────────────────────────────
    if (layerType === 'organ' || layerType === 'clavinet') {
      return 0.08 + norm * 0.08; // Clean key cut
    }

    // Harpsichord: the damper falls on the string at key-up, but the pedal (not on a
    // real harpsichord) is still honored so held chords ring.
    if (layerType === 'harpsichord') {
      return (0.18 + norm * 0.12) * (isPedaled ? 6.0 : 1.0);
    }

    // Pipe organ: wind cuts off quickly, pipes speak a little after (room does the rest)
    if (layerType === 'pipe-organ') {
      return 0.22 + norm * 0.1;
    }

    // Tenor sax: a short natural breath fall-off
    if (layerType === 'tenor-sax') {
      return 0.18 + norm * 0.2;
    }

    // ── 8. Electric Bass ───────────────────────────────────────
    if (layerType === 'bass' || layerType === 'upright-bass') {
      return 0.35 + norm * 0.40;
    }

    // ── 9. Brass & Lead Synths ─────────────────────────────────
    if (
      layerType === 'brass-section' ||
      layerType === 'synth-brass' ||
      layerType === 'nexus-supersaw'
    ) {
      return 0.45 + norm * 0.65;
    }

    // Default fallback
    return 0.65 * knobScale * sustainBonus;
  }

  // Backward compatibility alias for single-parameter release queries
  getVoiceReleaseTime(_sustainActive: boolean = false): number {
    return this.getAcousticVoiceReleaseTime(60, 'splendid-grand-piano');
  }

  setReverbDecay(value: number) {
    // Keep backward-compatibility for normalized 0-1 input
    this.setDecay(Math.round(value * 127));
  }

  setModulation(value: number) {
    this._modulation = Math.max(0, Math.min(1, value));
    if (!this.ctx) return;
    
    const now = this.ctx.currentTime;
    // Smoothly update vibrato depth (up to 2.2ms peak delay modulation for audible, musical vibrato)
    const vibratoDepth = this._modulation * 0.0022;

    if (this._modulation > 0) {
      // Safe base delay ensures delayTime (base + LFO) is always >= 2.8ms, preventing negative values
      const baseDelay = 0.005;
      this.modDelay?.delayTime.setTargetAtTime(baseDelay, now, 0.02);
      this.modLfoGain?.gain.setTargetAtTime(vibratoDepth, now, 0.03);
    } else {
      // Return to baseline 5ms delay with 0 vibrato depth
      this.modLfoGain?.gain.setTargetAtTime(0, now, 0.02);
      this.modDelay?.delayTime.setTargetAtTime(0.005, now, 0.02);
    }

    // Filter shimmer (subtle high-end presence response)
    const filterFreq = 20000 - (1 - this._modulation) * 4000;
    this.modFilter?.frequency.setTargetAtTime(filterFreq, now, 0.05);

    for (const layer of this._layers) {
      if (layer.instrument && typeof (layer.instrument as any).setCC === 'function') {
        (layer.instrument as any).setCC(1, Math.round(value * 127));
      }
    }
  }

  setPitchBend(value: number) {
    this._pitchBend = Math.max(-1, Math.min(1, value));
    const cents = this._pitchBend * 200; // +/- 2 semitones = +/- 200 cents

    if (this.ctx) {
      const now = this.ctx.currentTime;
      for (const src of this.activeBufferSources) {
        try {
          if (src.detune) {
            src.detune.setTargetAtTime(cents, now, 0.006);
          } else if (src.playbackRate) {
            src.playbackRate.setTargetAtTime(Math.pow(2, cents / 1200), now, 0.006);
          }
        } catch {}
      }
    }

    for (const layer of this._layers) {
      if (layer.instrument && typeof (layer.instrument as any).setDetune === 'function') {
        (layer.instrument as any).setDetune(cents);
      }
    }
  }

  /** Base wet level of the reverb return derived from the REVERB knob (≈0.48 at the default 65). */
  private getBaseReverbWet(): number {
    return this._reverbMix * 0.94;
  }

  setReverbMix(value: number) {
    this._reverbMix = Math.max(0, Math.min(1, value));
    if (!this.reverb || !this.ctx) return;
    const pedalBoost = this._sustain ? 1 + 0.22 * (this._pedalValue / 127) : 1;
    this.reverb.getParam('wet')?.setTargetAtTime(Math.min(1, this.getBaseReverbWet() * pedalBoost), this.ctx.currentTime, 0.05);
    this.reverb.getParam('dry')?.setTargetAtTime(0, this.ctx.currentTime, 0.05);
  }

  /** Transparent below ±0.8 (-2 dBFS), smooth tanh knee up to a 0.98 ceiling. Odd length → 0 maps to 0. */
  private createSafetyClipCurve(samples = 4097): Float32Array {
    const curve = new Float32Array(samples);
    const knee = 0.8;
    const room = 0.18;
    for (let i = 0; i < samples; i++) {
      const v = ((i * 2) / (samples - 1) - 1) * 2; // matches the 0.5 pre-gain (domain ±2)
      const a = Math.abs(v);
      const y = a <= knee ? a : knee + room * Math.tanh((a - knee) / room);
      curve[i] = Math.sign(v) * y;
    }
    return curve;
  }

  /**
   * Master meter position (0–1) from the true sample peak, laid out like the printed meter
   * scale: -48 dB → 0, -24 → 0.25, -12 → 0.5, 0 dBFS → 0.75, +6 → 1. Reaching the 0 mark
   * really means the output is at full scale.
   */
  getMasterLevel(): number {
    if (!this.analyser || !this.analyserData) return 0;
    this.analyser.getFloatTimeDomainData(this.analyserData as any);
    let peak = 0;
    for (let i = 0; i < this.analyserData.length; i++) {
      const v = Math.abs(this.analyserData[i]);
      if (v > peak && Number.isFinite(v)) peak = v;
    }
    return meterPosition(peak > 0 ? 20 * Math.log10(peak) : -Infinity);
  }

  // ─── BBE Sound Maximizer DSP (BB2 / 882i Sonic Maximizer) ────
  // 3-band phase correction & group delay alignment + Lo Contour punch + Process definition
  private createBbeHarmonicCurve(samples = 513): Float32Array {
    const curve = new Float32Array(samples);
    for (let i = 0; i < samples; ++i) {
      const x = (i * 2) / (samples - 1) - 1;
      // Ultra-transparent analog transformer saturation: strictly odd symmetry (zero DC offset)
      curve[i] = Math.tanh(x * 1.08) * 0.96;
    }
    return curve;
  }

  private initMaximizerDSP() {
    if (!this.ctx || !this.modDelay || !this.masterGain) return;

    this.maximizerIn = this.ctx.createGain();
    this.maximizerOut = this.ctx.createGain();

    // Insert between modDelay and masterGain
    this.modDelay.disconnect();
    this.modDelay.connect(this.maximizerIn);
    this.maximizerOut.connect(this.masterGain);

    // 1. Bit-exact linear dry path (active when maximizer knob = 0)
    this.maximizerDry = this.ctx.createGain();
    this.maximizerDry.gain.value = 1.0;
    this.maximizerIn.connect(this.maximizerDry);
    this.maximizerDry.connect(this.maximizerOut);

    // 2. BBE Wet Path: 3-band phase-aligned crossover network
    // Gated by maximizerWetIn so when _maximizer === 0 (default), all crossover
    // filters, delays, and waveshaper receive silence and consume zero audio thread DSP.
    this.maximizerWetIn = this.ctx.createGain();
    this.maximizerWetIn.gain.value = 0.0;
    this.maximizerIn.connect(this.maximizerWetIn);

    this.maximizerWet = this.ctx.createGain();
    this.maximizerWet.gain.value = 0.0;

    // ─── Band 1: Low-Frequency Group (~20 Hz - 200 Hz) ─────────────────────
    // In physical speakers, low frequencies suffer phase lag behind highs.
    // BBE delays the low band by ~2.2ms so high transients strike first.
    const lowCrossover = this.ctx.createBiquadFilter();
    lowCrossover.type = 'lowpass';
    lowCrossover.frequency.value = 200;
    lowCrossover.Q.value = 0.707; // Butterworth

    this.bbeLowDelay = this.ctx.createDelay(0.01);
    this.bbeLowDelay.delayTime.value = 0.0022; // 2.2ms BBE Low Band Phase Lag

    // BBE Lo Contour: dynamic, tight, punchy low-end at 55 Hz (0 to +4.5 dB)
    this.bbeLoContourFilter = this.ctx.createBiquadFilter();
    this.bbeLoContourFilter.type = 'lowshelf';
    this.bbeLoContourFilter.frequency.value = 55;
    this.bbeLoContourFilter.gain.value = 0;

    this.maximizerWetIn.connect(lowCrossover);
    lowCrossover.connect(this.bbeLowDelay);
    this.bbeLowDelay.connect(this.bbeLoContourFilter);
    this.bbeLoContourFilter.connect(this.maximizerWet);

    // ─── Band 2: Mid-Frequency Group (~200 Hz - 2,800 Hz) ───────────────────
    // Mid frequencies receive intermediate delay (~0.5ms) for coherent phase transition.
    const midLowCut = this.ctx.createBiquadFilter();
    midLowCut.type = 'highpass';
    midLowCut.frequency.value = 200;
    midLowCut.Q.value = 0.707;

    const midHighCut = this.ctx.createBiquadFilter();
    midHighCut.type = 'lowpass';
    midHighCut.frequency.value = 2800;
    midHighCut.Q.value = 0.707;

    this.bbeMidDelay = this.ctx.createDelay(0.01);
    this.bbeMidDelay.delayTime.value = 0.0005; // 0.5ms BBE Mid Band Phase Lag

    // De-box notch filter: keeps dense acoustic chords crystal clear (0 to -1.2 dB at 360 Hz)
    this.bbeMidDeBoxFilter = this.ctx.createBiquadFilter();
    this.bbeMidDeBoxFilter.type = 'peaking';
    this.bbeMidDeBoxFilter.frequency.value = 360;
    this.bbeMidDeBoxFilter.Q.value = 1.0;
    this.bbeMidDeBoxFilter.gain.value = 0;

    this.maximizerWetIn.connect(midLowCut);
    midLowCut.connect(midHighCut);
    midHighCut.connect(this.bbeMidDelay);
    this.bbeMidDelay.connect(this.bbeMidDeBoxFilter);
    this.bbeMidDeBoxFilter.connect(this.maximizerWet);

    // ─── Band 3: High-Frequency Group (> 2,800 Hz) ──────────────────────────
    // Zero delay (un-delayed): harmonics and attacks lead the wavefront.
    const highCrossover = this.ctx.createBiquadFilter();
    highCrossover.type = 'highpass';
    highCrossover.frequency.value = 2800;
    highCrossover.Q.value = 0.707;

    // BBE Process: Definition bell around 5,800 Hz (felt attack, chime, vocal clarity)
    this.bbeProcessFilter = this.ctx.createBiquadFilter();
    this.bbeProcessFilter.type = 'peaking';
    this.bbeProcessFilter.frequency.value = 5800;
    this.bbeProcessFilter.Q.value = 0.9;
    this.bbeProcessFilter.gain.value = 0;

    // BBE Process Air Sheen: High shelf at 11,500 Hz (silky presence, opens up the sound)
    this.bbeAirFilter = this.ctx.createBiquadFilter();
    this.bbeAirFilter.type = 'highshelf';
    this.bbeAirFilter.frequency.value = 11500;
    this.bbeAirFilter.gain.value = 0;

    // Subtle Harmonic Exciter Shaper (adds analog transformer sheen to high-frequency transients)
    const exciterShaper = this.ctx.createWaveShaper();
    exciterShaper.curve = this.createBbeHarmonicCurve(513) as any;
    exciterShaper.oversample = '2x';

    this.maximizerWetIn.connect(highCrossover);
    highCrossover.connect(this.bbeProcessFilter);
    this.bbeProcessFilter.connect(this.bbeAirFilter);
    this.bbeAirFilter.connect(exciterShaper);
    exciterShaper.connect(this.maximizerWet);

    this.maximizerWet.connect(this.maximizerOut);

    // Sync initial state
    this.setMaximizer(this._maximizer);
  }

  // ─── Custom Web Audio Effects for HQ Sounds ────────────────

  private createChorusEffect(): AudioNode | null {
    if (!this.ctx) return null;
    
    // Create an input and output node to encapsulate the effect
    const input = this.ctx.createGain();
    const output = this.ctx.createGain();
    
    // Split to dry and wet paths
    const dryNode = this.ctx.createGain();
    const wetNode = this.ctx.createGain();
    dryNode.gain.value = 0.7;
    wetNode.gain.value = 0.6;
    
    input.connect(dryNode);
    dryNode.connect(output);
    
    // Create Chorus logic: Delay modulated by an LFO
    const delay = this.ctx.createDelay();
    delay.delayTime.value = 0.03; // 30ms base delay
    
    const depth = this.ctx.createGain();
    depth.gain.value = 0.005; // 5ms modulation depth
    this._sharedLfo2?.connect(depth);
    depth.connect(delay.delayTime);
    
    // Add a bit of feedback for a richer chorus
    const feedback = this.ctx.createGain();
    feedback.gain.value = 0.2;
    delay.connect(feedback);
    feedback.connect(delay);
    
    input.connect(delay);
    delay.connect(wetNode);
    wetNode.connect(output);
    
    return { input, output } as unknown as AudioNode;
  }

  private createRolandChorusEffect(): AudioNode | null {
    if (!this.ctx) return null;
    
    // Dimension / Juno Chorus: Dual modulated delay with wide spatial depth
    const input = this.ctx.createGain();
    const output = this.ctx.createGain();
    
    const dryNode = this.ctx.createGain();
    const wetNode = this.ctx.createGain();
    dryNode.gain.value = 0.65;
    wetNode.gain.value = 0.75;
    
    input.connect(dryNode);
    dryNode.connect(output);
    
    const delay1 = this.ctx.createDelay();
    delay1.delayTime.value = 0.025;
    // Shared LFOs: lfo1≈0.8Hz, lfo2≈1.6Hz — no extra oscillators per patch
    const depth1 = this.ctx.createGain();
    depth1.gain.value = 0.006;
    this._sharedLfo1?.connect(depth1);
    depth1.connect(delay1.delayTime);
    
    const delay2 = this.ctx.createDelay();
    delay2.delayTime.value = 0.035;
    const depth2 = this.ctx.createGain();
    depth2.gain.value = 0.004;
    this._sharedLfo2?.connect(depth2);
    depth2.connect(delay2.delayTime);
    
    input.connect(delay1);
    input.connect(delay2);
    delay1.connect(wetNode);
    delay2.connect(wetNode);
    wetNode.connect(output);
    
    return { input, output } as unknown as AudioNode;
  }

  private createCasioModulationEffect(): AudioNode | null {
    if (!this.ctx) return null;
    
    // Casio Phase Distortion character: Bright bell sheen + distinctive phase vibrato
    const input = this.ctx.createGain();
    const output = this.ctx.createGain();
    
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'peaking';
    filter.frequency.value = 3200;
    filter.Q.value = 1.8;
    filter.gain.value = 4.0;
    
    const delay = this.ctx.createDelay();
    delay.delayTime.value = 0.015;
    
    // Shared LFO pool (~2.3Hz close enough for Casio phase mod)
    const depth = this.ctx.createGain();
    depth.gain.value = 0.003;
    this._sharedLfo3?.connect(depth);
    depth.connect(delay.delayTime);
    
    const wet = this.ctx.createGain();
    wet.gain.value = 0.55;
    
    input.connect(filter);
    filter.connect(output);
    filter.connect(delay);
    delay.connect(wet);
    wet.connect(output);
    
    return { input, output } as unknown as AudioNode;
  }

  private createKorgM1ChorusEffect(): AudioNode | null {
    if (!this.ctx) return null;
    const input = this.ctx.createGain();
    const output = this.ctx.createGain();

    // Iconic M1 EQ presence peak at 3.5kHz
    const eq = this.ctx.createBiquadFilter();
    eq.type = 'peaking';
    eq.frequency.value = 3500;
    eq.Q.value = 1.6;
    eq.gain.value = 5.0;

    const dry = this.ctx.createGain();
    const wet = this.ctx.createGain();
    dry.gain.value = 0.7;
    wet.gain.value = 0.65;

    const delay = this.ctx.createDelay();
    delay.delayTime.value = 0.022;
    const depth = this.ctx.createGain();
    depth.gain.value = 0.005;
    this._sharedLfo1?.connect(depth);
    depth.connect(delay.delayTime);

    input.connect(eq);
    eq.connect(dry);
    eq.connect(delay);
    dry.connect(output);
    delay.connect(wet);
    wet.connect(output);

    return { input, output } as unknown as AudioNode;
  }

  private createNexusSupersawEffect(): AudioNode | null {
    if (!this.ctx) return null;
    const input = this.ctx.createGain();
    const output = this.ctx.createGain();

    // High presence sheen
    const highShelf = this.ctx.createBiquadFilter();
    highShelf.type = 'highshelf';
    highShelf.frequency.value = 4200;
    highShelf.gain.value = 3.5;

    const dry = this.ctx.createGain();
    dry.gain.value = 0.65;

    const delay1 = this.ctx.createDelay();
    delay1.delayTime.value = 0.016;
    const depth1 = this.ctx.createGain();
    depth1.gain.value = 0.006;
    this._sharedLfo1?.connect(depth1);
    depth1.connect(delay1.delayTime);

    const delay2 = this.ctx.createDelay();
    delay2.delayTime.value = 0.028;
    const depth2 = this.ctx.createGain();
    depth2.gain.value = 0.007;
    this._sharedLfo3?.connect(depth2);
    depth2.connect(delay2.delayTime);

    const wet = this.ctx.createGain();
    wet.gain.value = 0.85;

    input.connect(highShelf);
    highShelf.connect(dry);
    highShelf.connect(delay1);
    highShelf.connect(delay2);
    dry.connect(output);
    delay1.connect(wet);
    delay2.connect(wet);
    wet.connect(output);

    return { input, output } as unknown as AudioNode;
  }

  private createNexusPluckEffect(): AudioNode | null {
    if (!this.ctx) return null;
    const input = this.ctx.createGain();
    const output = this.ctx.createGain();

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 120;

    const peak = this.ctx.createBiquadFilter();
    peak.type = 'peaking';
    peak.frequency.value = 2800;
    peak.gain.value = 4.0;
    peak.Q.value = 2.0;

    const delay = this.ctx.createDelay();
    delay.delayTime.value = 0.045; // 45ms slapback ping-pong

    const dry = this.ctx.createGain();
    dry.gain.value = 0.8;
    const wet = this.ctx.createGain();
    wet.gain.value = 0.45;

    input.connect(hp);
    hp.connect(peak);
    peak.connect(dry);
    peak.connect(delay);
    dry.connect(output);
    delay.connect(wet);
    wet.connect(output);

    return { input, output } as unknown as AudioNode;
  }


  private createHaloShimmerEffect(): AudioNode | null {
    if (!this.ctx) return null;
    const input = this.ctx.createGain();
    const output = this.ctx.createGain();

    // Gentle highpass to clear muddiness
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 280;

    // High shimmer air boost (7.5 kHz)
    const sparkle = this.ctx.createBiquadFilter();
    sparkle.type = 'highshelf';
    sparkle.frequency.value = 7500;
    sparkle.gain.value = 4.5;

    const dry = this.ctx.createGain();
    dry.gain.value = 0.7;

    // Shimmer stereo delay lines with subtle feedback
    const delay1 = this.ctx.createDelay();
    delay1.delayTime.value = 0.055;
    // Shared LFOs: lfo1≈0.8Hz, lfo2≈1.6Hz for shimmer modulation
    const depth1 = this.ctx.createGain();
    depth1.gain.value = 0.005;
    this._sharedLfo1?.connect(depth1);
    depth1.connect(delay1.delayTime);

    const delay2 = this.ctx.createDelay();
    delay2.delayTime.value = 0.082;
    const depth2 = this.ctx.createGain();
    depth2.gain.value = 0.006;
    this._sharedLfo2?.connect(depth2);
    depth2.connect(delay2.delayTime);

    const feedback = this.ctx.createGain();
    feedback.gain.value = 0.22;
    delay1.connect(feedback);
    feedback.connect(delay2);

    const wet = this.ctx.createGain();
    wet.gain.value = 0.75;

    input.connect(hp);
    hp.connect(sparkle);
    sparkle.connect(dry);
    dry.connect(output);

    sparkle.connect(delay1);
    sparkle.connect(delay2);
    delay1.connect(wet);
    delay2.connect(wet);
    wet.connect(output);

    return { input, output } as unknown as AudioNode;
  }


  private createChoirEnsembleEffect(): AudioNode | null {
    if (!this.ctx) return null;
    const input = this.ctx.createGain();
    const output = this.ctx.createGain();

    // Formant filter 1 (vocal warmth "aah" ~750Hz)
    const formant1 = this.ctx.createBiquadFilter();
    formant1.type = 'peaking';
    formant1.frequency.value = 750;
    formant1.gain.value = 4.0;
    formant1.Q.value = 2.0;

    // Formant filter 2 (vocal definition ~2300Hz)
    const formant2 = this.ctx.createBiquadFilter();
    formant2.type = 'peaking';
    formant2.frequency.value = 2300;
    formant2.gain.value = 3.5;
    formant2.Q.value = 2.5;

    // Top gentle shelf to soften digital synthetic choir harshness
    const highShelf = this.ctx.createBiquadFilter();
    highShelf.type = 'highshelf';
    highShelf.frequency.value = 5500;
    highShelf.gain.value = -2.5;

    // Wide Roland-style ensemble chorus
    const dry = this.ctx.createGain();
    dry.gain.value = 0.65;

    const delay1 = this.ctx.createDelay();
    delay1.delayTime.value = 0.019;
    // Shared LFOs: lfo1≈0.8Hz, lfo2≈1.6Hz for ensemble movement
    const depth1 = this.ctx.createGain();
    depth1.gain.value = 0.004;
    this._sharedLfo1?.connect(depth1);
    depth1.connect(delay1.delayTime);

    const delay2 = this.ctx.createDelay();
    delay2.delayTime.value = 0.029;
    const depth2 = this.ctx.createGain();
    depth2.gain.value = 0.0035;
    this._sharedLfo2?.connect(depth2);
    depth2.connect(delay2.delayTime);

    const wet = this.ctx.createGain();
    wet.gain.value = 0.65;

    input.connect(formant1);
    formant1.connect(formant2);
    formant2.connect(highShelf);
    highShelf.connect(dry);
    dry.connect(output);

    highShelf.connect(delay1);
    highShelf.connect(delay2);
    delay1.connect(wet);
    delay2.connect(wet);
    wet.connect(output);

    return { input, output } as unknown as AudioNode;
  }

  private createPolySynthChorusEffect(): AudioNode | null {
    if (!this.ctx) return null;
    const input = this.ctx.createGain();
    const output = this.ctx.createGain();

    // 80s Jupiter warmth lowpass filter
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 5200;
    filter.Q.value = 1.2;

    const dry = this.ctx.createGain();
    dry.gain.value = 0.6;

    // 3-Phase lush chorus modulation
    const delay1 = this.ctx.createDelay();
    delay1.delayTime.value = 0.018;
    // Shared LFOs: lfo1≈0.8Hz, lfo2≈1.6Hz, lfo3≈2.3Hz for 3-phase Jupiter chorus
    const depth1 = this.ctx.createGain();
    depth1.gain.value = 0.005;
    this._sharedLfo1?.connect(depth1);
    depth1.connect(delay1.delayTime);

    const delay2 = this.ctx.createDelay();
    delay2.delayTime.value = 0.027;
    const depth2 = this.ctx.createGain();
    depth2.gain.value = 0.004;
    this._sharedLfo2?.connect(depth2);
    depth2.connect(delay2.delayTime);

    const delay3 = this.ctx.createDelay();
    delay3.delayTime.value = 0.036;
    const depth3 = this.ctx.createGain();
    depth3.gain.value = 0.0035;
    this._sharedLfo3?.connect(depth3);
    depth3.connect(delay3.delayTime);

    const wet = this.ctx.createGain();
    wet.gain.value = 0.75;

    input.connect(filter);
    filter.connect(dry);
    dry.connect(output);

    filter.connect(delay1);
    filter.connect(delay2);
    filter.connect(delay3);
    delay1.connect(wet);
    delay2.connect(wet);
    delay3.connect(wet);
    wet.connect(output);

    return { input, output } as unknown as AudioNode;
  }

  getActiveVoiceCount(): number {
    return this._liveVoices.size;
  }

  // ──────────────────────────────────────────────────────────
  // Instrument Factory
  // ──────────────────────────────────────────────────────────

  private canDecodeOgg(): boolean {
    if (typeof document === 'undefined') return true;
    try {
      const audio = document.createElement('audio');
      return !!(audio.canPlayType && (
        audio.canPlayType('audio/ogg; codecs="vorbis"').replace(/no/, '') ||
        audio.canPlayType('audio/ogg').replace(/no/, '')
      ));
    } catch {
      return false;
    }
  }

  private createFallbackInstrument(type: LayerType): Smplr {
    if (!this.ctx || !this.masterGain) throw new Error('Engine not initialized');
    const opts = {
      destination: this.synthBus || this.masterGain,
      storage: this.storage,
      loadLoopData: true,
      decayTime: 0.5,
      extraGain: 1.15,
    };

    switch (type) {
      case 'electric-piano-cp80': {
        const inst = Soundfont(this.ctx, { ...opts, instrument: 'electric_grand_piano' } as any);
        const chorus = this.createChorusEffect();
        if (chorus) inst.output.addInsert(chorus as any);
        return inst;
      }
      case 'electric-piano-wurlitzer':
      case 'rhodes-mk1': {
        const inst = Soundfont(this.ctx, { ...opts, instrument: 'electric_piano_1' } as any);
        const chorus = this.createChorusEffect();
        if (chorus) inst.output.addInsert(chorus as any);
        return inst;
      }
      default: {
        return Soundfont(this.ctx, { ...opts, instrument: 'acoustic_grand_piano' } as any);
      }
    }
  }

  private createInstrument(type: LayerType, onLoadProgress?: (p: LoadProgress) => void): Smplr {
    if (!this.ctx || !this.masterGain) throw new Error('Engine not initialized');

    const opts = {
      destination: this.synthBus || this.masterGain,
      storage: this.storage,
      loadLoopData: true,
      decayTime: 2.5, // Natural acoustic release fallback
      extraGain: 1.15,
      onLoadProgress,
    };
    
    let instrument: Smplr;
    const canOgg = this.canDecodeOgg();

    switch (type) {
      case 'splendid-grand-piano':
        instrument = SplendidGrandPiano(this.ctx, opts);
        break;
      case 'electric-piano-cp80':
        if (!canOgg) {
          // Safari / WebKit fallback: MusyngKite electric_grand_piano with vintage chorus
          instrument = Soundfont(this.ctx, { ...opts, instrument: 'electric_grand_piano' } as any);
          const cpChorus = this.createChorusEffect();
          if (cpChorus) instrument.output.addInsert(cpChorus as any);
        } else {
          instrument = ElectricPiano(this.ctx, { ...opts, instrument: 'CP80' });
        }
        break;
      case 'electric-piano-wurlitzer':
        if (!canOgg) {
          // Safari / WebKit fallback: MusyngKite vintage EP with tremolo/warmth
          instrument = Soundfont(this.ctx, { ...opts, instrument: 'electric_piano_1' } as any);
          const wurlyChorus = this.createChorusEffect();
          if (wurlyChorus) instrument.output.addInsert(wurlyChorus as any);
        } else {
          instrument = ElectricPiano(this.ctx, { ...opts, instrument: 'WurlitzerEP200' });
        }
        break;
      // Each EP below uses its own recording (real multisampled EPs where available),
      // so no two EPs share the same source.
      case 'dx7-fm':
        // Real Yamaha TX81Z FM piano: the same 4-op FM family as the DX7 tine sound
        instrument = ElectricPiano(this.ctx, { ...opts, instrument: 'TX81Z' });
        const fmChorus = this.createChorusEffect();
        if (fmChorus) instrument.output.addInsert(fmChorus as any);
        break;
      case 'roland-rd1000-ep':
        instrument = Soundfont(this.ctx, { ...opts, kit: 'FluidR3_GM', instrument: 'electric_piano_2' } as any);
        const rdChorus = this.createRolandChorusEffect();
        if (rdChorus) instrument.output.addInsert(rdChorus as any);
        break;
      case 'casio-cz-ep':
        // Hohner Pianet T: reedy, punchy and nasal, closer to the CZ's hollow PD bite than a tine EP
        instrument = ElectricPiano(this.ctx, { ...opts, instrument: 'PianetT' });
        const czMod = this.createCasioModulationEffect();
        if (czMod) instrument.output.addInsert(czMod as any);
        break;
      case 'korg-m1-piano':
        // The M1 piano is a bright, thin, compressed digital piano, not a concert grand
        instrument = Soundfont(this.ctx, { ...opts, kit: 'FluidR3_GM', instrument: 'bright_acoustic_piano' } as any);
        const m1Chorus = this.createKorgM1ChorusEffect();
        if (m1Chorus) instrument.output.addInsert(m1Chorus as any);
        break;
      case 'korg-triton-pad':
        instrument = new WorshipPadSynth(this.ctx, {
          destination: opts.destination,
          mode: 'triton',
          onLoadProgress: opts.onLoadProgress as any,
        }) as unknown as Smplr;
        break;
      case 'korg-wavestation':
        // Evolving sweep (vector-synth movement) instead of sharing the Halo pad samples
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'pad_8_sweep' } as any);
        const wsChorus = this.createChorusEffect();
        if (wsChorus) instrument.output.addInsert(wsChorus as any);
        break;
      case 'nexus-supersaw':
        instrument = Soundfont(this.ctx, { ...opts, kit: 'FluidR3_GM', instrument: 'lead_2_sawtooth' } as any);
        const nexusSawChorus = this.createNexusSupersawEffect();
        if (nexusSawChorus) instrument.output.addInsert(nexusSawChorus as any);
        break;
      case 'nexus-pluck':
        // Glassy synth pluck instead of the vibraphone samples
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'fx_3_crystal' } as any);
        const pluckMod = this.createNexusPluckEffect();
        if (pluckMod) instrument.output.addInsert(pluckMod as any);
        break;
      case 'strings-ensemble':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'string_ensemble_1' } as any);
        break;
      case 'pad-warm':
        instrument = new WorshipPadSynth(this.ctx, {
          destination: opts.destination,
          mode: 'warm',
          onLoadProgress: opts.onLoadProgress as any,
        }) as unknown as Smplr;
        break;
      case 'pad-lush':
        instrument = new WorshipPadSynth(this.ctx, {
          destination: opts.destination,
          mode: 'lush',
          onLoadProgress: opts.onLoadProgress as any,
        }) as unknown as Smplr;
        break;
      case 'pad-halo': {
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'pad_7_halo' } as any);
        const haloEffect = this.createHaloShimmerEffect();
        if (haloEffect) instrument.output.addInsert(haloEffect as any);
        break;
      }
      case 'pad-polysynth': {
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'pad_3_polysynth' } as any);
        const polyEffect = this.createPolySynthChorusEffect();
        if (polyEffect) instrument.output.addInsert(polyEffect as any);
        break;
      }
      case 'brass-section':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'brass_section' } as any);
        break;
      case 'pizzicato-strings':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'pizzicato_strings' } as any);
        break;
      case 'marimba':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'marimba' } as any);
        break;
      case 'acoustic-guitar-steel':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'acoustic_guitar_steel' } as any);
        break;
      case 'pad-choir': {
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'choir_aahs' } as any);
        const choirEffect = this.createChoirEnsembleEffect();
        if (choirEffect) instrument.output.addInsert(choirEffect as any);
        break;
      }
      case 'pad-sweep':
        instrument = new WorshipPadSynth(this.ctx, {
          destination: opts.destination,
          mode: 'sweep',
          onLoadProgress: opts.onLoadProgress as any,
        }) as unknown as Smplr;
        break;
      case 'organ':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'drawbar_organ' } as any);
        break;
      case 'synth-brass':
        // FluidR3 kit: MusyngKite's synth_brass_1 loop points overrun its samples
        instrument = Soundfont(this.ctx, { ...opts, kit: 'FluidR3_GM', instrument: 'synth_brass_1' } as any);
        break;
      case 'mellotron-strings':
        instrument = Mellotron(this.ctx, { ...opts, instrument: 'TRON 16VLNS' } as any);
        break;
      case 'mellotron-flute':
        instrument = Mellotron(this.ctx, { ...opts, instrument: 'TRON FLUTE' } as any);
        break;
      case 'bass':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'electric_bass_finger' } as any);
        break;
      case 'nylon-guitar':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'acoustic_guitar_nylon' } as any);
        break;
      case 'clavinet':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'clavinet' } as any);
        break;
      case 'orchestral-harp':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'orchestral_harp' } as any);
        break;
      // Real recordings from the Versilian Community Sample Library (CC0)
      case 'harpsichord':
        instrument = Versilian(this.ctx, { ...opts, instrument: 'Chordophones/Zithers/Harpsichord, Flemish - Full' } as any);
        break;
      case 'pipe-organ':
        instrument = Versilian(this.ctx, { ...opts, instrument: 'Aerophones/Edge-blown Aerophones/Pipe Organ - Loud' } as any);
        break;
      case 'tenor-sax':
        instrument = Versilian(this.ctx, { ...opts, instrument: 'Aerophones/Reed Aerophones/Tenor Saxophone - Vibrato' } as any);
        break;
      // Free libraries outside the GM soundfonts (see freeLibraries.ts for sources & licences)
      case 'yamaha-grand':
        instrument = Sampler(this.ctx, { ...opts, preset: salamanderGrandPreset() } as any);
        break;
      case 'honky-tonk-piano':
        instrument = Sampler(this.ctx, { ...opts, preset: honkyTonkPreset() } as any);
        break;
      case 'rhodes-mk1':
        instrument = Sampler(this.ctx, { ...opts, preset: rhodesMk1Preset() } as any);
        break;
      case 'upright-bass':
        instrument = Smolken(this.ctx, { ...opts, instrument: 'Pizzicato' } as any);
        break;
      case 'vibraphone':
        // Real multisampled vibraphone (VCSL), soft mallets: warm and round
        instrument = Mallet(this.ctx, { ...opts, instrument: 'Vibraphone - Soft Mallets' } as any);
        break;
      default:
        instrument = SplendidGrandPiano(this.ctx, opts);
    }
    
    return instrument;
  }

  // ─── Instrument cache ─────────────────────────────────────

  /** How many loaded instruments to keep around for instant patch switching.
   *  A decoded instrument can take tens of MB; unbounded caching eventually gets
   *  the tab killed on iPad. Evicted instruments reload from the browser's sample
   *  cache (no re-download), so revisiting an old patch only costs a decode. */
  private static readonly MAX_CACHED_INSTRUMENTS = 8;

  /** Returns a ready instrument for `type`: cached if possible, else loaded (with fallback). */
  private async getInstrument(type: LayerType, layerIdx: number): Promise<Smplr> {
    const cached = this.instrumentCache.get(type);
    if (cached) {
      // Mark as most recently used
      this.instrumentCache.delete(type);
      this.instrumentCache.set(type, cached);
      return cached;
    }
    let instrument: Smplr;
    try {
      instrument = this.createInstrument(type, (progress) => {
        this.onLoadProgressCb?.(layerIdx, progress);
      });
      await instrument.ready;
    } catch (err) {
      console.warn(`[SMOTIF] Error loading primary soundbank for ${type}, switching to fallback:`, err);
      instrument = this.createFallbackInstrument(type);
      await instrument.ready;
    }
    this.instrumentCache.set(type, instrument);
    return instrument;
  }

  /** Wires the reverb send once per instrument; afterwards only its level changes. */
  private setReverbSend(instrument: Smplr, mix: number) {
    if (!this.reverb) return;
    if (this.reverbWired.has(instrument)) {
      instrument.output.setEffectMix('reverb', mix);
    } else {
      instrument.output.addEffect('reverb', this.reverb.input, mix);
      this.reverbWired.add(instrument);
    }
  }

  /** Disposes the least recently used instruments not used by any current layer. */
  private evictUnusedInstruments() {
    const inUse = new Set(this._layers.map((l) => l.instrument).filter(Boolean));
    for (const [type, instrument] of this.instrumentCache) {
      if (this.instrumentCache.size <= SynthEngine.MAX_CACHED_INSTRUMENTS) break;
      if (inUse.has(instrument)) continue;
      this.instrumentCache.delete(type);
      try {
        const disposable = instrument as unknown as { dispose?: () => void; disconnect?: () => void };
        if (disposable.dispose) disposable.dispose();
        else disposable.disconnect?.();
      } catch { /* already disconnected */ }
    }
  }

  async loadMultiPatch(patch: MultiPatch): Promise<void> {
    // Patches saved before the instrument cleanup may name a retired instrument
    patch = { ...patch, layers: patch.layers.map((l) => ({ ...l, type: resolveLayerType(l.type) })) };
    if (!this.ctx || !this.reverb || !this.masterGain) return;

    // 1. Immediately cut all ringing voices, buffer sources, and trails from previous patch
    this.panic();

    // 2. Smooth micro-fadeout de-click transition on synth bus
    if (this.synthBus) {
      const now = this.ctx.currentTime;
      this.synthBus.gain.setTargetAtTime(0.0001, now, 0.012);
    }

    // 2. Clear any pending re-pedal timeout and active note tracking
    if (this._pedalReleaseTimeout) {
      clearTimeout(this._pedalReleaseTimeout);
      this._pedalReleaseTimeout = null;
    }

    // 3. Stop old layer instruments and clear note tracking maps
    for (const layer of this._layers) {
      if (layer.instrument) {
        try {
          layer.instrument.stop();
        } catch {}
      }
    }
    this._playingNotes.clear();
    this._sustainedNotes.clear();
    this._liveVoices.clear();

    // Small mechanical settle wait (25ms) for previous voices to dissipate cleanly without click
    await new Promise((r) => setTimeout(r, 25));

    // 4. Initialize new layer states
    this._layers = patch.layers.map((cfg) => ({
      ...cfg,
      instrument: null,
      loaded: false,
      muted: false,
      solo: false,
      volume: cfg.defaultVolume,
      reverbSend: cfg.defaultReverbSend,
    }));
    this.notifyLayersChanged();

    // 5. Load all instruments concurrently with caching and automatic fallback
    const loadPromises = patch.layers.map(async (cfg, idx) => {
      const instrument = await this.getInstrument(cfg.type, idx);

      // Set per-layer volume and pan
      instrument.output.volume = cfg.defaultVolume;
      instrument.output.pan = cfg.pan;
      this.setReverbSend(instrument, cfg.defaultReverbSend);

      this._layers[idx].instrument = instrument;
      this._layers[idx].loaded = true;
      this.notifyLayersChanged();
    });

    try {
      await Promise.all(loadPromises);
    } catch (err) {
      console.warn('[SMOTIF] Error during layer soundbank load:', err);
    } finally {
      this.evictUnusedInstruments();
      // 6. Smoothly restore synthBus gain back to 0.58 headroom (de-click transition complete)
      if (this.synthBus && this.ctx) {
        const now = this.ctx.currentTime;
        this.synthBus.gain.setTargetAtTime(0.58, now, 0.015);
      }
    }
  }

  setLayerVolume(idx: number, volume: number) {
    const layer = this._layers[idx];
    if (!layer?.instrument) return;
    layer.volume = volume;
    layer.instrument.output.volume = this.getEffectiveVolume(layer);
    this.notifyLayersChanged();
  }

  setLayerReverbSend(idx: number, send: number) {
    const layer = this._layers[idx];
    if (!layer?.instrument) return;
    layer.reverbSend = send;
    layer.instrument.output.setEffectMix('reverb', send);
    this.notifyLayersChanged();
  }

  toggleMute(idx: number) {
    const layer = this._layers[idx];
    if (!layer?.instrument) return;
    layer.muted = !layer.muted;
    layer.instrument.output.volume = this.getEffectiveVolume(layer);
    this.notifyLayersChanged();
  }

  toggleSolo(idx: number) {
    const layer = this._layers[idx];
    if (!layer) return;
    layer.solo = !layer.solo;

    const hasSolo = this._layers.some((l) => l.solo);

    for (const l of this._layers) {
      if (l.instrument) {
        if (hasSolo) {
          l.instrument.output.volume = l.solo ? l.volume : 0;
        } else {
          l.instrument.output.volume = this.getEffectiveVolume(l);
        }
      }
    }
    this.notifyLayersChanged();
  }

  async addLayer(cfg: LayerConfig): Promise<void> {
    cfg = { ...cfg, type: resolveLayerType(cfg.type) };
    if (!this.ctx || !this.masterGain) return;

    const newIdx = this._layers.length;
    const layerState: LayerState = {
      ...cfg,
      instrument: null,
      loaded: false,
      muted: false,
      solo: false,
      volume: cfg.defaultVolume,
      reverbSend: cfg.defaultReverbSend,
    };
    this._layers.push(layerState);
    this.notifyLayersChanged();

    const instrument = await this.getInstrument(cfg.type, newIdx);

    instrument.output.volume = cfg.defaultVolume;
    instrument.output.pan = cfg.pan;
    this.setReverbSend(instrument, cfg.defaultReverbSend);
    this.evictUnusedInstruments();

    layerState.instrument = instrument;
    layerState.loaded = true;
    this.notifyLayersChanged();
  }

  removeLayer(idx: number): void {
    if (idx < 0 || idx >= this._layers.length) return;
    const [removed] = this._layers.splice(idx, 1);
    if (removed?.instrument) {
      removed.instrument.stop();
    }
    this.notifyLayersChanged();
  }

  setLayerOctave(idx: number, shift: number): void {
    const layer = this._layers[idx];
    if (!layer) return;
    layer.octaveShift = Math.max(-2, Math.min(2, shift));
    this.notifyLayersChanged();
  }

  setLayerPan(idx: number, pan: number): void {
    const layer = this._layers[idx];
    if (!layer) return;
    layer.pan = Math.max(-1, Math.min(1, pan));
    if (layer.instrument) {
      layer.instrument.output.pan = layer.pan;
    }
    this.notifyLayersChanged();
  }

  updateLayer(idx: number, updates: Partial<LayerConfig>): void {
    const layer = this._layers[idx];
    if (!layer) return;
    Object.assign(layer, updates);
    if (layer.instrument) {
      if (updates.pan !== undefined) layer.instrument.output.pan = updates.pan;
      if (updates.defaultVolume !== undefined) layer.instrument.output.volume = this.getEffectiveVolume(layer);
      if (updates.defaultReverbSend !== undefined && this.reverb) {
        layer.instrument.output.setEffectMix('reverb', updates.defaultReverbSend);
      }
    }
    this.notifyLayersChanged();
  }

  private getEffectiveVolume(layer: LayerState): number {
    if (layer.muted) return 0;
    return layer.volume;
  }

  // ─── Sustain Pedal (Dexibell T2L Continuous & Organic Modeling) ─

  setSustain(val: boolean | number) {
    const rawVal = typeof val === 'boolean' ? (val ? 127 : 0) : Math.max(0, Math.min(127, Math.round(val)));
    const wasActive = this._sustain;
    const isNowActive = rawVal >= 28; // Active if above pedal deadzone
    const isHalfPedal = rawVal >= 28 && rawVal <= 84;
    
    this._pedalValue = rawVal;
    this._sustain = isNowActive;
    this._halfPedal = isHalfPedal;
    this._pedalDepth = isNowActive ? (isHalfPedal ? (rawVal - 28) / 56 : 1.0) : 0;

    const pedalNorm = rawVal / 127;

    // 1. Organic Damper Pedal Noise (Dexibell T2L Physical Modeling)
    if (this._damperNoiseEnabled && this.ctx && this.ctx.state === 'running') {
      if (!wasActive && isNowActive) {
        // Pedal Down: dampers lift off 88 strings with soundboard breath & felt whisper
        this.playDamperLiftNoise(pedalNorm);
      } else if (wasActive && !isNowActive && this._sustainedNotes.size > 0) {
        // Pedal Up: dampers drop back onto strings with soft felt settle
        this.playDamperDropNoise();
      }
    }

    // 2 & 3. Dexibell T2L Dynamic Soundboard Resonance & Acoustic Reverb Bloom
    this.updateSympatheticAcousticBloom();

    // 4. Handle Releasing Sustained Notes with Mechanical Transit Window
    if (!isNowActive) {
      // If there was a pending pedal drop, keep it; otherwise schedule with 65ms mechanical damper transit delay
      // This allows natural re-pedaling / pedal pumping (catching vibrating strings before complete cutoff)
      if (this._pedalReleaseTimeout) {
        clearTimeout(this._pedalReleaseTimeout);
      }
      this._pedalReleaseTimeout = setTimeout(() => {
        this._pedalReleaseTimeout = null;
        if (!this._sustain) {
          this.releaseSustainedNotes();
        }
      }, 65);
    } else {
      // Pedal re-engaged: cancel any pending damper drop (re-pedaling catch)
      if (this._pedalReleaseTimeout) {
        clearTimeout(this._pedalReleaseTimeout);
        this._pedalReleaseTimeout = null;
      }
    }
  }

  toggleSustain(): boolean {
    this.setSustain(!this._sustain);
    return this._sustain;
  }

  private releaseSustainedNotes() {
    for (const note of this._sustainedNotes) {
      this.releaseNote(note, true);
    }
    this._sustainedNotes.clear();
    this.updateSympatheticAcousticBloom();
  }

  private releaseNote(note: number, fromPedal = false) {
    const triggered = this._playingNotes.get(note);
    if (!triggered) return;

    const now = this.ctx ? this.ctx.currentTime : 0;

    // Stop only the exact voices started for this key (unique stopId per voice),
    // letting each one fade with its own natural acoustic release.
    for (const voice of triggered) {
      voice.released = true;
      if (voice.sources) {
        for (const src of voice.sources) {
          try {
            src.loop = false;
          } catch {}
        }
      }

      // Detect rapid staccato release (< 220ms key press) without sustain pedal
      const holdDuration = voice.startTime ? Math.max(0, now - voice.startTime) : 1.0;
      const isStaccato = holdDuration < 0.22 && !this._sustain && this._pedalDepth <= 0;

      // Smooth, natural exponential acoustic decay on envelope gains
      // Dampers falling on many ringing strings at once settle slightly slower than one key
      const baseRelTime = (voice.release || 0.6) * (fromPedal ? 1.25 : 1);
      const relTime = isStaccato ? Math.min(0.28, baseRelTime * 0.35) : baseRelTime;
      const tau = Math.max(0.035, relTime / 3.2);
      voice.relStart = now;
      voice.relTau = tau;

      if (voice.parts && voice.parts.length > 0 && this.ctx) {
        let envelopeControlled = false;
        for (const part of voice.parts) {
          if (part.env) {
            try {
              part.env.gain.cancelScheduledValues(now);
              part.env.gain.setValueAtTime(part.env.gain.value, now);
              part.env.gain.setTargetAtTime(0, now, tau);
              envelopeControlled = true;
            } catch {}
          }
          if (part.src) {
            try {
              part.src.stop(now + tau * 4.8 + 0.05);
            } catch {}
          }
        }
        // Only call voice.stop() when we did NOT control the envelope above —
        // calling it after cancelScheduledValues resets gain to 1 and causes an
        // instant cut. When passing a time, smplr expects an absolute AudioContext
        // timestamp, not a duration.
        if (!envelopeControlled) {
          try {
            voice.stop?.(now + relTime);
          } catch {}
        }
      } else {
        // No parts captured — fall back to smplr's own release via voice.stop().
        // Pass absolute timestamp (now + relTime), not the bare duration.
        try {
          voice.stop?.(now + relTime);
        } catch {}
      }
    }
    this._playingNotes.delete(note);
    this._sustainedNotes.delete(note);
    this.updateSympatheticAcousticBloom();
  }

  // ─── Voice Lifecycle & CPU-Safe Polyphony ────────────────

  /** Real-time polyphony ceiling, counting voices still ringing in their release tail. */
  private getMaxVoices(): number {
    // 48 voices: comfortably handles 4-layer chords (4 layers × 10 notes + tails)
    // without overloading the browser's audio thread on a laptop/tablet in a live context.
    return this._ecoMode ? 24 : 48;
  }

  /**
   * Clean, click-free release of a single voice using smooth micro-fades.
   */
  private killVoice(voice: TriggeredVoice, _fadeSec?: number) {
    this._liveVoices.delete(voice);
    voice.released = true;
    if (voice.note !== undefined) {
      const voices = this._playingNotes.get(voice.note);
      if (voices) {
        const idx = voices.indexOf(voice);
        if (idx !== -1) voices.splice(idx, 1);
        if (voices.length === 0) {
          this._playingNotes.delete(voice.note);
          this._sustainedNotes.delete(voice.note);
        }
      }
    }
    const now = this.ctx ? this.ctx.currentTime : 0;
    const fade = _fadeSec ?? 0.028; // 28 ms click-free fade
    // Fast exponential fade, and the sample is only stopped once it is ~60 dB down
    const tau = fade / 4;
    const stopAt = now + fade + 0.02;

    let envelopeControlled = false;
    if (voice.parts && voice.parts.length > 0 && this.ctx) {
      for (const part of voice.parts) {
        if (part.env) {
          try {
            part.env.gain.cancelScheduledValues(now);
            part.env.gain.setValueAtTime(part.env.gain.value, now);
            part.env.gain.setTargetAtTime(0, now, tau);
            envelopeControlled = true;
          } catch {}
        }
        if (part.src) {
          try {
            part.src.loop = false;
            part.src.stop(stopAt);
          } catch {}
        }
      }
    } else if (voice.sources && voice.sources.length > 0) {
      for (const src of voice.sources) {
        try {
          src.loop = false;
          src.stop(stopAt);
        } catch {}
      }
    }

    // Don't also call the instrument's own stop when we faded the envelope ourselves: smplr's
    // stop() cancels that fade (and stop(<duration>) was read as a time in the past, which cut
    // the sample at full level: the click heard when re-striking chords or stealing voices).
    // When it is needed, it gets an absolute time, as smplr expects.
    if (!envelopeControlled) {
      try {
        voice.stop?.(now + fade);
      } catch {}
    }
  }

  /** Steal voices (oldest released tails first) until there is room for `incoming` new voices. */
  private enforceVoiceCap(incoming: number) {
    const maxVoices = this.getMaxVoices();
    let guard = 0;
    while (this._liveVoices.size + incoming > maxVoices && this._liveVoices.size > 0 && guard < 512) {
      guard++;
      let victim: TriggeredVoice | undefined;
      // 1. Oldest voice already fading out (released by key-up / pedal-up)
      for (const v of this._liveVoices) {
        if (v.released) { victim = v; break; }
      }
      // 2. Oldest voice held only by the sustain pedal
      if (!victim) {
        for (const v of this._liveVoices) {
          if (v.note !== undefined && this._sustainedNotes.has(v.note)) { victim = v; break; }
        }
      }
      // 3. Oldest voice overall
      if (!victim) victim = this._liveVoices.values().next().value;
      if (!victim) break;
      this.killVoice(victim, 0.035);
    }
  }

  private getAcousticCutoffHz(velocity: number, layerType: LayerType, tone = 1): number {
    const curve = VELOCITY_BRIGHTNESS[layerType];
    const t = Math.max(0.05, Math.min(1, tone));
    // Pads / strings / organ: no per-voice filter unless the patch darkens them
    // (saves CPU on long sustained layers)
    if (!curve) return t >= 0.999 ? 20000 : Math.round(Math.max(350, 18000 * t * t));
    const [base, range, shape] = curve;
    const vNorm = Math.max(1, Math.min(127, velocity)) / 127;
    const hz = base + Math.pow(vNorm, shape) * range;
    // Patch tone scales the whole velocity curve (felt piano, dark EP, ...)
    return Math.round(Math.max(350, hz * t * t));
  }

  private handleVoiceEnded(note: number, voice: TriggeredVoice) {
    this._liveVoices.delete(voice);
    const voices = this._playingNotes.get(note);
    if (!voices) return;

    const idx = voices.indexOf(voice);
    if (idx !== -1) {
      voices.splice(idx, 1);
    }

    if (voices.length === 0) {
      this._playingNotes.delete(note);
      this._sustainedNotes.delete(note);
      this.updateSympatheticAcousticBloom();
    }
  }

  // ─── Transpose ───────────────────────────────────────────

  setTranspose(semitones: number) {
    this._globalTranspose = Math.max(-24, Math.min(24, semitones));
    this.notifyLayersChanged();
  }

  // ─── Note Events ─────────────────────────────────────────

  noteOn(note: number, velocity: number = 100) {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    // If re-striking a sustained note, remove it from deferred release
    this._sustainedNotes.delete(note);

    // Same-key re-strike: like a real hammer re-exciting the same string, the previous
    // voices of this key are released cleanly instead of stacking duplicate loops.
    const previous = this._playingNotes.get(note);
    if (previous) {
      // Iterate a copy: killVoice() splices each voice out of this same array, and iterating the
      // live array skipped every second voice. On multi-layer patches the skipped layer was left
      // ringing, untracked and never released (heard as notes sounding long after playing,
      // whenever keys were re-struck with the pedal down).
      for (const v of [...previous]) this.killVoice(v);
      this._playingNotes.delete(note);
    }

    const hasSolo = this._layers.some((l) => l.solo);
    const activeLayers = this._layers.filter(
      (l) => l.instrument && l.loaded && !l.muted && (!hasSolo || l.solo)
    );

    // CPU-safe polyphony: make room before starting new voices
    this.enforceVoiceCap(activeLayers.length);

    const triggered: TriggeredVoice[] = [];
    
    // AUDIO FIRST: Start voice synthesis immediately with zero UI delay
    for (const layer of activeLayers) {
      const instrument = layer.instrument!;
      // Keyboard split: the zone is defined on the physical key, so transpose doesn't move it
      if ((layer.keyLow !== undefined && note < layer.keyLow) || (layer.keyHigh !== undefined && note > layer.keyHigh)) continue;
      const shiftedNote = note + layer.octaveShift * 12 + this._globalTranspose;
      if (shiftedNote < 0 || shiftedNote > 127) continue;

      // Register & layer-specific release time, scaled by the patch voicing (tight stabs vs.
      // long ambient tails). It is the dampers-down time: a voice is only ever released once
      // the key AND the pedal are up (noteOff waits while the pedal is held), so the
      // "pedal held" length must not be baked in here. It was, and notes played with the
      // pedal kept ringing for 5+ seconds after the pedal came up.
      const voiceRelease = Math.min(
        12,
        this.getAcousticVoiceReleaseTime(shiftedNote, layer.type, false, true) * (layer.release ?? 1)
      );

      // Velocity-dependent dynamic harmonic brightness (felt hammer timbre), darkened by patch tone:
      const dynamicCutoff = this.getAcousticCutoffHz(velocity, layer.type, layer.tone ?? 1);

      const voiceRecord: TriggeredVoice = {
        instrument,
        shiftedNote,
        layerType: layer.type,
        startTime: this.ctx ? this.ctx.currentTime : performance.now() / 1000,
        note,
        released: false,
      };

      this._captureLog = [];
      try {
        const startOptions = {
          note: shiftedNote,
          velocity,
          ampRelease: voiceRelease,
          lpfCutoffHz: dynamicCutoff,
          detune: this._pitchBend * 200,
          // Synth pads read the patch voicing directly (samplers ignore these two)
          attack: layer.attack,
          tone: layer.tone,
          stopId: `v${++this._voiceSeq}`,
          onEnded: () => {
            this.handleVoiceEnded(note, voiceRecord);
          },
        };
        voiceRecord.stop = instrument.start(startOptions);
        const log = this._captureLog;
        const srcs = log.filter((e) => e.kind === 'src').map((e) => e.node as AudioBufferSourceNode);
        const gains = log.filter((e) => e.kind === 'gain').map((e) => e.node as GainNode);
        // Guard against bad soundfont loop data: some published loop points end past
        // the end of the recording. The browser clamps the loop to the buffer end, so
        // it repeats the fade-out tail (or, for pizzicato, the whole pluck): an audible
        // "weird loop". Such samples play once instead.
        for (const src of srcs) {
          const buf = src.buffer;
          if (src.loop && buf && src.loopEnd > buf.duration + 0.001) {
            src.loop = false;
          }
        }
        voiceRecord.sources = srcs;
        voiceRecord.release = voiceRelease;

        const parts: { src: AudioBufferSourceNode; env?: GainNode; vel?: GainNode }[] = [];
        if (srcs.length === 1 && gains.length >= 2) {
          parts.push({ src: srcs[0], env: gains[gains.length - 1], vel: gains[gains.length - 2] });
        } else if (srcs.length > 0 && gains.length === srcs.length * 2) {
          for (let s = 0; s < srcs.length; s++) {
            parts.push({ src: srcs[s], env: gains[s * 2 + 1], vel: gains[s * 2] });
          }
        } else {
          for (const s of srcs) {
            parts.push({ src: s });
          }
        }
        voiceRecord.parts = parts;

        // Patch attack: swell the voice in on its velocity gain (smplr never schedules
        // that node, so this cannot fight the release envelope on key-up).
        const attack = layer.attack ?? 0;
        if (attack > 0.005 && this.ctx) {
          const t0 = this.ctx.currentTime;
          for (const part of parts) {
            if (!part.vel) continue;
            const target = part.vel.gain.value;
            part.vel.gain.setValueAtTime(0.0001, t0);
            part.vel.gain.linearRampToValueAtTime(target, t0 + attack);
          }
        }
      } catch {} finally {
        this._captureLog = null;
      }

      this._liveVoices.add(voiceRecord);
      triggered.push(voiceRecord);
    }

    if (triggered.length > 0) {
      this._playingNotes.set(note, triggered);
      this.updateSympatheticAcousticBloom();
    }

    // Visual feedback / Keyboard UI listeners notified AFTER audio is already scheduled
    if (this.noteListeners.size > 0) {
      this.noteListeners.forEach(cb => cb(note, true));
    }
  }

  noteOff(note: number) {
    if (this._sustain) {
      // Defer the release until sustain pedal is lifted
      if (this._playingNotes.has(note)) {
        this._sustainedNotes.add(note);
      }
      if (this.noteListeners.size > 0) {
        this.noteListeners.forEach(cb => cb(note, false));
      }
      return;
    }
    this.releaseNote(note);
    if (this.noteListeners.size > 0) {
      this.noteListeners.forEach(cb => cb(note, false));
    }
  }

  // Panic / All Notes Off
  panic() {
    if (this._pedalReleaseTimeout) {
      clearTimeout(this._pedalReleaseTimeout);
      this._pedalReleaseTimeout = null;
    }
    this._sustain = false;
    this._pedalValue = 0;
    this._halfPedal = false;
    this._pedalDepth = 0;

    for (const note of Array.from(this._playingNotes.keys())) {
      this.releaseNote(note);
    }
    this._playingNotes.clear();
    this._sustainedNotes.clear();
    for (const v of Array.from(this._liveVoices)) {
      this.killVoice(v, 0.03);
    }
    this._liveVoices.clear();
    for (const layer of this._layers) {
      if (layer.instrument) {
        try {
          layer.instrument.stop();
        } catch {}
      }
    }
    // Hard terminate all active buffer sources & loops
    for (const src of this.activeBufferSources) {
      try {
        src.loop = false;
        src.stop(0);
        src.disconnect();
      } catch {}
    }
    this.activeBufferSources.clear();

    // Instant de-click duck on synthBus to guarantee absolute zero acoustic bleed
    if (this.synthBus && this.ctx) {
      const now = this.ctx.currentTime;
      this.synthBus.gain.setValueAtTime(0, now);
      this.synthBus.gain.linearRampToValueAtTime(0.58, now + 0.04);
    }

    // Flush reverb tanks immediately
    if (this.reverb && this.ctx) {
      const now = this.ctx.currentTime;
      this.reverb.getParam('wet')?.setValueAtTime(0, now);
      this.reverb.getParam('wet')?.setTargetAtTime(0.48, now + 0.06, 0.04);
    }



    try {
      droneEngine.panic();
    } catch {}

    for (const handler of this._panicHandlers) {
      try {
        handler();
      } catch {}
    }

    this.updateSympatheticAcousticBloom();

    if (this.noteListeners.size > 0) {
      for (let n = 0; n <= 127; n++) {
        this.noteListeners.forEach(cb => cb(n, false));
      }
    }
  }

  // Diagnostic Health Status
  getHealthStatus() {
    return {
      isInitialized: this._isInitialized,
      state: this.ctx ? this.ctx.state : 'uninitialized',
      sampleRate: this.ctx ? this.ctx.sampleRate : 44100,
      activeVoices: this.getActiveVoiceCount(),
      maxVoices: this.getMaxVoices(),
      ecoMode: this._ecoMode,
      layersCount: this._layers.length,
      layersLoaded: this._layers.filter(l => l.loaded).length,
      limiterEnabled: this._limiterEnabled,
      liveMode: this._liveMode,
      processingLatencyMs: this.processingLatencyMs,
      baseLatencyMs: this.ctx && this.ctx.baseLatency ? Math.round(this.ctx.baseLatency * 1000) : 5,
      outputLatencyMs: this.ctx && (this.ctx as any).outputLatency ? Math.round((this.ctx as any).outputLatency * 1000) : 10,
    };
  }

  // Safe Audio Engine Reset
  async resetAudioEngine(): Promise<void> {
    this.panic();
    if (this.ctx) {
      try {
        if (this.ctx.state === 'suspended') {
          await this.ctx.resume();
        }
      } catch (e) {
        console.warn('AudioContext resume error:', e);
      }
    }
  }
}

export const engine = new SynthEngine();
