import { engine } from './engine';

export type ArpPattern = 'UP' | 'DOWN' | 'UP_DOWN' | 'RANDOM' | 'CHORD_PULSE';
export type ArpRate = '1/8' | '1/16' | '1/8T' | '1/16T';

export interface ArpConfig {
  enabled: boolean;
  bpm: number;
  rate: ArpRate;
  pattern: ArpPattern;
  octaves: number; // 1, 2, 3
  gate: number; // 0.1 to 0.9
  latch: boolean;
}

class ArpeggiatorEngine {
  private config: ArpConfig = {
    enabled: false,
    bpm: 120,
    rate: '1/16',
    pattern: 'UP',
    octaves: 2,
    gate: 0.6,
    latch: false,
  };

  private heldNotes: number[] = [];
  private latchedNotes: number[] = [];
  private stepIndex = 0;
  private timerId: number | null = null;
  private currentPlayingMidi: number[] = [];
  private listeners: Set<(config: ArpConfig) => void> = new Set();

  get isEnabled(): boolean {
    return this.config.enabled;
  }

  get state(): ArpConfig {
    return { ...this.config };
  }

  subscribe(listener: (config: ArpConfig) => void): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    for (const l of this.listeners) {
      l(this.state);
    }
  }

  toggle(): boolean {
    this.config.enabled = !this.config.enabled;
    if (!this.config.enabled) {
      this.stop();
    } else if (this.heldNotes.length > 0 || this.latchedNotes.length > 0) {
      this.start();
    }
    this.notify();
    return this.config.enabled;
  }

  setEnabled(enabled: boolean) {
    this.config.enabled = enabled;
    if (!enabled) this.stop();
    else if (this.heldNotes.length > 0) this.start();
    this.notify();
  }

  setBpm(bpm: number) {
    this.config.bpm = Math.max(50, Math.min(240, bpm));
    this.notify();
    if (this.timerId !== null) {
      this.restart();
    }
  }

  setRate(rate: ArpRate) {
    this.config.rate = rate;
    this.notify();
    if (this.timerId !== null) {
      this.restart();
    }
  }

  setPattern(pattern: ArpPattern) {
    this.config.pattern = pattern;
    this.stepIndex = 0;
    this.notify();
  }

  setOctaves(octaves: number) {
    this.config.octaves = Math.max(1, Math.min(3, octaves));
    this.notify();
  }

  setLatch(latch: boolean) {
    this.config.latch = latch;
    if (!latch && this.heldNotes.length === 0) {
      this.latchedNotes = [];
      this.stop();
    }
    this.notify();
  }

  private noteVelocities: Map<number, number> = new Map();

  handleNoteOn(midi: number, velocity: number = 100): boolean {
    this.noteVelocities.set(midi, velocity);
    if (!this.heldNotes.includes(midi)) {
      this.heldNotes.push(midi);
      this.heldNotes.sort((a, b) => a - b);
    }

    if (this.config.latch) {
      this.latchedNotes = [...this.heldNotes];
    }

    if (this.config.enabled) {
      if (this.timerId === null) {
        this.stepIndex = 0;
        this.start();
      }
      return true; // Note was consumed by Arp
    }
    return false;
  }

  handleNoteOff(midi: number): boolean {
    this.heldNotes = this.heldNotes.filter((n) => n !== midi);

    if (this.config.enabled) {
      if (this.heldNotes.length === 0 && !this.config.latch) {
        this.stop();
      }
      return true; // Handled by Arp
    }
    return false;
  }

  private getIntervalMs(): number {
    const beatMs = (60 / this.config.bpm) * 1000;
    switch (this.config.rate) {
      case '1/8':
        return beatMs / 2;
      case '1/16':
        return beatMs / 4;
      case '1/8T':
        return beatMs / 3;
      case '1/16T':
        return beatMs / 6;
      default:
        return beatMs / 4;
    }
  }

  private buildNoteSequence(): number[] {
    const baseNotes = this.heldNotes.length > 0 ? this.heldNotes : this.latchedNotes;
    if (baseNotes.length === 0) return [];

    const fullSequence: number[] = [];
    for (let o = 0; o < this.config.octaves; o++) {
      for (const n of baseNotes) {
        fullSequence.push(n + o * 12);
      }
    }

    return fullSequence;
  }

  private start() {
    if (this.timerId !== null) return;
    this.step();
    const interval = this.getIntervalMs();
    this.timerId = window.setInterval(() => this.step(), interval);
  }

  private stop() {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    // Release any lingering notes
    for (const midi of this.currentPlayingMidi) {
      engine.noteOff(midi);
    }
    this.currentPlayingMidi = [];
    this.stepIndex = 0;
  }

  panic() {
    this.heldNotes = [];
    this.latchedNotes = [];
    this.stop();
    this.notify();
  }

  private restart() {
    this.stop();
    if (this.heldNotes.length > 0 || (this.config.latch && this.latchedNotes.length > 0)) {
      this.start();
    }
  }

  private step() {
    const notes = this.buildNoteSequence();
    if (notes.length === 0) {
      this.stop();
      return;
    }

    // Stop previous step notes
    for (const m of this.currentPlayingMidi) {
      engine.noteOff(m);
    }
    this.currentPlayingMidi = [];

    let targetNotes: number[] = [];

    switch (this.config.pattern) {
      case 'UP': {
        const idx = this.stepIndex % notes.length;
        targetNotes = [notes[idx]];
        this.stepIndex++;
        break;
      }
      case 'DOWN': {
        const rev = [...notes].reverse();
        const idx = this.stepIndex % rev.length;
        targetNotes = [rev[idx]];
        this.stepIndex++;
        break;
      }
      case 'UP_DOWN': {
        const cycleLen = notes.length > 1 ? notes.length * 2 - 2 : 1;
        const pos = this.stepIndex % cycleLen;
        const idx = pos < notes.length ? pos : cycleLen - pos;
        targetNotes = [notes[idx]];
        this.stepIndex++;
        break;
      }
      case 'RANDOM': {
        const randIdx = Math.floor(Math.random() * notes.length);
        targetNotes = [notes[randIdx]];
        break;
      }
      case 'CHORD_PULSE': {
        targetNotes = [...notes];
        break;
      }
    }

    // Trigger target notes
    const gateMs = this.getIntervalMs() * this.config.gate;
    for (const m of targetNotes) {
      engine.noteOn(m, 105);
      this.currentPlayingMidi.push(m);
    }

    // Schedule note off
    setTimeout(() => {
      for (const m of targetNotes) {
        engine.noteOff(m);
      }
    }, gateMs);
  }
}

export const arpeggiator = new ArpeggiatorEngine();
engine.registerPanicHandler(() => arpeggiator.panic());
