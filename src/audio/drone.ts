// ─── Ambient Continuous Drone Pad Engine for Live Performance ────────
// Generates continuous, seamless, warm atmospheric worship drones.
// Independent of multi-patch changes and layer volume faders.

export type DroneKey = 'C' | 'C#' | 'D' | 'Eb' | 'E' | 'F' | 'F#' | 'G' | 'Ab' | 'A' | 'Bb' | 'B';
export type DroneSoundType = 'worship-lush' | 'warm-analog' | 'celestial-shimmer' | 'deep-atmosphere' | 'ethereal-choir' | 'crystal-bells' | 'dark-matter' | 'lofi-tape';

export interface DroneSoundOption {
  id: DroneSoundType;
  name: string;
  desc: string;
}

export const DRONE_SOUND_OPTIONS: DroneSoundOption[] = [
  { id: 'worship-lush', name: 'Worship Lush', desc: 'Warm 5th drone with slow sweeping filter' },
  { id: 'warm-analog', name: 'Warm Analog', desc: 'Thick analog sawtooth + sub fundamental' },
  { id: 'celestial-shimmer', name: 'Celestial Shimmer', desc: 'Airy octave shimmer with gentle sparkle' },
  { id: 'deep-atmosphere', name: 'Deep Atmosphere', desc: 'Low cinematic rumble with spacious resonance' },
  { id: 'ethereal-choir', name: 'Ethereal Choir', desc: 'Vocal-like formants with heavy reverb' },
  { id: 'crystal-bells', name: 'Crystal Bells', desc: 'High FM bells with long decay' },
  { id: 'dark-matter', name: 'Dark Matter', desc: 'Unstable detuned drone with noise' },
  { id: 'lofi-tape', name: 'LoFi Tape', desc: 'Wow and flutter with saturated warmth' },
];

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
  private activeVoices: ActiveVoice[] = [];

  private _isPlaying = false;
  private _currentKey: DroneKey = 'C';
  private _soundType: DroneSoundType = 'worship-lush';
  private _volume = 75; // 0 - 127

  private onStateChangeCb?: (isPlaying: boolean, key: DroneKey, volume: number) => void;

  init(ctx: AudioContext, destination: GainNode) {
    this.ctx = ctx;
    this.masterOutput = destination;

    this.mainDroneGain = this.ctx.createGain();
    this.mainDroneGain.gain.setValueAtTime(this.calcGain(this._volume), this.ctx.currentTime);
    this.mainDroneGain.connect(this.masterOutput);
  }

  setOnStateChange(cb: (isPlaying: boolean, key: DroneKey, volume: number) => void) {
    this.onStateChangeCb = cb;
  }

  private notify() {
    this.onStateChangeCb?.(this._isPlaying, this._currentKey, this._volume);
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
    return norm * norm * 0.45;
  }

  setVolume(vol: number) {
    this._volume = vol;
    if (this.ctx && this.mainDroneGain) {
      const targetGain = this.calcGain(vol);
      this.mainDroneGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.05);
    }
    this.notify();
  }

  setSoundType(sound: DroneSoundType) {
    if (this._soundType === sound) return;
    this._soundType = sound;
    if (this._isPlaying) {
      // Smoothly crossfade to new sound texture
      this.startVoice(this._currentKey, 1.8);
    }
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
    this.startVoice(key, 1.5);
    this.notify();
  }

  stop(fadeSec: number = 2.0) {
    this._isPlaying = false;
    for (const voice of this.activeVoices) {
      voice.stop(fadeSec);
    }
    this.activeVoices = [];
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
    voiceGain.connect(this.mainDroneGain);

    const nodesToClean: (AudioNode | { stop: () => void })[] = [];

    // Filter setup with slow breathing LFO
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    if (['celestial-shimmer', 'ethereal-choir', 'crystal-bells'].includes(this._soundType)) {
      filter.frequency.setValueAtTime(1800, now);
      filter.Q.value = 1.5;
    } else if (['deep-atmosphere', 'dark-matter'].includes(this._soundType)) {
      filter.frequency.setValueAtTime(600, now);
      filter.Q.value = 3.5;
    } else {
      filter.frequency.setValueAtTime(950, now);
      filter.Q.value = 2.5;
    }

    // Filter LFO for organic gentle movement
    const filterLfo = this.ctx.createOscillator();
    filterLfo.type = 'sine';
    filterLfo.frequency.value = 0.08; // ~12 second slow wave
    const filterLfoGain = this.ctx.createGain();
    filterLfoGain.gain.value = this._soundType === 'deep-atmosphere' ? 250 : 450;
    filterLfo.connect(filterLfoGain);
    filterLfoGain.connect(filter.frequency);
    filterLfo.start(now);
    nodesToClean.push(filterLfo);

    filter.connect(voiceGain);

    // Generate harmonic layers:
    // 1. Sub fundamental (Octave -1)
    const subOsc = this.ctx.createOscillator();
    subOsc.type = 'triangle';
    subOsc.frequency.value = baseFreq * 0.5;
    const subGain = this.ctx.createGain();
    subGain.gain.value = 0.4;
    subOsc.connect(subGain);
    subGain.connect(filter);
    subOsc.start(now);
    nodesToClean.push(subOsc);

    // 2. Fundamental detuned saw 1 (-6 cents)
    const saw1 = this.ctx.createOscillator();
    saw1.type = 'sawtooth';
    saw1.frequency.value = baseFreq;
    saw1.detune.value = -6;
    const saw1Gain = this.ctx.createGain();
    saw1Gain.gain.value = 0.25;
    saw1.connect(saw1Gain);
    saw1Gain.connect(filter);
    saw1.start(now);
    nodesToClean.push(saw1);

    // 3. Fundamental detuned saw 2 (+6 cents)
    const saw2 = this.ctx.createOscillator();
    saw2.type = 'sawtooth';
    saw2.frequency.value = baseFreq;
    saw2.detune.value = 6;
    const saw2Gain = this.ctx.createGain();
    saw2Gain.gain.value = 0.25;
    saw2.connect(saw2Gain);
    saw2Gain.connect(filter);
    saw2.start(now);
    nodesToClean.push(saw2);

    // 4. Perfect Fifth Interval (+7 semitones = 1.498307 ratio)
    const fifthOsc = this.ctx.createOscillator();
    fifthOsc.type = this._soundType === 'warm-analog' ? 'sine' : 'sawtooth';
    fifthOsc.frequency.value = baseFreq * 1.498307;
    fifthOsc.detune.value = 3;
    const fifthGain = this.ctx.createGain();
    fifthGain.gain.value = 0.18;
    fifthOsc.connect(fifthGain);
    fifthGain.connect(filter);
    fifthOsc.start(now);
    nodesToClean.push(fifthOsc);

    // 5. Higher octave air shimmer (Octave +1, +12 semitones)
    if (this._soundType === 'celestial-shimmer' || this._soundType === 'worship-lush') {
      const highOsc = this.ctx.createOscillator();
      highOsc.type = 'sine';
      highOsc.frequency.value = baseFreq * 2.0;
      highOsc.detune.value = 8;
      const highGain = this.ctx.createGain();
      highGain.gain.value = 0.15;
      highOsc.connect(highGain);
      highGain.connect(filter);
      highOsc.start(now);
      nodesToClean.push(highOsc);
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
              if ('stop' in n && typeof n.stop === 'function') n.stop();
              if ('disconnect' in n && typeof n.disconnect === 'function') (n as AudioNode).disconnect();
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
