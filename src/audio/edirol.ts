import { Soundfont, type Smplr } from 'smplr';
import { engine } from './engine';

export interface EdirolSlot {
  id: number; // 1 to 8
  name: string;
  instrumentKey: string;
  category: 'Strings' | 'Brass' | 'Woodwinds' | 'Keys & Mallets' | 'Choir & Perc';
  color: string;
  volume: number; // 0-127
  pan: number; // -1 to 1
  reverbSend: number; // 0-1
  octaveShift: number; // -2 to +2
  muted: boolean;
  solo: boolean;
  active: boolean;
  loaded: boolean;
}

export interface EdirolPreset {
  id: string;
  name: string;
  description: string;
  slots: Partial<EdirolSlot>[];
}

export const EDIROL_CATALOG = [
  // Strings
  { key: 'string_ensemble_1', name: 'Full Strings Ensemble', category: 'Strings', color: '#ff3d71' },
  { key: 'violin', name: 'Solo Concert Violin', category: 'Strings', color: '#ff5252' },
  { key: 'cello', name: 'Marcato Section Cello', category: 'Strings', color: '#e040fb' },
  { key: 'contrabass', name: 'Contrabass Legato', category: 'Strings', color: '#7c4dff' },
  { key: 'pizzicato_strings', name: 'Staccato Pizzicato', category: 'Strings', color: '#ffd600' },
  { key: 'orchestral_harp', name: 'Concert Harp Glissando', category: 'Strings', color: '#ffab00' },

  // Brass
  { key: 'brass_section', name: 'French Horns & Trumpets', category: 'Brass', color: '#ff6d00' },
  { key: 'french_horn', name: 'Warm French Horn Section', category: 'Brass', color: '#ff9100' },
  { key: 'trumpet', name: 'Fanfare Solo Trumpet', category: 'Brass', color: '#ffd600' },
  { key: 'trombone', name: 'Orchestral Trombone', category: 'Brass', color: '#ffab40' },
  { key: 'tuba', name: 'Deep Orchestral Tuba', category: 'Brass', color: '#ff6e40' },

  // Woodwinds
  { key: 'flute', name: 'Concert Orchestral Flute', category: 'Woodwinds', color: '#00e5ff' },
  { key: 'oboe', name: 'Expressive Solo Oboe', category: 'Woodwinds', color: '#00b0ff' },
  { key: 'clarinet', name: 'Symphonic Clarinet', category: 'Woodwinds', color: '#2979ff' },
  { key: 'bassoon', name: 'Classical Bassoon', category: 'Woodwinds', color: '#651fff' },

  // Keys & Mallets
  { key: 'celesta', name: 'Sugarplum Fairy Celesta', category: 'Keys & Mallets', color: '#00e676' },
  { key: 'glockenspiel', name: 'Crystal Glockenspiel', category: 'Keys & Mallets', color: '#76ff03' },
  { key: 'marimba', name: 'Concert Wooden Marimba', category: 'Keys & Mallets', color: '#ffd600' },
  { key: 'vibraphone', name: 'Orchestral Vibraphone', category: 'Keys & Mallets', color: '#00e5ff' },
  { key: 'tubular_bells', name: 'Cathedral Tubular Bells', category: 'Keys & Mallets', color: '#ffab00' },

  // Choir & Percussion
  { key: 'choir_aahs', name: 'Cathedral Choir (Soprano/Tenor)', category: 'Choir & Perc', color: '#ff4081' },
  { key: 'voice_oohs', name: 'Breathy Vocal Choir Oohs', category: 'Choir & Perc', color: '#f50057' },
  { key: 'timpani', name: 'Concert Symphony Timpani', category: 'Choir & Perc', color: '#ff3d00' },
] as const;

