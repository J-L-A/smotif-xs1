// ─── Ambient Continuous Drone Pad Engine for Live Performance ────────
// Generates continuous, seamless, warm atmospheric worship drones.
// Independent of multi-patch changes and layer volume faders.

export type DroneKey = 'C' | 'C#' | 'D' | 'Eb' | 'E' | 'F' | 'F#' | 'G' | 'Ab' | 'A' | 'Bb' | 'B';
export type DroneSoundType =
  | 'soft-warm'
  | 'tws-foundation'
  | 'tws-celestial-cloud'
  | 'tws-analog-warmth'
  | 'tws-deep-majesty'
  | 'worship-lush'
  | 'warm-analog'
  | 'celestial-shimmer'
  | 'deep-atmosphere'
  | 'ethereal-choir'
  | 'crystal-bells'
  | 'dark-matter'
  | 'lofi-tape';

export interface DroneSoundOption {
  id: DroneSoundType;
  name: string;
  desc: string;
}

export const DRONE_SOUND_OPTIONS: DroneSoundOption[] = [
  { id: 'soft-warm', name: 'Soft Warm Pad', desc: 'Gentle supporting bed: root, fifth & octaves only, wide, leaves room for piano and vocals' },
  { id: 'tws-foundation', name: 'TWS Foundation Pad', desc: 'Flagship That Worship Sound: 5th drone with warm filter & shimmer' },
  { id: 'tws-celestial-cloud', name: 'TWS Celestial Cloud', desc: 'Airy vocal & crystalline octave shimmer halo' },
  { id: 'tws-analog-warmth', name: 'TWS Warm Prophet', desc: 'Vintage Prophet/Juno analog warmth with lush chorus' },
  { id: 'tws-deep-majesty', name: 'TWS Deep Majesty', desc: 'Cinematic low rumble with warm cello resonance' },
  { id: 'worship-lush', name: 'Worship Lush', desc: 'Warm 5th drone with slow sweeping filter' },
  { id: 'warm-analog', name: 'Warm Analog', desc: 'Thick analog sawtooth + sub fundamental' },
  { id: 'celestial-shimmer', name: 'Celestial Shimmer', desc: 'Airy octave shimmer with gentle sparkle' },
  { id: 'deep-atmosphere', name: 'Deep Atmosphere', desc: 'Low cinematic rumble with spacious resonance' },
  { id: 'ethereal-choir', name: 'Ethereal Choir', desc: 'Vocal-like formants with heavy reverb' },
  { id: 'crystal-bells', name: 'Crystal Bells', desc: 'High FM bells with long decay' },
  { id: 'dark-matter', name: 'Dark Matter', desc: 'Unstable detuned drone with noise' },
  { id: 'lofi-tape', name: 'LoFi Tape', desc: 'Wow and flutter with saturated warmth' },
];

export interface DroneState {
  playing: boolean;
  key: DroneKey;
  volume: number;
  sound: DroneSoundType;
}

const SOUND_STORAGE_KEY = 'smotif-pad-texture';

/** The last texture chosen (remembered between sessions), else TWS Foundation. */
function loadSavedSound(): DroneSoundType {
  try {
    const saved = localStorage.getItem(SOUND_STORAGE_KEY);
    if (saved && DRONE_SOUND_OPTIONS.some((o) => o.id === saved)) return saved as DroneSoundType;
  } catch { /* storage unavailable */ }
  return 'tws-foundation';
}

export const DRONE_KEYS: DroneKey[] = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

// Base frequencies for C3-B3 (Hz)
const KEY_FREQS: Record<DroneKey, number> = {
  'C': 130.81,
  'C#': 138.59,
  'D': 146.83,
  'Eb': 155.56,
  'E': 164.81,
  'F': 174.61,
  'F#': 185.00,
  'G': 196.00,
  'Ab': 207.65,
  'A': 220.00,
  'Bb': 233.08,
  'B': 246.94,
};

interface ActiveVoice {
  gainNode: GainNode;
  nodes: (AudioNode | { stop: () => void })[];
  stop: (fadeSec?: number) => void;
}

export class AmbientDroneEngine {
  private ctx: AudioContext | null = null;
  private masterOutput: GainNode | null = null;
  private mainDroneGain: GainNode | null = null;
  private droneVoiceBus: GainNode | null = null;
  private activeVoices: ActiveVoice[] = [];
  private _noiseBuffer: AudioBuffer | null = null;

  private _isPlaying = false;
  private _currentKey: DroneKey = 'C';
  private _soundType: DroneSoundType = loadSavedSound();
  private _softWave: PeriodicWave | null = null;
  private _volume = 75; // 0 - 127

  private _outputConnected = false;
  private _disconnectTimer: ReturnType<typeof setTimeout> | null = null;

  private connectOutput() {
    if (this._disconnectTimer) {
      clearTimeout(this._disconnectTimer);
      this._disconnectTimer = null;
    }
    if (!this._outputConnected && this.mainDroneGain && this.masterOutput) {
      this.mainDroneGain.connect(this.masterOutput);
      this._outputConnected = true;
    }
  }

  /** Detach the pad chain from the master once its fade and reverb tail are over. */
  private scheduleDisconnect(afterSec: number) {
    if (this._disconnectTimer) clearTimeout(this._disconnectTimer);
    this._disconnectTimer = setTimeout(() => {
      this._disconnectTimer = null;
      if (this._isPlaying || !this._outputConnected || !this.mainDroneGain) return;
      try { this.mainDroneGain.disconnect(); } catch { /* already detached */ }
      this._outputConnected = false;
    }, afterSec * 1000);
  }

  private stateListeners = new Set<(state: DroneState) => void>();