export const EDIROL_PRESETS: EdirolPreset[] = [
  {
    id: 'edirol-luny-perreo',
    name: 'Luny Tunes Perreo Orchestra',
    description: 'Iconic 2000s reggaeton orchestral stack: Staccato Pizz + French Horns + Timpani + Harp',
    slots: [
      { id: 1, instrumentKey: 'pizzicato_strings', name: 'Staccato Pizz', volume: 115, pan: -0.2, active: true },
      { id: 2, instrumentKey: 'brass_section', name: 'French Horns', volume: 95, pan: 0.2, active: true },
      { id: 3, instrumentKey: 'timpani', name: 'Symphony Timpani', volume: 90, pan: 0, active: true, octaveShift: -1 },
      { id: 4, instrumentKey: 'orchestral_harp', name: 'Concert Harp', volume: 75, pan: 0.15, active: true },
    ],
  },
  {
    id: 'edirol-cinematic-score',
    name: 'Hollywood Film Score Ensemble',
    description: 'Massive cinematic symphonic string section layered with French horns, flute, and celesta',
    slots: [
      { id: 1, instrumentKey: 'string_ensemble_1', name: 'Full Strings', volume: 110, pan: 0, active: true },
      { id: 2, instrumentKey: 'french_horn', name: 'French Horns', volume: 90, pan: -0.25, active: true },
      { id: 3, instrumentKey: 'flute', name: 'Orchestral Flute', volume: 80, pan: 0.25, active: true },
      { id: 4, instrumentKey: 'celesta', name: 'Celesta', volume: 70, pan: 0.1, active: true, octaveShift: 1 },
    ],
  },
  {
    id: 'edirol-gothic-requiem',
    name: 'Gothic Requiem & Tubular Bells',
    description: 'Cathedral vocal choir layered with tubular bells, Marcato cello, and contrabass',
    slots: [
      { id: 1, instrumentKey: 'choir_aahs', name: 'Cathedral Choir', volume: 115, pan: 0, active: true },
      { id: 2, instrumentKey: 'tubular_bells', name: 'Tubular Bells', volume: 90, pan: 0.2, active: true },
      { id: 3, instrumentKey: 'cello', name: 'Section Cello', volume: 85, pan: -0.2, active: true },
      { id: 4, instrumentKey: 'contrabass', name: 'Contrabass', volume: 80, pan: 0, active: true, octaveShift: -1 },
    ],
  },
  {
    id: 'edirol-anime-fantasy',
    name: 'Anime Fantasy Harp & Flute',
    description: 'Ethereal Japanese anime soundtrack stack: Solo Violin + Concert Flute + Harp + Glockenspiel',
    slots: [
      { id: 1, instrumentKey: 'flute', name: 'Concert Flute', volume: 105, pan: -0.15, active: true },
      { id: 2, instrumentKey: 'violin', name: 'Concert Violin', volume: 95, pan: 0.15, active: true },
      { id: 3, instrumentKey: 'orchestral_harp', name: 'Concert Harp', volume: 85, pan: -0.2, active: true },
      { id: 4, instrumentKey: 'glockenspiel', name: 'Glockenspiel', volume: 75, pan: 0.2, active: true, octaveShift: 1 },
    ],
  },
];

class EdirolOrchestralRack {
  private isEnabled = false;
  private isLoaded = false;
  private instruments: Map<string, Smplr> = new Map();
  private slots: EdirolSlot[] = [
    { id: 1, name: 'Staccato Pizz', instrumentKey: 'pizzicato_strings', category: 'Strings', color: '#ffd600', volume: 110, pan: -0.15, reverbSend: 0.35, octaveShift: 0, muted: false, solo: false, active: true, loaded: false },
    { id: 2, name: 'French Horns', instrumentKey: 'brass_section', category: 'Brass', color: '#ff6d00', volume: 95, pan: 0.15, reverbSend: 0.45, octaveShift: 0, muted: false, solo: false, active: true, loaded: false },
    { id: 3, name: 'Concert Flute', instrumentKey: 'flute', category: 'Woodwinds', color: '#00e5ff', volume: 85, pan: -0.2, reverbSend: 0.5, octaveShift: 0, muted: false, solo: false, active: true, loaded: false },
    { id: 4, name: 'Cathedral Choir', instrumentKey: 'choir_aahs', category: 'Choir & Perc', color: '#ff4081', volume: 75, pan: 0.2, reverbSend: 0.7, octaveShift: 0, muted: false, solo: false, active: true, loaded: false },
    { id: 5, name: 'Full Strings', instrumentKey: 'string_ensemble_1', category: 'Strings', color: '#ff3d71', volume: 0, pan: 0, reverbSend: 0.4, octaveShift: 0, muted: false, solo: false, active: false, loaded: false },
    { id: 6, name: 'Concert Harp', instrumentKey: 'orchestral_harp', category: 'Strings', color: '#ffab00', volume: 0, pan: 0.1, reverbSend: 0.6, octaveShift: 0, muted: false, solo: false, active: false, loaded: false },
    { id: 7, name: 'Tubular Bells', instrumentKey: 'tubular_bells', category: 'Keys & Mallets', color: '#ffab00', volume: 0, pan: -0.1, reverbSend: 0.65, octaveShift: 0, muted: false, solo: false, active: false, loaded: false },
    { id: 8, name: 'Timpani', instrumentKey: 'timpani', category: 'Choir & Perc', color: '#ff3d00', volume: 0, pan: 0, reverbSend: 0.4, octaveShift: -1, muted: false, solo: false, active: false, loaded: false },
  ];

  private listeners: Set<(slots: EdirolSlot[], enabled: boolean) => void> = new Set();
  private playingNotes: Map<number, { slotId: number; midi: number; instrument: Smplr }[]> = new Map();

  get enabled(): boolean {
    return this.isEnabled;
  }

  get state(): EdirolSlot[] {
    return [...this.slots];
  }

  subscribe(listener: (slots: EdirolSlot[], enabled: boolean) => void): () => void {
    this.listeners.add(listener);
    listener(this.state, this.isEnabled);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    for (const l of this.listeners) {
      l(this.state, this.isEnabled);
    }
  }

  togglePower(): boolean {
    this.isEnabled = !this.isEnabled;
    if (this.isEnabled && !this.isLoaded) {
      this.preloadActiveSlots();
    }
    this.notify();
    return this.isEnabled;
  }

  setPower(enabled: boolean) {
    this.isEnabled = enabled;
    if (this.isEnabled && !this.isLoaded) {
      this.preloadActiveSlots();
    }
    this.notify();
  }

  private getOrLoadInstrument(key: string): Smplr | null {
    if (this.instruments.has(key)) {
      return this.instruments.get(key)!;
    }

    if (!engine.audioContext || !engine.masterGainNode) return null;

    const inst = Soundfont(engine.audioContext, {
      instrument: key as any,
      destination: engine.masterGainNode,
      loadLoopData: true,
    } as any);

    this.instruments.set(key, inst);
    return inst;
  }

  private preloadActiveSlots() {
    for (const slot of this.slots) {
      if (slot.active) {
        this.getOrLoadInstrument(slot.instrumentKey);
        slot.loaded = true;
      }
    }
    this.isLoaded = true;
    this.notify();
  }

  loadPreset(preset: EdirolPreset) {
    // Reset all slots
    this.slots.forEach((s) => {
      s.active = false;
      s.volume = 0;
    });

    for (const pSlot of preset.slots) {
      const idx = this.slots.findIndex((s) => s.id === pSlot.id);
      if (idx !== -1) {
        this.slots[idx] = {
          ...this.slots[idx],
          ...pSlot,
          active: true,
          loaded: false,
        };
      }
    }

    if (this.isEnabled) {
      this.preloadActiveSlots();
    }
    this.notify();
  }

  setSlotInstrument(slotId: number, instrumentKey: string) {
    const slot = this.slots.find((s) => s.id === slotId);
    const catalogItem = EDIROL_CATALOG.find((c) => c.key === instrumentKey);
    if (!slot || !catalogItem) return;

    slot.instrumentKey = instrumentKey;
    slot.name = catalogItem.name;
    slot.category = catalogItem.category;
    slot.color = catalogItem.color;
    slot.active = true;
    slot.loaded = false;

    if (this.isEnabled) {
      this.getOrLoadInstrument(instrumentKey);
      slot.loaded = true;
    }
    this.notify();
  }

  setSlotVolume(slotId: number, volume: number) {
    const slot = this.slots.find((s) => s.id === slotId);
    if (!slot) return;
    slot.volume = Math.max(0, Math.min(127, volume));
    this.notify();
  }

  setSlotPan(slotId: number, pan: number) {
    const slot = this.slots.find((s) => s.id === slotId);
    if (!slot) return;
    slot.pan = Math.max(-1, Math.min(1, pan));
    this.notify();
  }

  setSlotReverb(slotId: number, reverbSend: number) {
    const slot = this.slots.find((s) => s.id === slotId);
    if (!slot) return;
    slot.reverbSend = Math.max(0, Math.min(1, reverbSend));
    this.notify();
  }

  setSlotOctave(slotId: number, octaveShift: number) {
    const slot = this.slots.find((s) => s.id === slotId);
    if (!slot) return;
    slot.octaveShift = Math.max(-2, Math.min(2, octaveShift));
    this.notify();
  }

  toggleMute(slotId: number) {
    const slot = this.slots.find((s) => s.id === slotId);
    if (!slot) return;
    slot.muted = !slot.muted;
    this.notify();
  }

  toggleSolo(slotId: number) {
    const slot = this.slots.find((s) => s.id === slotId);
    if (!slot) return;
    slot.solo = !slot.solo;
    this.notify();
  }

  toggleSlotActive(slotId: number) {
    const slot = this.slots.find((s) => s.id === slotId);
    if (!slot) return;
    slot.active = !slot.active;
    if (slot.active && this.isEnabled) {
      this.getOrLoadInstrument(slot.instrumentKey);
      slot.loaded = true;
    }
    this.notify();
  }

  noteOn(midi: number, velocity: number = 100) {
    if (!this.isEnabled) return;

    const anySolo = this.slots.some((s) => s.solo);
    const notesTriggered: { slotId: number; midi: number; instrument: Smplr }[] = [];

    for (const slot of this.slots) {
      if (!slot.active || slot.muted || slot.volume === 0) continue;
      if (anySolo && !slot.solo) continue;

      const inst = this.getOrLoadInstrument(slot.instrumentKey);
      if (!inst) continue;

      const targetMidi = midi + slot.octaveShift * 12;
      if (targetMidi < 0 || targetMidi > 127) continue;

      inst.start({
        note: targetMidi,
        velocity: Math.max(1, Math.min(127, Math.round((velocity * slot.volume) / 127))),
      });

      notesTriggered.push({ slotId: slot.id, midi: targetMidi, instrument: inst });
    }

    if (notesTriggered.length > 0) {
      this.playingNotes.set(midi, notesTriggered);
    }
  }

  noteOff(midi: number) {
    if (!this.isEnabled) return;

    const triggered = this.playingNotes.get(midi);
    if (!triggered) return;

    for (const item of triggered) {
      item.instrument.stop(item.midi);
    }
    this.playingNotes.delete(midi);
  }

  stopAll() {
    for (const inst of this.instruments.values()) {
      inst.stop();
    }
    this.playingNotes.clear();
  }
}

export const edirolRack = new EdirolOrchestralRack();