  private getOrCreateNoiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    if (this._noiseBuffer) return this._noiseBuffer;
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      data[i] = (b0 + b1 + b2 + white * 0.5362) * 0.15;
    }
    this._noiseBuffer = buffer;
    return buffer;
  }

  private createAnalogWarmthCurve(samples: number = 1024): Float32Array {
    const curve = new Float32Array(samples);
    for (let i = 0; i < samples; ++i) {
      const x = (i * 2) / samples - 1;
      // Smooth hyperbolic tangent soft-clipping to eliminate harsh digital edges
      curve[i] = Math.tanh(x * 1.25) * 0.95;
    }
    return curve;
  }

  private diffuserFeedbackGain: GainNode | null = null;

  private createAmbientDiffusionReverb(): { input: AudioNode; output: AudioNode } {
    if (!this.ctx) throw new Error('No audio context');
    const input = this.ctx.createGain();
    const output = this.ctx.createGain();

    // Dry path
    const dry = this.ctx.createGain();
    dry.gain.value = 0.65;
    input.connect(dry);
    dry.connect(output);

    // Wet path: 4-tap stereo ambient diffuser network
    const wet = this.ctx.createGain();
    wet.gain.value = 0.48;

    // High damping filter for reverb tail (simulates warm room / auditorium air absorption)
    const dampFilter = this.ctx.createBiquadFilter();
    dampFilter.type = 'lowpass';
    dampFilter.frequency.value = 3600;
    dampFilter.Q.value = 0.707;

    // Low rumble cut for diffusion
    const lowCut = this.ctx.createBiquadFilter();
    lowCut.type = 'highpass';
    lowCut.frequency.value = 140;

    // Safety limiter / compressor on feedback loop: strictly prevents runaway self-oscillation
    const loopLimiter = this.ctx.createDynamicsCompressor();
    loopLimiter.threshold.value = -14;
    loopLimiter.knee.value = 4;
    loopLimiter.ratio.value = 16;
    loopLimiter.attack.value = 0.003;
    loopLimiter.release.value = 0.040;

    input.connect(lowCut);
    lowCut.connect(dampFilter);

    // 4 Modulated delay lines with prime-millisecond delays for zero flutter/comb filtering
    const delayTimes = [0.047, 0.071, 0.113, 0.167];
    const lfoFreqs = [0.28, 0.39, 0.22, 0.44];

    // Normalized feedback gain per delay line: total loop gain = 4 * 0.11 = 0.44 (< 1.0, 100% unconditionally stable)
    this.diffuserFeedbackGain = this.ctx.createGain();
    this.diffuserFeedbackGain.gain.value = 0.11;

    for (let i = 0; i < delayTimes.length; i++) {
      const delay = this.ctx.createDelay(1.0);
      delay.delayTime.value = delayTimes[i];

      const lfo = this.ctx.createOscillator();
      lfo.type = i % 2 === 0 ? 'sine' : 'triangle';
      lfo.frequency.value = lfoFreqs[i];

      const lfoDepth = this.ctx.createGain();
      lfoDepth.gain.value = 0.0035; // 3.5ms subtle chorus motion
      lfo.connect(lfoDepth);
      lfoDepth.connect(delay.delayTime);
      lfo.start();

      dampFilter.connect(delay);
      delay.connect(this.diffuserFeedbackGain);
      delay.connect(wet);
    }

    this.diffuserFeedbackGain.connect(loopLimiter);
    loopLimiter.connect(dampFilter);
    wet.connect(output);

    return { input, output };
  }

  init(ctx: AudioContext, destination: GainNode) {
    this.ctx = ctx;
    this.masterOutput = destination;

    this.mainDroneGain = this.ctx.createGain();
    // Strictly zero at initialization - pads are off by default
    this.mainDroneGain.gain.setValueAtTime(0, this.ctx.currentTime);
    // Not connected to the master until a pad plays: the diffusion network (LFOs,
    // modulated delays, oversampled shaper) then costs no CPU while pads are off.

    // Drone Voice Submix Bus
    this.droneVoiceBus = this.ctx.createGain();

    // Analog Warmth Soft-Saturation Shaper
    const shaper = this.ctx.createWaveShaper();
    shaper.curve = this.createAnalogWarmthCurve(1024) as any;
    shaper.oversample = '2x';

    // Master High-cut Air Smoothing Filter (eliminates digital harshness above 8.5kHz)
    const airFilter = this.ctx.createBiquadFilter();
    airFilter.type = 'lowpass';
    airFilter.frequency.value = 8500;
    airFilter.Q.value = 0.7;

    // Ambient Worship Spatial Diffusion Processor
    const { input: diffInput, output: diffOutput } = this.createAmbientDiffusionReverb();

    this.droneVoiceBus.connect(shaper);
    shaper.connect(airFilter);
    airFilter.connect(diffInput);
    diffOutput.connect(this.mainDroneGain);
  }

  get state(): DroneState {
    return { playing: this._isPlaying, key: this._currentKey, volume: this._volume, sound: this._soundType };
  }

  /** Subscribe to play/key/volume/texture changes; returns the unsubscribe function. */
  addStateListener(cb: (state: DroneState) => void): () => void {
    this.stateListeners.add(cb);
    return () => { this.stateListeners.delete(cb); };
  }

  private notify() {
    const state = this.state;
    this.stateListeners.forEach((cb) => cb(state));
  }

  get isPlaying(): boolean {
    return this._isPlaying;
  }

  get currentKey(): DroneKey {
    return this._currentKey;
  }

  get soundType(): DroneSoundType {
    return this._soundType;
  }

  get volume(): number {
    return this._volume;
  }

  private calcGain(vol: number): number {
    // Smooth audio taper
    const norm = Math.max(0, Math.min(127, vol)) / 127;
    return norm * norm * 0.42;
  }

  setVolume(vol: number) {
    this._volume = vol;
    if (this.ctx && this.mainDroneGain && this._isPlaying) {
      const targetGain = this.calcGain(vol);
      this.mainDroneGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.05);
    }
    this.notify();
  }

  setSoundType(sound: DroneSoundType) {
    if (this._soundType === sound) return;
    this._soundType = sound;
    try { localStorage.setItem(SOUND_STORAGE_KEY, sound); } catch { /* storage unavailable */ }
    if (this._isPlaying) {
      // Smoothly crossfade to new sound texture
      this.startVoice(this._currentKey, 1.8);
    }
    this.notify();
  }

  setKey(key: DroneKey) {
    if (this._currentKey === key) return;
    this._currentKey = key;
    if (this._isPlaying) {
      // Smooth 2.2-second crossfade to the new musical key
      this.startVoice(key, 2.2);
    }
    this.notify();
  }

  toggle(key?: DroneKey): boolean {
    if (key) this._currentKey = key;
    if (this._isPlaying) {
      this.stop();
    } else {
      this.play(this._currentKey);
    }
    return this._isPlaying;
  }

  play(key: DroneKey = this._currentKey) {
    if (!this.ctx || !this.mainDroneGain) return;
    this._currentKey = key;
    this._isPlaying = true;
    this.connectOutput();
    const now = this.ctx.currentTime;
    const targetGain = this.calcGain(this._volume);
    this.mainDroneGain.gain.cancelScheduledValues(now);
    this.mainDroneGain.gain.setValueAtTime(this.mainDroneGain.gain.value, now);
    this.mainDroneGain.gain.linearRampToValueAtTime(targetGain, now + 1.2);
    this.startVoice(key, 1.5);
    this.notify();
  }

  stop(fadeSec: number = 2.0) {
    this._isPlaying = false;
    if (this.ctx && this.mainDroneGain) {
      const now = this.ctx.currentTime;
      this.mainDroneGain.gain.cancelScheduledValues(now);
      this.mainDroneGain.gain.setValueAtTime(this.mainDroneGain.gain.value, now);
      this.mainDroneGain.gain.linearRampToValueAtTime(0.0001, now + Math.min(fadeSec, 0.8));
    }
    for (const voice of this.activeVoices) {
      voice.stop(fadeSec);
    }
    this.activeVoices = [];
    this.scheduleDisconnect(fadeSec + 4);
    this.notify();
  }

  panic() {
    this._isPlaying = false;
    if (this.ctx && this.mainDroneGain) {
      const now = this.ctx.currentTime;
      this.mainDroneGain.gain.cancelScheduledValues(now);
      this.mainDroneGain.gain.setValueAtTime(0, now);
    }
    for (const voice of this.activeVoices) {
      try {
        voice.stop(0.02);
      } catch {}
    }
    this.activeVoices = [];
    if (this.diffuserFeedbackGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.diffuserFeedbackGain.gain.cancelScheduledValues(now);
      this.diffuserFeedbackGain.gain.setValueAtTime(0, now);
      this.diffuserFeedbackGain.gain.setTargetAtTime(0.11, now + 0.05, 0.05);
    }
    this.scheduleDisconnect(0.5);
    this.notify();
  }

  private startVoice(key: DroneKey, crossfadeSec: number = 2.0) {
    if (!this.ctx || !this.mainDroneGain) return;

    const baseFreq = KEY_FREQS[key];
    const now = this.ctx.currentTime;

    // Fade out previous voices
    for (const oldVoice of this.activeVoices) {
      oldVoice.stop(crossfadeSec);
    }
    this.activeVoices = [];

    // Create voice sub-graph
    const voiceGain = this.ctx.createGain();
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.linearRampToValueAtTime(1.0, now + crossfadeSec);
    voiceGain.connect(this.droneVoiceBus || this.mainDroneGain);

    const nodesToClean: (AudioNode | { stop: () => void })[] = [];

    // Stereo auto-panner for wide 3D ambient space
    let voiceBus: AudioNode = voiceGain;
    if (typeof (this.ctx as any).createStereoPanner === 'function') {
      const panner = (this.ctx as any).createStereoPanner();
      const panLfo = this.ctx.createOscillator();
      panLfo.type = 'sine';
      panLfo.frequency.value = 0.045; // ~22-second slow subtle panning cycle
      const panDepth = this.ctx.createGain();
      panDepth.gain.value = 0.28;
      panLfo.connect(panDepth);
      panDepth.connect(panner.pan);
      panLfo.start(now);
      panner.connect(voiceGain);
      nodesToClean.push(panLfo, panDepth, panner);
      voiceBus = panner;
    }

    switch (this._soundType) {
      case 'soft-warm': {
        // Soft Warm Pad: a supporting bed that gives the playing body without flooding the mix.
        // Only consonant notes (root, fifth, octaves), so it agrees with the key and its relative
        // minor whatever is played over it. Rounded waveform (harmonics fall off as 1/n^1.7, far
        // gentler than a saw) in three detuned voices spread wide, so the centre stays free.
        // The EQ leaves room for the band: low rumble cut (bass / left hand), a dip where pads
        // get boxy, and a scoop where piano attack and vocals live.
        if (!this._softWave) {
          const n = 24;
          const real = new Float32Array(n + 1);
          const imag = new Float32Array(n + 1);
          for (let h = 1; h <= n; h++) imag[h] = 1 / Math.pow(h, 1.7);
          this._softWave = this.ctx.createPeriodicWave(real, imag);
        }
        const wave = this._softWave;

        const lowCut = this.ctx.createBiquadFilter();
        lowCut.type = 'highpass';
        lowCut.frequency.value = 95;
        lowCut.Q.value = 0.6;

        const lp1 = this.ctx.createBiquadFilter();
        lp1.type = 'lowpass';
        lp1.frequency.setValueAtTime(1300, now);
        lp1.Q.value = 0.3;
        const lp2 = this.ctx.createBiquadFilter();
        lp2.type = 'lowpass';
        lp2.frequency.value = 2200;
        lp2.Q.value = 0.5;

        // Slight dip where pads get boxy, so it stays clear under piano and vocals
        const deBox = this.ctx.createBiquadFilter();
        deBox.type = 'peaking';
        deBox.frequency.value = 420;
        deBox.Q.value = 0.9;
        deBox.gain.value = -2.5;

        // ~25 s filter breathing
        const filterLfo = this.ctx.createOscillator();
        filterLfo.frequency.value = 0.04;
        const filterLfoDepth = this.ctx.createGain();
        filterLfoDepth.gain.value = 170;
        filterLfo.connect(filterLfoDepth);
        filterLfoDepth.connect(lp1.frequency);
        filterLfo.start(now);

        // ~14 s gentle swell (±7 %)
        const swell = this.ctx.createGain();
        swell.gain.value = 1;
        const swellLfo = this.ctx.createOscillator();
        swellLfo.frequency.value = 0.07;
        const swellDepth = this.ctx.createGain();
        swellDepth.gain.value = 0.07;
        swellLfo.connect(swellDepth);
        swellDepth.connect(swell.gain);
        swellLfo.start(now);

        lowCut.connect(lp1);
        lp1.connect(lp2);
        lp2.connect(deBox);
        // Make room for piano attack and voices
        const vocalScoop = this.ctx.createBiquadFilter();
        vocalScoop.type = 'peaking';
        vocalScoop.frequency.value = 1900;
        vocalScoop.Q.value = 0.8;
        vocalScoop.gain.value = -4;
        deBox.connect(vocalScoop);
        vocalScoop.connect(swell);
        nodesToClean.push(vocalScoop);
        swell.connect(voiceBus);
        nodesToClean.push(lowCut, lp1, lp2, deBox, filterLfo, filterLfoDepth, swell, swellLfo, swellDepth);

        const addVoice = (ratio: number, detune: number, gain: number, pan: number, type: 'soft' | 'sine') => {
          const ctx = this.ctx!;
          const osc = ctx.createOscillator();
          if (type === 'soft') osc.setPeriodicWave(wave);
          else osc.type = 'sine';
          osc.frequency.value = baseFreq * ratio;
          osc.detune.value = detune;
          const g = ctx.createGain();
          g.gain.value = gain;
          osc.connect(g);
          let out: AudioNode = g;
          if (typeof (ctx as any).createStereoPanner === 'function') {
            const p = (ctx as any).createStereoPanner() as StereoPannerNode;
            p.pan.value = pan;
            g.connect(p);
            out = p;
            nodesToClean.push(p);
          }
          out.connect(lowCut);
          osc.start(now);
          nodesToClean.push(osc, g);
        };

        // Root ensemble: mostly at the sides, lighter in the centre where vocals and piano sit
        addVoice(1, -7, 0.18, -0.6, 'soft');
        addVoice(1, 0, 0.08, 0, 'soft');
        addVoice(1, 7, 0.18, 0.6, 'soft');
        // Octave below, kept light: warmth without competing with the bass
        addVoice(0.5, 0, 0.12, 0, 'sine');
        // Quiet fifth, low enough that it never sounds like a power chord
        addVoice(1.498307, 3, 0.055, -0.35, 'soft');
        addVoice(1.498307, -3, 0.055, 0.35, 'soft');
        // Octave above: blends with the harmony and fills out the body
        addVoice(2, 4, 0.09, -0.3, 'soft');
        addVoice(2, -4, 0.09, 0.3, 'soft');
        break;
      }

      case 'tws-foundation': {
        // Flagship That Worship Sound (Peter James style):
        // Cascaded dual warm lowpass filters with slow breathing LFO + sub-warmth + octave shimmer
        const filter1 = this.ctx.createBiquadFilter();
        filter1.type = 'lowpass';
        filter1.frequency.setValueAtTime(720, now);
        filter1.Q.value = 1.6;

        const filter2 = this.ctx.createBiquadFilter();
        filter2.type = 'lowpass';
        filter2.frequency.setValueAtTime(950, now);
        filter2.Q.value = 1.0;

        const warmthEq = this.ctx.createBiquadFilter();
        warmthEq.type = 'peaking';
        warmthEq.frequency.value = 210;
        warmthEq.gain.value = 2.8;
        warmthEq.Q.value = 1.1;

        const filterLfo = this.ctx.createOscillator();
        filterLfo.type = 'sine';
        filterLfo.frequency.value = 0.055; // ~18-second slow breathing wave
        const filterLfoGain = this.ctx.createGain();
        filterLfoGain.gain.value = 280;
        filterLfo.connect(filterLfoGain);
        filterLfoGain.connect(filter1.frequency);
        filterLfoGain.connect(filter2.frequency);
        filterLfo.start(now);

        filter1.connect(filter2);
        filter2.connect(warmthEq);
        warmthEq.connect(voiceBus);
        nodesToClean.push(filter1, filter2, warmthEq, filterLfo, filterLfoGain);

        // Sub fundamental (Octave -1 triangle)
        const sub = this.ctx.createOscillator();
        sub.type = 'triangle';
        sub.frequency.value = baseFreq * 0.5;
        const subGain = this.ctx.createGain();
        subGain.gain.value = 0.42;
        sub.connect(subGain);
        subGain.connect(filter1);
        sub.start(now);
        nodesToClean.push(sub, subGain);

        // Warm saw 1 (-5 cents)
        const saw1 = this.ctx.createOscillator();
        saw1.type = 'sawtooth';
        saw1.frequency.value = baseFreq;
        saw1.detune.value = -5;
        const saw1Gain = this.ctx.createGain();
        saw1Gain.gain.value = 0.24;
        saw1.connect(saw1Gain);
        saw1Gain.connect(filter1);
        saw1.start(now);
        nodesToClean.push(saw1, saw1Gain);

        // Warm saw 2 (+5 cents)
        const saw2 = this.ctx.createOscillator();
        saw2.type = 'sawtooth';
        saw2.frequency.value = baseFreq;
        saw2.detune.value = 5;
        const saw2Gain = this.ctx.createGain();
        saw2Gain.gain.value = 0.24;
        saw2.connect(saw2Gain);
        saw2Gain.connect(filter1);
        saw2.start(now);
        nodesToClean.push(saw2, saw2Gain);

        // Perfect Fifth Saw (+7 semitones)
        const fifth = this.ctx.createOscillator();
        fifth.type = 'sawtooth';
        fifth.frequency.value = baseFreq * 1.498307;
        fifth.detune.value = 2;
        const fifthGain = this.ctx.createGain();
        fifthGain.gain.value = 0.18;
        fifth.connect(fifthGain);
        fifthGain.connect(filter1);
        fifth.start(now);
        nodesToClean.push(fifth, fifthGain);

        // High shimmer octave (+12 semitones, sine)
        const shimmer = this.ctx.createOscillator();
        shimmer.type = 'sine';
        shimmer.frequency.value = baseFreq * 2.0;
        shimmer.detune.value = 6;
        const shimmerGain = this.ctx.createGain();
        shimmerGain.gain.value = 0.16;
        shimmer.connect(shimmerGain);
        shimmerGain.connect(filter1);
        shimmer.start(now);
        nodesToClean.push(shimmer, shimmerGain);
        break;
      }

      case 'tws-celestial-cloud': {
        // Ethereal vocal cloud & crystalline octave shimmer
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 160;

        const airShelf = this.ctx.createBiquadFilter();
        airShelf.type = 'highshelf';
        airShelf.frequency.value = 5200;
        airShelf.gain.value = 4.0;

        hp.connect(airShelf);
        airShelf.connect(voiceBus);
        nodesToClean.push(hp, airShelf);

        // Vocal Formant Bandpass (formant ~780Hz)
        const formant = this.ctx.createBiquadFilter();
        formant.type = 'bandpass';
        formant.frequency.value = 780;
        formant.Q.value = 2.4;
        const formantGain = this.ctx.createGain();
        formantGain.gain.value = 0.28;
        formant.connect(formantGain);
        formantGain.connect(hp);
        nodesToClean.push(formant, formantGain);

        // Choir saw wave
        const choirSaw = this.ctx.createOscillator();
        choirSaw.type = 'sawtooth';
        choirSaw.frequency.value = baseFreq;
        choirSaw.connect(formant);
        choirSaw.start(now);
        nodesToClean.push(choirSaw);

        // Sub warmth
        const sub = this.ctx.createOscillator();
        sub.type = 'triangle';
        sub.frequency.value = baseFreq * 0.5;
        const subGain = this.ctx.createGain();
        subGain.gain.value = 0.32;
        sub.connect(subGain);
        subGain.connect(hp);
        sub.start(now);
        nodesToClean.push(sub, subGain);

        // Pure sine fundamental
        const sineFund = this.ctx.createOscillator();
        sineFund.type = 'sine';
        sineFund.frequency.value = baseFreq;
        const sineFundGain = this.ctx.createGain();
        sineFundGain.gain.value = 0.24;
        sineFund.connect(sineFundGain);
        sineFundGain.connect(hp);
        sineFund.start(now);
        nodesToClean.push(sineFund, sineFundGain);

        // High shimmer octave +1 & +2
        const oct1 = this.ctx.createOscillator();
        oct1.type = 'sine';
        oct1.frequency.value = baseFreq * 2.0;
        oct1.detune.value = 4;
        const oct1Gain = this.ctx.createGain();
        oct1Gain.gain.value = 0.18;
        oct1.connect(oct1Gain);
        oct1Gain.connect(hp);
        oct1.start(now);
        nodesToClean.push(oct1, oct1Gain);

        const oct2 = this.ctx.createOscillator();
        oct2.type = 'sine';
        oct2.frequency.value = baseFreq * 4.0;
        oct2.detune.value = 8;
        const oct2Gain = this.ctx.createGain();
        oct2Gain.gain.value = 0.12;
        oct2.connect(oct2Gain);
        oct2Gain.connect(hp);
        oct2.start(now);
        nodesToClean.push(oct2, oct2Gain);
        break;
      }

      case 'tws-analog-warmth': {
        // Vintage Prophet-5 / Juno-106 analog warmth:
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(520, now);
        filter.Q.value = 1.8;

        const warmth = this.ctx.createBiquadFilter();
        warmth.type = 'peaking';
        warmth.frequency.value = 140;
        warmth.gain.value = 3.5;
        warmth.Q.value = 0.9;

        filter.connect(warmth);
        warmth.connect(voiceBus);
        nodesToClean.push(filter, warmth);

        // Analog drift LFO
        const drift = this.ctx.createOscillator();
        drift.frequency.value = 0.06;
        const driftGain = this.ctx.createGain();
        driftGain.gain.value = 2.5; // 2.5 cents drift
        drift.connect(driftGain);
        drift.start(now);
        nodesToClean.push(drift, driftGain);

        // Sub fundamental (-1 octave)
        const sub = this.ctx.createOscillator();
        sub.type = 'triangle';
        sub.frequency.value = baseFreq * 0.5;
        const subGain = this.ctx.createGain();
        subGain.gain.value = 0.45;
        sub.connect(subGain);
        subGain.connect(filter);
        sub.start(now);
        nodesToClean.push(sub, subGain);

        // Detuned saws
        const sawL = this.ctx.createOscillator();
        sawL.type = 'sawtooth';
        sawL.frequency.value = baseFreq;
        sawL.detune.value = -7;
        driftGain.connect(sawL.detune);
        const sawLGain = this.ctx.createGain();
        sawLGain.gain.value = 0.26;
        sawL.connect(sawLGain);
        sawLGain.connect(filter);
        sawL.start(now);
        nodesToClean.push(sawL, sawLGain);

        const sawR = this.ctx.createOscillator();
        sawR.type = 'sawtooth';
        sawR.frequency.value = baseFreq;
        sawR.detune.value = 7;
        const sawRGain = this.ctx.createGain();
        sawRGain.gain.value = 0.26;
        sawR.connect(sawRGain);
        sawRGain.connect(filter);
        sawR.start(now);
        nodesToClean.push(sawR, sawRGain);

        // Triangle fundamental
        const tri = this.ctx.createOscillator();
        tri.type = 'triangle';
        tri.frequency.value = baseFreq;
        const triGain = this.ctx.createGain();
        triGain.gain.value = 0.28;
        tri.connect(triGain);
        triGain.connect(filter);
        tri.start(now);
        nodesToClean.push(tri, triGain);
        break;
      }

      case 'tws-deep-majesty': {
        // Cinematic low rumble + deep majestic ambient warmth
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(340, now);
        filter.Q.value = 2.8;

        const filterLfo = this.ctx.createOscillator();
        filterLfo.type = 'sine';
        filterLfo.frequency.value = 0.038;
        const filterLfoGain = this.ctx.createGain();
        filterLfoGain.gain.value = 160;
        filterLfo.connect(filterLfoGain);
        filterLfoGain.connect(filter.frequency);
        filterLfo.start(now);

        filter.connect(voiceBus);
        nodesToClean.push(filter, filterLfo, filterLfoGain);

        // Sub-sub sine (0.25x)
        const subSub = this.ctx.createOscillator();
        subSub.type = 'sine';
        subSub.frequency.value = baseFreq * 0.25;
        const subSubGain = this.ctx.createGain();
        subSubGain.gain.value = 0.46;
        subSub.connect(subSubGain);
        subSubGain.connect(filter);
        subSub.start(now);
        nodesToClean.push(subSub, subSubGain);

        // Sub triangle (0.5x)
        const sub = this.ctx.createOscillator();
        sub.type = 'triangle';
        sub.frequency.value = baseFreq * 0.5;
        const subGain = this.ctx.createGain();
        subGain.gain.value = 0.38;
        sub.connect(subGain);
        subGain.connect(filter);
        sub.start(now);
        nodesToClean.push(sub, subGain);

        // Dark saw
        const saw = this.ctx.createOscillator();
        saw.type = 'sawtooth';
        saw.frequency.value = baseFreq;
        saw.detune.value = -7;
        const sawGain = this.ctx.createGain();
        sawGain.gain.value = 0.22;
        saw.connect(sawGain);
        sawGain.connect(filter);
        saw.start(now);
        nodesToClean.push(saw, sawGain);

        // Fifth saw
        const fifth = this.ctx.createOscillator();
        fifth.type = 'sawtooth';
        fifth.frequency.value = baseFreq * 1.498307;
        const fifthGain = this.ctx.createGain();
        fifthGain.gain.value = 0.16;
        fifth.connect(fifthGain);
        fifthGain.connect(filter);
        fifth.start(now);
        nodesToClean.push(fifth, fifthGain);
        break;
      }

      case 'worship-lush': {
        // Hillsong/Bethel classic worship drone: Warm detuned 5th with slow breathing filter
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(950, now);
        filter.Q.value = 2.2;

        const filterLfo = this.ctx.createOscillator();
        filterLfo.type = 'sine';
        filterLfo.frequency.value = 0.07; // ~14s slow wave
        const filterLfoGain = this.ctx.createGain();
        filterLfoGain.gain.value = 380;
        filterLfo.connect(filterLfoGain);
        filterLfoGain.connect(filter.frequency);
        filterLfo.start(now);
        nodesToClean.push(filterLfo, filterLfoGain, filter);

        filter.connect(voiceBus);

        // Sub fundamental (Octave -1 triangle)
        const sub = this.ctx.createOscillator();
        sub.type = 'triangle';
        sub.frequency.value = baseFreq * 0.5;
        const subGain = this.ctx.createGain();
        subGain.gain.value = 0.38;
        sub.connect(subGain);
        subGain.connect(filter);
        sub.start(now);
        nodesToClean.push(sub, subGain);

        // Saw 1 (-6 cents)
        const saw1 = this.ctx.createOscillator();
        saw1.type = 'sawtooth';
        saw1.frequency.value = baseFreq;
        saw1.detune.value = -6;
        const saw1Gain = this.ctx.createGain();
        saw1Gain.gain.value = 0.22;
        saw1.connect(saw1Gain);
        saw1Gain.connect(filter);
        saw1.start(now);
        nodesToClean.push(saw1, saw1Gain);

        // Saw 2 (+6 cents)
        const saw2 = this.ctx.createOscillator();
        saw2.type = 'sawtooth';
        saw2.frequency.value = baseFreq;
        saw2.detune.value = 6;
        const saw2Gain = this.ctx.createGain();
        saw2Gain.gain.value = 0.22;
        saw2.connect(saw2Gain);
        saw2Gain.connect(filter);
        saw2.start(now);
        nodesToClean.push(saw2, saw2Gain);

        // Perfect Fifth Saw (+7 semitones)
        const fifth = this.ctx.createOscillator();
        fifth.type = 'sawtooth';
        fifth.frequency.value = baseFreq * 1.498307;
        fifth.detune.value = 2;
        const fifthGain = this.ctx.createGain();
        fifthGain.gain.value = 0.16;
        fifth.connect(fifthGain);
        fifthGain.connect(filter);
        fifth.start(now);
        nodesToClean.push(fifth, fifthGain);

        // High shimmer octave (+12 semitones)
        const shimmer = this.ctx.createOscillator();
        shimmer.type = 'sine';
        shimmer.frequency.value = baseFreq * 2.0;
        shimmer.detune.value = 8;
        const shimmerGain = this.ctx.createGain();
        shimmerGain.gain.value = 0.14;
        shimmer.connect(shimmerGain);
        shimmerGain.connect(filter);
        shimmer.start(now);
        nodesToClean.push(shimmer, shimmerGain);
        break;
      }

      case 'warm-analog': {
        // Prophet/Juno warm analog synthesis: Thick sawtooth + dual triangles + analog warmth
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(480, now);
        filter.Q.value = 1.2;

        const warmthEq = this.ctx.createBiquadFilter();
        warmthEq.type = 'peaking';
        warmthEq.frequency.value = 160;
        warmthEq.gain.value = 3.0;
        warmthEq.Q.value = 1.0;

        filter.connect(warmthEq);
        warmthEq.connect(voiceBus);
        nodesToClean.push(filter, warmthEq);

        // Subtle analog pitch drift LFO
        const driftLfo = this.ctx.createOscillator();
        driftLfo.frequency.value = 0.04;
        const driftGain = this.ctx.createGain();
        driftGain.gain.value = 2.0; // 2 cents drift
        driftLfo.connect(driftGain);
        driftLfo.start(now);
        nodesToClean.push(driftLfo, driftGain);

        // Sub bass triangle (-1 octave)
        const sub = this.ctx.createOscillator();
        sub.type = 'triangle';
        sub.frequency.value = baseFreq * 0.5;
        const subGain = this.ctx.createGain();
        subGain.gain.value = 0.45;
        sub.connect(subGain);
        subGain.connect(filter);
        sub.start(now);
        nodesToClean.push(sub, subGain);

        // Warm saw fundamental (-5 cents + drift)
        const saw = this.ctx.createOscillator();
        saw.type = 'sawtooth';
        saw.frequency.value = baseFreq;
        saw.detune.value = -5;
        driftGain.connect(saw.detune);
        const sawGain = this.ctx.createGain();
        sawGain.gain.value = 0.26;
        saw.connect(sawGain);
        sawGain.connect(filter);
        saw.start(now);
        nodesToClean.push(saw, sawGain);

        // Warm triangle fundamental (+4 cents)
        const tri = this.ctx.createOscillator();
        tri.type = 'triangle';
        tri.frequency.value = baseFreq;
        tri.detune.value = 4;
        const triGain = this.ctx.createGain();
        triGain.gain.value = 0.28;
        tri.connect(triGain);
        triGain.connect(filter);
        tri.start(now);
        nodesToClean.push(tri, triGain);

        // Octave up triangle (soft warmth)
        const triOct = this.ctx.createOscillator();
        triOct.type = 'triangle';
        triOct.frequency.value = baseFreq * 2.0;
        triOct.detune.value = -3;
        const triOctGain = this.ctx.createGain();
        triOctGain.gain.value = 0.14;
        triOct.connect(triOctGain);
        triOctGain.connect(filter);
        triOct.start(now);
        nodesToClean.push(triOct, triOctGain);
        break;
      }

      case 'celestial-shimmer': {
        // High crystalline harmonics with gentle shimmer tremolo
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 220;

        const sparkleEq = this.ctx.createBiquadFilter();
        sparkleEq.type = 'highshelf';
        sparkleEq.frequency.value = 4200;
        sparkleEq.gain.value = 4.0;

        hp.connect(sparkleEq);
        sparkleEq.connect(voiceBus);
        nodesToClean.push(hp, sparkleEq);

        // Fundamental sine
        const osc1 = this.ctx.createOscillator();
        osc1.type = 'sine';
        osc1.frequency.value = baseFreq;
        const osc1Gain = this.ctx.createGain();
        osc1Gain.gain.value = 0.25;
        osc1.connect(osc1Gain);
        osc1Gain.connect(hp);
        osc1.start(now);
        nodesToClean.push(osc1, osc1Gain);

        // Fifth sine (+7 semitones)
        const osc5 = this.ctx.createOscillator();
        osc5.type = 'sine';
        osc5.frequency.value = baseFreq * 1.498307;
        const osc5Gain = this.ctx.createGain();
        osc5Gain.gain.value = 0.20;
        osc5.connect(osc5Gain);
        osc5Gain.connect(hp);
        osc5.start(now);
        nodesToClean.push(osc5, osc5Gain);

        // Octave +1 sine
        const oscOct1 = this.ctx.createOscillator();
        oscOct1.type = 'sine';
        oscOct1.frequency.value = baseFreq * 2.0;
        oscOct1.detune.value = 4;
        const oscOct1Gain = this.ctx.createGain();
        oscOct1Gain.gain.value = 0.22;
        oscOct1.connect(oscOct1Gain);
        oscOct1Gain.connect(hp);
        oscOct1.start(now);
        nodesToClean.push(oscOct1, oscOct1Gain);

        // Octave +1 fifth (+19 semitones)
        const oscOct5 = this.ctx.createOscillator();
        oscOct5.type = 'sine';
        oscOct5.frequency.value = baseFreq * 2.996614;
        const oscOct5Gain = this.ctx.createGain();
        oscOct5Gain.gain.value = 0.16;
        oscOct5.connect(oscOct5Gain);
        oscOct5Gain.connect(hp);
        oscOct5.start(now);
        nodesToClean.push(oscOct5, oscOct5Gain);

        // Double Octave +2 with shimmering tremolo LFO
        const oscOct2 = this.ctx.createOscillator();
        oscOct2.type = 'sine';
        oscOct2.frequency.value = baseFreq * 4.0;
        oscOct2.detune.value = 7;

        const shimmerTremolo = this.ctx.createGain();
        shimmerTremolo.gain.value = 0.18;

        const tremoloLfo = this.ctx.createOscillator();
        tremoloLfo.type = 'sine';
        tremoloLfo.frequency.value = 2.2; // 2.2Hz gentle shimmer sparkle
        const tremoloDepth = this.ctx.createGain();
        tremoloDepth.gain.value = 0.08;
        tremoloLfo.connect(tremoloDepth);
        tremoloDepth.connect(shimmerTremolo.gain);
        tremoloLfo.start(now);

        oscOct2.connect(shimmerTremolo);
        shimmerTremolo.connect(hp);
        oscOct2.start(now);
        nodesToClean.push(oscOct2, shimmerTremolo, tremoloLfo, tremoloDepth);
        break;
      }

      case 'deep-atmosphere': {
        // Ultra-low cinematic rumble + dark sweeping filter
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(280, now);
        filter.Q.value = 3.6;

        const filterLfo = this.ctx.createOscillator();
        filterLfo.type = 'sine';
        filterLfo.frequency.value = 0.035; // ~28-second deep breathing sweep
        const filterLfoGain = this.ctx.createGain();
        filterLfoGain.gain.value = 130;
        filterLfo.connect(filterLfoGain);
        filterLfoGain.connect(filter.frequency);
        filterLfo.start(now);

        filter.connect(voiceBus);
        nodesToClean.push(filter, filterLfo, filterLfoGain);

        // Ultra Sub fundamental (Octave -2 sine = 32Hz - 60Hz)
        const subSub = this.ctx.createOscillator();
        subSub.type = 'sine';
        subSub.frequency.value = baseFreq * 0.25;
        const subSubGain = this.ctx.createGain();
        subSubGain.gain.value = 0.45;
        subSub.connect(subSubGain);
        subSubGain.connect(filter);
        subSub.start(now);
        nodesToClean.push(subSub, subSubGain);

        // Sub triangle (Octave -1)
        const sub = this.ctx.createOscillator();
        sub.type = 'triangle';
        sub.frequency.value = baseFreq * 0.5;
        const subGain = this.ctx.createGain();
        subGain.gain.value = 0.35;
        sub.connect(subGain);
        subGain.connect(filter);
        sub.start(now);
        nodesToClean.push(sub, subGain);

        // Dark saw (-8 cents)
        const saw = this.ctx.createOscillator();
        saw.type = 'sawtooth';
        saw.frequency.value = baseFreq;
        saw.detune.value = -8;
        const sawGain = this.ctx.createGain();
        sawGain.gain.value = 0.18;
        saw.connect(sawGain);
        sawGain.connect(filter);
        saw.start(now);
        nodesToClean.push(saw, sawGain);

        // Dark fifth saw
        const fifth = this.ctx.createOscillator();
        fifth.type = 'sawtooth';
        fifth.frequency.value = baseFreq * 1.498307;
        const fifthGain = this.ctx.createGain();
        fifthGain.gain.value = 0.14;
        fifth.connect(fifthGain);
        fifthGain.connect(filter);
        fifth.start(now);
        nodesToClean.push(fifth, fifthGain);
        break;
      }

      case 'ethereal-choir': {
        // Dual vocal formants (F1 ~ 680Hz "aah", F2 ~ 2180Hz open vocal resonance) + vibrato
        const choirBus = this.ctx.createGain();

        // Human pitch vibrato LFO
        const vibratoLfo = this.ctx.createOscillator();
        vibratoLfo.frequency.value = 4.5; // Natural human choral vibrato rate
        const vibratoDepth = this.ctx.createGain();
        vibratoDepth.gain.value = 3.5; // 3.5 cents gentle pitch sway
        vibratoLfo.connect(vibratoDepth);
        vibratoLfo.start(now);
        nodesToClean.push(vibratoLfo, vibratoDepth, choirBus);

        // Vocal saw 1 (-5 cents)
        const saw1 = this.ctx.createOscillator();
        saw1.type = 'sawtooth';
        saw1.frequency.value = baseFreq;
        saw1.detune.value = -5;
        vibratoDepth.connect(saw1.detune);
        const saw1Gain = this.ctx.createGain();
        saw1Gain.gain.value = 0.25;
        saw1.connect(saw1Gain);
        saw1Gain.connect(choirBus);
        saw1.start(now);
        nodesToClean.push(saw1, saw1Gain);

        // Vocal saw 2 (+5 cents)
        const saw2 = this.ctx.createOscillator();
        saw2.type = 'sawtooth';
        saw2.frequency.value = baseFreq;
        saw2.detune.value = 5;
        vibratoDepth.connect(saw2.detune);
        const saw2Gain = this.ctx.createGain();
        saw2Gain.gain.value = 0.25;
        saw2.connect(saw2Gain);
        saw2Gain.connect(choirBus);
        saw2.start(now);
        nodesToClean.push(saw2, saw2Gain);

        // Vocal fifth saw
        const fifth = this.ctx.createOscillator();
        fifth.type = 'sawtooth';
        fifth.frequency.value = baseFreq * 1.498307;
        vibratoDepth.connect(fifth.detune);
        const fifthGain = this.ctx.createGain();
        fifthGain.gain.value = 0.18;
        fifth.connect(fifthGain);
        fifthGain.connect(choirBus);
        fifth.start(now);
        nodesToClean.push(fifth, fifthGain);

        // Sub fundamental warmth
        const sub = this.ctx.createOscillator();
        sub.type = 'triangle';
        sub.frequency.value = baseFreq * 0.5;
        const subGain = this.ctx.createGain();
        subGain.gain.value = 0.28;
        sub.connect(subGain);
        subGain.connect(choirBus);
        sub.start(now);
        nodesToClean.push(sub, subGain);

        // Formant 1: 680Hz vocal chest/throat resonance
        const formant1 = this.ctx.createBiquadFilter();
        formant1.type = 'bandpass';
        formant1.frequency.value = 680;
        formant1.Q.value = 3.2;
        const formant1Gain = this.ctx.createGain();
        formant1Gain.gain.value = 0.38;
        choirBus.connect(formant1);
        formant1.connect(formant1Gain);
        formant1Gain.connect(voiceBus);
        nodesToClean.push(formant1, formant1Gain);

        // Formant 2: 2180Hz open vowel sheen
        const formant2 = this.ctx.createBiquadFilter();
        formant2.type = 'bandpass';
        formant2.frequency.value = 2180;
        formant2.Q.value = 3.8;
        const formant2Gain = this.ctx.createGain();
        formant2Gain.gain.value = 0.26;
        choirBus.connect(formant2);
        formant2.connect(formant2Gain);
        formant2Gain.connect(voiceBus);
        nodesToClean.push(formant2, formant2Gain);
        break;
      }

      case 'crystal-bells': {
        // Pure FM (Frequency Modulation) glass chimes & glistening bells
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 2600;
        bp.Q.value = 1.4;
        bp.connect(voiceBus);
        nodesToClean.push(bp);

        // Warm sub fundamental sine
        const sub = this.ctx.createOscillator();
        sub.type = 'sine';
        sub.frequency.value = baseFreq * 0.5;
        const subGain = this.ctx.createGain();
        subGain.gain.value = 0.32;
        sub.connect(subGain);
        subGain.connect(voiceBus);
        sub.start(now);
        nodesToClean.push(sub, subGain);

        // FM Chime Pair 1 (Carrier: 2x freq, Modulator: 7x freq = 3.5:1 ratio)
        const carrier1 = this.ctx.createOscillator();
        carrier1.type = 'sine';
        carrier1.frequency.value = baseFreq * 2.0;

        const mod1 = this.ctx.createOscillator();
        mod1.type = 'sine';
        mod1.frequency.value = baseFreq * 7.0;
        const mod1Gain = this.ctx.createGain();
        mod1Gain.gain.value = 240;
        mod1.connect(mod1Gain);
        mod1Gain.connect(carrier1.frequency);

        const carrier1Gain = this.ctx.createGain();
        carrier1Gain.gain.value = 0.24;
        carrier1.connect(carrier1Gain);
        carrier1Gain.connect(bp);
        carrier1Gain.connect(voiceBus);

        mod1.start(now);
        carrier1.start(now);
        nodesToClean.push(carrier1, mod1, mod1Gain, carrier1Gain);

        // FM Chime Pair 2 (Carrier: 1x freq, Modulator: 2.76x freq)
        const carrier2 = this.ctx.createOscillator();
        carrier2.type = 'sine';
        carrier2.frequency.value = baseFreq;

        const mod2 = this.ctx.createOscillator();
        mod2.type = 'sine';
        mod2.frequency.value = baseFreq * 2.76;
        const mod2Gain = this.ctx.createGain();
        mod2Gain.gain.value = 160;
        mod2.connect(mod2Gain);
        mod2Gain.connect(carrier2.frequency);

        const carrier2Gain = this.ctx.createGain();
        carrier2Gain.gain.value = 0.22;
        carrier2.connect(carrier2Gain);
        carrier2Gain.connect(voiceBus);

        mod2.start(now);
        carrier2.start(now);
        nodesToClean.push(carrier2, mod2, mod2Gain, carrier2Gain);

        // High shimmer sine (Octave +2)
        const highSparkle = this.ctx.createOscillator();
        highSparkle.type = 'sine';
        highSparkle.frequency.value = baseFreq * 4.0;
        highSparkle.detune.value = 6;
        const highSparkleGain = this.ctx.createGain();
        highSparkleGain.gain.value = 0.15;
        highSparkle.connect(highSparkleGain);
        highSparkleGain.connect(bp);
        highSparkle.start(now);
        nodesToClean.push(highSparkle, highSparkleGain);
        break;
      }

      case 'dark-matter': {
        // Mysterious cinematic suspense drone: Detuned flat-5th (tritone) + cosmic noise atmosphere
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(500, now);
        filter.Q.value = 2.8;
        filter.connect(voiceBus);
        nodesToClean.push(filter);

        // Deep sub fundamental
        const sub = this.ctx.createOscillator();
        sub.type = 'triangle';
        sub.frequency.value = baseFreq * 0.5;
        const subGain = this.ctx.createGain();
        subGain.gain.value = 0.36;
        sub.connect(subGain);
        subGain.connect(filter);
        sub.start(now);
        nodesToClean.push(sub, subGain);

        // Dark saw (-9 cents)
        const saw = this.ctx.createOscillator();
        saw.type = 'sawtooth';
        saw.frequency.value = baseFreq;
        saw.detune.value = -9;
        const sawGain = this.ctx.createGain();
        sawGain.gain.value = 0.24;
        saw.connect(sawGain);
        sawGain.connect(filter);
        saw.start(now);
        nodesToClean.push(saw, sawGain);

        // Tritone / Diminished 5th (ratio ~1.41421356, creates haunting cinematic mood)
        const tritone = this.ctx.createOscillator();
        tritone.type = 'sawtooth';
        tritone.frequency.value = baseFreq * 1.41421356;
        tritone.detune.value = 3;
        const tritoneGain = this.ctx.createGain();
        tritoneGain.gain.value = 0.18;
        tritone.connect(tritoneGain);
        tritoneGain.connect(filter);
        tritone.start(now);
        nodesToClean.push(tritone, tritoneGain);

        // Filtered cosmic noise atmosphere
        const noiseBuf = this.getOrCreateNoiseBuffer();
        if (noiseBuf) {
          const noiseSrc = this.ctx.createBufferSource();
          noiseSrc.buffer = noiseBuf;
          noiseSrc.loop = true;

          const noiseFilter = this.ctx.createBiquadFilter();
          noiseFilter.type = 'bandpass';
          noiseFilter.frequency.value = 520;
          noiseFilter.Q.value = 4.5;

          const noiseGain = this.ctx.createGain();
          noiseGain.gain.value = 0.09;

          noiseSrc.connect(noiseFilter);
          noiseFilter.connect(noiseGain);
          noiseGain.connect(voiceBus);
          noiseSrc.start(now);
          nodesToClean.push(noiseSrc, noiseFilter, noiseGain);
        }
        break;
      }

      case 'lofi-tape': {
        // Vintage cassette tape drone: Wow & flutter pitch warble + tape bandwidth warmth
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 85;

        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 3300; // Classic cassette top-end roll-off

        hp.connect(lp);
        lp.connect(voiceBus);
        nodesToClean.push(hp, lp);

        // Dual wow & flutter modulation LFOs
        const wowLfo = this.ctx.createOscillator();
        wowLfo.frequency.value = 0.32; // Slow tape capstan wow
        const wowGain = this.ctx.createGain();
        wowGain.gain.value = 6.0; // 6 cents pitch sway
        wowLfo.connect(wowGain);
        wowLfo.start(now);

        const flutterLfo = this.ctx.createOscillator();
        flutterLfo.frequency.value = 3.8; // Fast tape flutter
        const flutterGain = this.ctx.createGain();
        flutterGain.gain.value = 2.5; // 2.5 cents flutter
        flutterLfo.connect(flutterGain);
        flutterLfo.start(now);

        nodesToClean.push(wowLfo, wowGain, flutterLfo, flutterGain);

        // Sub fundamental warmth
        const sub = this.ctx.createOscillator();
        sub.type = 'triangle';
        sub.frequency.value = baseFreq * 0.5;
        const subGain = this.ctx.createGain();
        subGain.gain.value = 0.35;
        sub.connect(subGain);
        subGain.connect(hp);
        sub.start(now);
        nodesToClean.push(sub, subGain);

        // Tape saw oscillator
        const saw = this.ctx.createOscillator();
        saw.type = 'sawtooth';
        saw.frequency.value = baseFreq;
        saw.detune.value = -3;
        wowGain.connect(saw.detune);
        flutterGain.connect(saw.detune);
        const sawGain = this.ctx.createGain();
        sawGain.gain.value = 0.24;
        saw.connect(sawGain);
        sawGain.connect(hp);
        saw.start(now);
        nodesToClean.push(saw, sawGain);

        // Tape triangle oscillator
        const tri = this.ctx.createOscillator();
        tri.type = 'triangle';
        tri.frequency.value = baseFreq;
        tri.detune.value = 4;
        wowGain.connect(tri.detune);
        flutterGain.connect(tri.detune);
        const triGain = this.ctx.createGain();
        triGain.gain.value = 0.24;
        tri.connect(triGain);
        triGain.connect(hp);
        tri.start(now);
        nodesToClean.push(tri, triGain);

        // Subtle analog tape floor air
        const noiseBuf = this.getOrCreateNoiseBuffer();
        if (noiseBuf) {
          const hissSrc = this.ctx.createBufferSource();
          hissSrc.buffer = noiseBuf;
          hissSrc.loop = true;

          const hissHp = this.ctx.createBiquadFilter();
          hissHp.type = 'highpass';
          hissHp.frequency.value = 3200;

          const hissGain = this.ctx.createGain();
          hissGain.gain.value = 0.035;

          hissSrc.connect(hissHp);
          hissHp.connect(hissGain);
          hissGain.connect(lp);
          hissSrc.start(now);
          nodesToClean.push(hissSrc, hissHp, hissGain);
        }
        break;
      }
    }

    const voiceObj: ActiveVoice = {
      gainNode: voiceGain,
      nodes: nodesToClean,
      stop: (fade: number = 2.0) => {
        if (!this.ctx) return;
        const stopNow = this.ctx.currentTime;
        voiceGain.gain.cancelScheduledValues(stopNow);
        voiceGain.gain.setValueAtTime(voiceGain.gain.value, stopNow);
        voiceGain.gain.exponentialRampToValueAtTime(0.001, stopNow + fade);
        voiceGain.gain.linearRampToValueAtTime(0, stopNow + fade + 0.1);

        setTimeout(() => {
          for (const n of nodesToClean) {
            try {
              if ('stop' in n && typeof (n as any).stop === 'function') (n as any).stop();
              if ('disconnect' in n && typeof (n as any).disconnect === 'function') (n as AudioNode).disconnect();
            } catch {}
          }
          try {
            voiceGain.disconnect();
          } catch {}
        }, (fade + 0.2) * 1000);
      },
    };

    this.activeVoices.push(voiceObj);
  }
}

export const droneEngine = new AmbientDroneEngine();
