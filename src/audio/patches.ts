// Instrument catalog and factory multi-patch presets.
// Pure data: kept apart from the audio engine so adding a sound doesn't mean editing engine.ts.

import type { Smplr } from 'smplr';

export type LayerType =
  | 'splendid-grand-piano'
  | 'electric-piano-cp80'
  | 'electric-piano-wurlitzer'
  | 'dx7-fm'
  | 'roland-rd1000-ep'
  | 'casio-cz-ep'
  | 'korg-m1-piano'
  | 'korg-triton-pad'
  | 'korg-wavestation'
  | 'nexus-supersaw'
  | 'nexus-pluck'
  | 'strings-ensemble'
  | 'pizzicato-strings'
  | 'pad-warm'
  | 'pad-lush'
  | 'pad-halo'
  | 'pad-polysynth'
  | 'pad-choir'
  | 'pad-sweep'
  | 'organ'
  | 'synth-brass'
  | 'brass-section'
  | 'mellotron-strings'
  | 'mellotron-flute'
  | 'orchestral-harp'
  | 'vibraphone'
  | 'marimba'
  | 'nylon-guitar'
  | 'acoustic-guitar-steel'
  | 'clavinet'
  | 'harpsichord'
  | 'pipe-organ'
  | 'tenor-sax'
  | 'bass'
  | 'rhodes-mk1'
  | 'yamaha-grand'
  | 'honky-tonk-piano'
  | 'upright-bass';

/** Instruments removed as near-duplicates, mapped to the one that replaced them, so
 *  patches saved by users before the cleanup still load the closest sound. */
export const RETIRED_LAYER_TYPES: Record<string, LayerType> = {
  'ep-chorus': 'rhodes-mk1',
  'rhodes-suitcase': 'rhodes-mk1',
  'roland-mks20-ep': 'rhodes-mk1',
  'nexus-hollywood-brass': 'brass-section',
  'synth-lead': 'nexus-supersaw',
  'roland-juno-ep': 'pad-polysynth',
  'casio-celviano-ep': 'roland-rd1000-ep',
};

/** Resolves a stored layer type (possibly retired) to a current instrument. */
export function resolveLayerType(type: string): LayerType {
  return RETIRED_LAYER_TYPES[type] ?? (type as LayerType);
}

export interface InstrumentInfo {
  type: LayerType;
  name: string;
  category: 'Pianos & Keys' | 'Pads & Ambience' | 'Strings & Orchestral' | 'Synths & Brass' | 'Mallets & Guitars' | 'Organ & Bass';
  defaultColor: string;
  defaultLabel: string;
  description: string;
}

export const INSTRUMENT_CATALOG: InstrumentInfo[] = [
  // Pianos & Keys
  { type: 'splendid-grand-piano', name: 'Concert Grand Piano', category: 'Pianos & Keys', defaultColor: '#00e5ff', defaultLabel: 'GRAND', description: 'Detailed Steinway Model B concert grand' },
  { type: 'electric-piano-cp80', name: 'Yamaha CP80 E.Grand', category: 'Pianos & Keys', defaultColor: '#00e676', defaultLabel: 'CP80', description: 'Classic 80s electric grand piano' },
  { type: 'electric-piano-wurlitzer', name: 'Wurlitzer 200A', category: 'Pianos & Keys', defaultColor: '#ff9100', defaultLabel: 'WURLY', description: 'Vintage reed electric piano with bite' },
  { type: 'dx7-fm', name: 'DX7 FM Tines', category: 'Pianos & Keys', defaultColor: '#2979ff', defaultLabel: 'FM TINES', description: 'Iconic crystal clear 80s digital EP' },
  { type: 'roland-rd1000-ep', name: 'Roland RD-1000 Ballad EP', category: 'Pianos & Keys', defaultColor: '#2979ff', defaultLabel: 'RD-1000', description: 'Crystal clear Roland gospel & ballad bell tine EP' },
  { type: 'casio-cz-ep', name: 'Casio CZ-101 Phase Distortion EP', category: 'Pianos & Keys', defaultColor: '#ff9100', defaultLabel: 'CZ-101 EP', description: 'Punchy retro 80s phase distortion electric piano' },
  { type: 'yamaha-grand', name: 'Yamaha C5 Stage Grand', category: 'Pianos & Keys', defaultColor: '#40c4ff', defaultLabel: 'C5 GRAND', description: 'Bright, focused Yamaha grand (Salamander), cuts through a band mix' },
  { type: 'honky-tonk-piano', name: 'Honky-tonk Upright', category: 'Pianos & Keys', defaultColor: '#ffab40', defaultLabel: 'HONKY', description: 'Detuned historic upright (FreePats): saloon, gospel, rock & roll' },
  { type: 'rhodes-mk1', name: 'Rhodes Mark I Stage 73', category: 'Pianos & Keys', defaultColor: '#ff5252', defaultLabel: 'MK I', description: 'Real 1977 Rhodes (jRhodes3d), 3 strike layers: velvet soft, barks when dug in' },
  { type: 'korg-m1-piano', name: 'Korg M1 Piano 16\' (House Legend)', category: 'Pianos & Keys', defaultColor: '#00e5ff', defaultLabel: 'M1 PIANO', description: 'World-famous 1988 punchy digital dance & gospel piano' },
  { type: 'harpsichord', name: 'Flemish Harpsichord', category: 'Pianos & Keys', defaultColor: '#ffd600', defaultLabel: 'HARPSI', description: 'Real multisampled Flemish harpsichord, full registration' },
  { type: 'clavinet', name: 'D6 Clavinet', category: 'Pianos & Keys', defaultColor: '#ff9100', defaultLabel: 'CLAV', description: 'Funky percussive electromechanical keyboard' },

  // Pads & Ambience
  { type: 'pad-lush', name: 'Motif Lush Sweep Pad', category: 'Pads & Ambience', defaultColor: '#aa00ff', defaultLabel: 'LUSH PAD', description: 'Big chorused modern worship sweep pad' },
  { type: 'pad-warm', name: 'Warm Analog Pad', category: 'Pads & Ambience', defaultColor: '#ff9100', defaultLabel: 'WARM PAD', description: 'Rich creamy analog synth pad' },
  { type: 'pad-halo', name: 'Halo Shimmer Pad', category: 'Pads & Ambience', defaultColor: '#00e5ff', defaultLabel: 'SHIMMER', description: 'Airy celestial shimmer texture' },
  { type: 'pad-polysynth', name: '80s PolySynth Pad', category: 'Pads & Ambience', defaultColor: '#ff007f', defaultLabel: 'POLY PAD', description: 'Bright Oberheim/Juno style pad' },
  { type: 'pad-choir', name: 'Space Choir Aahs', category: 'Pads & Ambience', defaultColor: '#ff3d71', defaultLabel: 'CHOIR', description: 'Lush vocal choir ensemble' },
  { type: 'pad-sweep', name: 'Resonant Filter Sweep', category: 'Pads & Ambience', defaultColor: '#aa00ff', defaultLabel: 'SWEEP', description: 'Deep evolving cinematic sweep' },
  { type: 'korg-triton-pad', name: 'Korg Triton Hyper Atmosphere', category: 'Pads & Ambience', defaultColor: '#aa00ff', defaultLabel: 'TRITON PAD', description: 'Iconic 2000s R&B & workstation crystal air pad' },
  { type: 'korg-wavestation', name: 'Korg Wavestation Vector Drone', category: 'Pads & Ambience', defaultColor: '#00e676', defaultLabel: 'WAVESTATION', description: 'Dynamic evolving 1990 vector synth ambience' },

  // Strings & Orchestral
  { type: 'strings-ensemble', name: 'Symphonic Strings', category: 'Strings & Orchestral', defaultColor: '#ff3d71', defaultLabel: 'STRINGS', description: 'Rich full orchestral string section' },
  { type: 'pizzicato-strings', name: 'Pizzicato Strings', category: 'Strings & Orchestral', defaultColor: '#ffd600', defaultLabel: 'PIZZ', description: 'Plucked orchestral strings' },
  { type: 'orchestral-harp', name: 'Concert Harp', category: 'Strings & Orchestral', defaultColor: '#ffd600', defaultLabel: 'HARP', description: 'Resonant plucked orchestral harp' },
  { type: 'mellotron-strings', name: 'Vintage Tron Strings', category: 'Strings & Orchestral', defaultColor: '#ff3d71', defaultLabel: 'TRON STR', description: 'Tape-based vintage 60s Mellotron strings' },
  { type: 'mellotron-flute', name: 'Vintage Tron Flute', category: 'Strings & Orchestral', defaultColor: '#00e5ff', defaultLabel: 'TRON FLT', description: 'Strawberry Fields vintage tape flute' },

  // Synths & Brass
  { type: 'nexus-supersaw', name: 'reFX Nexus Stadium Supersaw', category: 'Synths & Brass', defaultColor: '#ff007f', defaultLabel: 'SUPERSAW', description: 'Massive detuned unison EDM stadium lead & pad' },
  { type: 'nexus-pluck', name: 'reFX Nexus Bella Dance Pluck', category: 'Synths & Brass', defaultColor: '#ffd600', defaultLabel: 'NEXUS PLK', description: 'Signature punchy percussive EDM dance pluck' },
  { type: 'synth-brass', name: 'Motif Synth Brass', category: 'Synths & Brass', defaultColor: '#ff9100', defaultLabel: 'SYN BRASS', description: 'Punchy 80s sawtooth synth brass' },
  { type: 'brass-section', name: 'Acoustic Brass Section', category: 'Synths & Brass', defaultColor: '#ffd600', defaultLabel: 'BRASS', description: 'Dynamic orchestral brass section' },
  { type: 'tenor-sax', name: 'Tenor Saxophone', category: 'Synths & Brass', defaultColor: '#ff9100', defaultLabel: 'TENOR SAX', description: 'Expressive real tenor sax with natural vibrato' },

  // Mallets & Guitars
  { type: 'vibraphone', name: 'Concert Vibraphone', category: 'Mallets & Guitars', defaultColor: '#00e5ff', defaultLabel: 'VIBES', description: 'Warm resonant metal mallet bars' },
  { type: 'marimba', name: 'Percussive Marimba', category: 'Mallets & Guitars', defaultColor: '#ffd600', defaultLabel: 'MARIMBA', description: 'Natural wooden acoustic marimba' },
  { type: 'nylon-guitar', name: 'Acoustic Nylon Guitar', category: 'Mallets & Guitars', defaultColor: '#ffd600', defaultLabel: 'NYLON GT', description: 'Warm classical acoustic guitar' },
  { type: 'acoustic-guitar-steel', name: 'Acoustic Steel Guitar', category: 'Mallets & Guitars', defaultColor: '#ff9100', defaultLabel: 'STEEL GT', description: 'Bright acoustic folk guitar' },

  // Organ & Bass
  { type: 'pipe-organ', name: 'Church Pipe Organ', category: 'Organ & Bass', defaultColor: '#ff9100', defaultLabel: 'PIPE ORGAN', description: 'Real recorded pipe organ, open principal stops' },
  { type: 'organ', name: 'Drawbar B3 Organ', category: 'Organ & Bass', defaultColor: '#ff9100', defaultLabel: 'ORGAN', description: 'Vintage gospel tonewheel organ' },
  { type: 'upright-bass', name: 'Upright Jazz Bass', category: 'Organ & Bass', defaultColor: '#8bc34a', defaultLabel: 'UPRIGHT', description: 'Real pizzicato double bass (D. Smolken), for left-hand splits' },
  { type: 'bass', name: 'Fingered Electric Bass', category: 'Organ & Bass', defaultColor: '#00e676', defaultLabel: 'BASS', description: 'Solid grounded electric bass' },
];

export interface LayerConfig {
  type: LayerType;
  label: string;
  color: string;
  defaultVolume: number; // 0-127
  defaultReverbSend: number; // 0-1
  octaveShift: number; // -2 to +2
  pan: number; // -1 to 1
  /** Patch voicing (optional, defaults keep the raw instrument) */
  attack?: number; // seconds of fade-in per note: 0 = instant, 0.3 = soft, 1.5+ = swell
  release?: number; // multiplier on the natural release: 0.5 = tight, 2 = long tail
  tone?: number; // 0.2-1 brightness: 1 = open, 0.5 = warm, 0.3 = felt/dark
  /** Keyboard split: the layer only plays keys in [keyLow, keyHigh] (MIDI notes, before transpose) */
  keyLow?: number;
  keyHigh?: number;
}

export interface LayerState extends LayerConfig {
  instrument: Smplr | null;
  loaded: boolean;
  muted: boolean;
  solo: boolean;
  volume: number;
  reverbSend: number;
}

// ─── Multi-Patch Presets ──────────────────────────────────────

export interface MultiPatch {
  id: string;
  name: string;
  category: string;
  description: string;
  layers: LayerConfig[];
}

export const MULTI_PATCHES: MultiPatch[] = [
  // ─── THAT WORSHIP SOUND (TWS) ───
  {
    id: 'tws-hillsong-grand',
    name: 'TWS Hillsong Grand & Pad',
    category: 'Worship',
    description: 'Quintessential modern worship ballad piano: Steinway Grand + CP80 + Warm Pad + Shimmer',
    layers: [
      { type: 'splendid-grand-piano', label: 'GRAND', color: '#00e5ff', defaultVolume: 115, defaultReverbSend: 0.35, octaveShift: 0, pan: 0 },
      { type: 'electric-piano-cp80', label: 'CP80', color: '#00e676', defaultVolume: 75, defaultReverbSend: 0.4, octaveShift: 0, pan: -0.1, tone: 0.7 },
      { type: 'pad-warm', label: 'WARM PAD', color: '#ff9100', defaultVolume: 65, defaultReverbSend: 0.75, octaveShift: 0, pan: -0.2, attack: 1.2, release: 1.6, tone: 0.6 },
      { type: 'pad-halo', label: 'SHIMMER', color: '#00e5ff', defaultVolume: 60, defaultReverbSend: 0.85, octaveShift: 1, pan: 0.2, attack: 2, release: 2 },
    ],
  },
  {
    id: 'tws-elevation-shimmer',
    name: 'TWS Elevation Shimmer Grand',
    category: 'Worship',
    description: 'Massive worship anthem piano with 8va halo shimmer, lush sweep & symphonic strings',
    layers: [
      { type: 'splendid-grand-piano', label: 'GRAND', color: '#00e5ff', defaultVolume: 118, defaultReverbSend: 0.4, octaveShift: 0, pan: 0, release: 1.1 },
      { type: 'pad-halo', label: 'SHIMMER', color: '#00e5ff', defaultVolume: 75, defaultReverbSend: 0.85, octaveShift: 1, pan: 0.25, attack: 0.8, release: 1.8 },
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 70, defaultReverbSend: 0.65, octaveShift: 0, pan: -0.2, attack: 0.5, release: 1.4, tone: 0.85 },
      { type: 'pad-lush', label: 'SWEEP', color: '#aa00ff', defaultVolume: 55, defaultReverbSend: 0.8, octaveShift: 0, pan: 0, attack: 1.5, release: 1.8, tone: 0.8 },
    ],
  },
  {
    id: 'tws-bethel-ambient-rhodes',
    name: 'TWS Bethel Ambient Rhodes',
    category: 'Worship',
    description: 'Real Mark I Rhodes floating in ethereal choir, warm pad and soft shimmer',
    layers: [
      { type: 'rhodes-mk1', label: 'MK I', color: '#ff5252', defaultVolume: 82, defaultReverbSend: 0.5, octaveShift: 0, pan: -0.1, release: 1.2, tone: 0.7 },
      { type: 'pad-warm', label: 'WARM PAD', color: '#ff9100', defaultVolume: 56, defaultReverbSend: 0.75, octaveShift: 0, pan: -0.2, attack: 1.5, release: 1.8, tone: 0.5 },
      { type: 'pad-choir', label: 'CHOIR', color: '#ff3d71', defaultVolume: 49, defaultReverbSend: 0.8, octaveShift: 0, pan: 0.2, attack: 1.8, release: 1.8, tone: 0.8 },
      { type: 'pad-halo', label: 'SHIMMER', color: '#00e5ff', defaultVolume: 41, defaultReverbSend: 0.85, octaveShift: 1, pan: 0, attack: 2.5, release: 2 },
    ],
  },
  {
    id: 'tws-sunday-keys-master',
    name: 'TWS Sunday Keys Master',
    category: 'Worship',
    description: 'Tight, upfront church-band keys: bright Grand + CP80 with a gospel organ bed and quick strings',
    layers: [
      { type: 'splendid-grand-piano', label: 'GRAND', color: '#00e5ff', defaultVolume: 112, defaultReverbSend: 0.35, octaveShift: 0, pan: 0, release: 0.8 },
      { type: 'electric-piano-cp80', label: 'CP80', color: '#00e676', defaultVolume: 80, defaultReverbSend: 0.4, octaveShift: 0, pan: 0, release: 0.8 },
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 75, defaultReverbSend: 0.65, octaveShift: 0, pan: -0.15, attack: 0.35, tone: 0.9 },
      { type: 'organ', label: 'ORGAN', color: '#ff9100', defaultVolume: 58, defaultReverbSend: 0.3, octaveShift: 0, pan: 0.2, attack: 0.15, release: 0.7, tone: 0.6 },
    ],
  },
  {
    id: 'tws-cloud9-ambient-bed',
    name: 'TWS Cloud 9 Ambient Bed',
    category: 'Worship',
    description: 'Pure floating atmospheric ambient pad: Triton atmosphere, warm analog pad & choir aahs',
    layers: [
      { type: 'pad-warm', label: 'WARM PAD', color: '#ff9100', defaultVolume: 90, defaultReverbSend: 0.8, octaveShift: 0, pan: -0.2, attack: 2.5, release: 2.5, tone: 0.55 },
      { type: 'korg-triton-pad', label: 'TRITON AIR', color: '#aa00ff', defaultVolume: 85, defaultReverbSend: 0.85, octaveShift: 0, pan: 0.2, attack: 3, release: 2.5, tone: 0.8 },
      { type: 'pad-halo', label: 'SHIMMER', color: '#00e5ff', defaultVolume: 70, defaultReverbSend: 0.9, octaveShift: 1, pan: 0, attack: 3.5, release: 2.5 },
      { type: 'pad-choir', label: 'CHOIR', color: '#ff3d71', defaultVolume: 60, defaultReverbSend: 0.85, octaveShift: 0, pan: 0, attack: 2, release: 2.5, tone: 0.6 },
    ],
  },
  {
    id: 'tws-oceans-intimate',
    name: 'TWS Oceans Intimate Felt',
    category: 'Worship',
    description: 'Soft delicate grand piano with Tron flute breath and warm celestial shimmer',
    layers: [
      { type: 'splendid-grand-piano', label: 'GRAND', color: '#00e5ff', defaultVolume: 105, defaultReverbSend: 0.5, octaveShift: 0, pan: 0, release: 1.4, tone: 0.32 },
      { type: 'mellotron-flute', label: 'FLUTE', color: '#00e5ff', defaultVolume: 65, defaultReverbSend: 0.7, octaveShift: 0, pan: -0.15, attack: 0.6, release: 1.4, tone: 0.7 },
      { type: 'pad-halo', label: 'SHIMMER', color: '#00e5ff', defaultVolume: 70, defaultReverbSend: 0.85, octaveShift: 1, pan: 0.2, attack: 3, release: 2.2 },
      { type: 'pad-warm', label: 'WARM PAD', color: '#ff9100', defaultVolume: 55, defaultReverbSend: 0.75, octaveShift: 0, pan: 0, attack: 2, release: 2, tone: 0.45 },
    ],
  },
  {
    id: 'tws-phil-wickham-anthem',
    name: 'TWS Phil Wickham Anthem',
    category: 'Worship',
    description: 'High-energy bright Yamaha grand with steel guitar accents, CP80 and symphonic strings',
    layers: [
      { type: 'yamaha-grand', label: 'C5 GRAND', color: '#40c4ff', defaultVolume: 88, defaultReverbSend: 0.25, octaveShift: 0, pan: 0, release: 0.9 },
      { type: 'acoustic-guitar-steel', label: 'STEEL GT', color: '#ff9100', defaultVolume: 55, defaultReverbSend: 0.4, octaveShift: 0, pan: 0.25, release: 0.7 },
      { type: 'electric-piano-cp80', label: 'CP80', color: '#00e676', defaultVolume: 59, defaultReverbSend: 0.35, octaveShift: 0, pan: -0.2, release: 0.7 },
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 48, defaultReverbSend: 0.6, octaveShift: 0, pan: 0, attack: 0.25, tone: 0.9 },
    ],
  },
  {
    id: 'tws-maverick-gospel-grand',
    name: 'TWS Maverick Gospel Grand',
    category: 'Worship',
    description: 'Gospel powerhouse: Concert Grand + Drawbar B3 Organ + M1 Piano + Space Choir',
    layers: [
      { type: 'splendid-grand-piano', label: 'GRAND', color: '#00e5ff', defaultVolume: 115, defaultReverbSend: 0.3, octaveShift: 0, pan: 0, release: 0.9 },
      { type: 'organ', label: 'ORGAN', color: '#ff9100', defaultVolume: 85, defaultReverbSend: 0.5, octaveShift: 0, pan: -0.2, attack: 0.05, release: 0.7, tone: 0.8 },
      { type: 'korg-m1-piano', label: 'M1 PIANO', color: '#00e5ff', defaultVolume: 70, defaultReverbSend: 0.35, octaveShift: 0, pan: 0.15, release: 0.8 },
      { type: 'pad-choir', label: 'CHOIR', color: '#ff3d71', defaultVolume: 60, defaultReverbSend: 0.75, octaveShift: 0, pan: 0, attack: 1, release: 1.4, tone: 0.9 },
    ],
  },

  // ─── STAGE (Nord-style stage keyboard programs: layers & splits) ───
  {
    id: 'stage-c5-grand',
    name: 'Stage C5 Grand',
    category: 'Stage',
    description: 'Bright, focused Yamaha C5 on its own: the all-round band piano that cuts through any mix',
    layers: [
      { type: 'yamaha-grand', label: 'C5 GRAND', color: '#40c4ff', defaultVolume: 92, defaultReverbSend: 0.22, octaveShift: 0, pan: 0, release: 0.9 },
    ],
  },
  {
    id: 'stage-grand-str-pad',
    name: 'Grand + Strings + Pad',
    category: 'Stage',
    description: 'Stage grand up front, strings bowing in behind and a warm pad swelling underneath: one patch for a whole ballad',
    layers: [
      { type: 'yamaha-grand', label: 'C5 GRAND', color: '#40c4ff', defaultVolume: 100, defaultReverbSend: 0.3, octaveShift: 0, pan: 0 },
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 59, defaultReverbSend: 0.6, octaveShift: 0, pan: -0.2, attack: 0.7, release: 1.5, tone: 0.85 },
      { type: 'pad-warm', label: 'WARM PAD', color: '#ff9100', defaultVolume: 45, defaultReverbSend: 0.75, octaveShift: 0, pan: 0.2, attack: 1.6, release: 1.8, tone: 0.6 },
    ],
  },
  {
    id: 'stage-split-pad-grand',
    name: 'Split: Pad | Grand',
    category: 'Stage',
    description: 'Left hand plays a lush string pad (up to B3), right hand a concert grand (from C4)',
    layers: [
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 90, defaultReverbSend: 0.6, octaveShift: 0, pan: -0.15, attack: 0.45, release: 1.5, tone: 0.85, keyHigh: 59 },
      { type: 'pad-lush', label: 'LUSH PAD', color: '#aa00ff', defaultVolume: 70, defaultReverbSend: 0.8, octaveShift: 0, pan: 0.15, attack: 0.9, release: 1.6, tone: 0.75, keyHigh: 59 },
      { type: 'splendid-grand-piano', label: 'GRAND', color: '#00e5ff', defaultVolume: 118, defaultReverbSend: 0.35, octaveShift: 0, pan: 0, keyLow: 60 },
    ],
  },
  {
    id: 'stage-mk1-classic',
    name: 'Mark I Classic',
    category: 'Stage',
    description: 'A real 1977 Rhodes Mark I, nearly dry: velvet when played softly, bark when you dig in. Tight damper release, so fast lines stay clean',
    layers: [
      // release 0.3: key-up stops in ~0.5 s like a real Rhodes damper (was ~1.8 s), pedal still sustains
      { type: 'rhodes-mk1', label: 'MK I', color: '#ff5252', defaultVolume: 94, defaultReverbSend: 0.12, octaveShift: 0, pan: 0, release: 0.3 },
    ],
  },
  {
    id: 'stage-suitcase-pad',
    name: 'Mk I & Warm Pad',
    category: 'Stage',
    description: 'Mark I Rhodes with a soft analog pad swelling in underneath',
    layers: [
      { type: 'rhodes-mk1', label: 'MK I', color: '#ff5252', defaultVolume: 86, defaultReverbSend: 0.35, octaveShift: 0, pan: 0, release: 1.2 },
      { type: 'pad-warm', label: 'WARM PAD', color: '#ff9100', defaultVolume: 39, defaultReverbSend: 0.7, octaveShift: 0, pan: 0, attack: 1.2, release: 1.6, tone: 0.55 },
    ],
  },
  {
    id: 'stage-grand-mk1-layer',
    name: 'Grand & Mk I Layer',
    category: 'Stage',
    description: 'The classic stage layer: Yamaha grand attack with a Rhodes bloom underneath each note',
    layers: [
      { type: 'yamaha-grand', label: 'C5 GRAND', color: '#40c4ff', defaultVolume: 82, defaultReverbSend: 0.28, octaveShift: 0, pan: -0.1 },
      { type: 'rhodes-mk1', label: 'MK I', color: '#ff5252', defaultVolume: 63, defaultReverbSend: 0.3, octaveShift: 0, pan: 0.15, release: 1.2, tone: 0.85 },
    ],
  },
  {
    id: 'stage-mk1-strings',
    name: 'Mk I & Strings',
    category: 'Stage',
    description: 'Soul ballad Rhodes with a slow string section and a hint of choir',
    layers: [
      { type: 'rhodes-mk1', label: 'MK I', color: '#ff5252', defaultVolume: 98, defaultReverbSend: 0.3, octaveShift: 0, pan: -0.1 },
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 54, defaultReverbSend: 0.6, octaveShift: 0, pan: 0.2, attack: 0.6, release: 1.4, tone: 0.8 },
      { type: 'pad-choir', label: 'CHOIR', color: '#ff3d71', defaultVolume: 35, defaultReverbSend: 0.8, octaveShift: 0, pan: 0, attack: 1.5, release: 1.6, tone: 0.75 },
    ],
  },
  {
    id: 'stage-jazz-trio-split',
    name: 'Jazz Trio Split',
    category: 'Stage',
    description: 'Upright pizzicato bass in the left hand (up to E3), Mark I Rhodes from F3 up',
    layers: [
      { type: 'upright-bass', label: 'UPRIGHT', color: '#8bc34a', defaultVolume: 101, defaultReverbSend: 0.1, octaveShift: -1, pan: 0, keyHigh: 52 },
      { type: 'rhodes-mk1', label: 'MK I', color: '#ff5252', defaultVolume: 97, defaultReverbSend: 0.25, octaveShift: 0, pan: 0.05, keyLow: 53 },
    ],
  },
  {
    id: 'stage-b3-bass-split',
    name: 'B3 Organ / Bass Split',
    category: 'Stage',
    description: 'Fingered bass under your left hand (up to B2), drawbar organ from C3: a one-player gospel band',
    layers: [
      { type: 'bass', label: 'BASS', color: '#00e676', defaultVolume: 115, defaultReverbSend: 0.08, octaveShift: 0, pan: 0, release: 0.5, keyHigh: 47 },
      { type: 'organ', label: 'ORGAN', color: '#ff9100', defaultVolume: 108, defaultReverbSend: 0.3, octaveShift: 0, pan: 0, release: 0.5, keyLow: 48 },
    ],
  },
  {
    id: 'stage-clav-wurli-split',
    name: 'Clav / Wurli Split',
    category: 'Stage',
    description: 'Wurlitzer comping in the left hand (up to B3), funky clavinet on top (from C4)',
    layers: [
      { type: 'electric-piano-wurlitzer', label: 'WURLY', color: '#ff9100', defaultVolume: 108, defaultReverbSend: 0.25, octaveShift: 0, pan: -0.15, tone: 0.8, keyHigh: 59 },
      { type: 'clavinet', label: 'CLAV', color: '#ff9100', defaultVolume: 112, defaultReverbSend: 0.12, octaveShift: 0, pan: 0.15, release: 0.4, keyLow: 60 },
    ],
  },
  {
    id: 'stage-honky-tonk',
    name: 'Honky-tonk Upright',
    category: 'Stage',
    description: 'Detuned historic upright piano: saloon, rock & roll and old-time gospel',
    layers: [
      { type: 'honky-tonk-piano', label: 'HONKY', color: '#ffab40', defaultVolume: 109, defaultReverbSend: 0.2, octaveShift: 0, pan: 0, release: 0.9 },
    ],
  },
  {
    id: 'stage-honky-b3-gospel',
    name: 'Honky & B3 Gospel',
    category: 'Stage',
    description: 'Jangly upright and tonewheel organ together, the sound of a small-town church band',
    layers: [
      { type: 'honky-tonk-piano', label: 'HONKY', color: '#ffab40', defaultVolume: 105, defaultReverbSend: 0.25, octaveShift: 0, pan: -0.15 },
      { type: 'organ', label: 'ORGAN', color: '#ff9100', defaultVolume: 69, defaultReverbSend: 0.3, octaveShift: 0, pan: 0.15, attack: 0.05, release: 0.5, tone: 0.7 },
    ],
  },
  {
    id: 'stage-alabanza-latina',
    name: 'RHO',
    category: 'Stage',
    description: 'Bright, punchy grand with a touch of Mk I for fast Latin praise: tight dampers for montunos, runs and octave lines, short room',
    layers: [
      { type: 'yamaha-grand', label: 'GRAND', color: '#00e5ff', defaultVolume: 88, defaultReverbSend: 0.14, octaveShift: 0, pan: -0.05, release: 0.32 },
      { type: 'rhodes-mk1', label: 'MK I', color: '#ff5252', defaultVolume: 50, defaultReverbSend: 0.1, octaveShift: 0, pan: 0.1, release: 0.3 },
    ],
  },

  // ─── PIANOS ───
  {
    id: 'worship-master',
    name: 'Worship Master',
    category: 'Worship',
    description: 'Massive 4-layer stack: Grand + CP80 + Strings + Sweep Pad',
    layers: [
      { type: 'splendid-grand-piano', label: 'GRAND', color: '#00e5ff', defaultVolume: 110, defaultReverbSend: 0.3, octaveShift: 0, pan: 0, tone: 0.9 },
      { type: 'electric-piano-cp80', label: 'CP80', color: '#00e676', defaultVolume: 80, defaultReverbSend: 0.4, octaveShift: 0, pan: 0, tone: 0.85 },
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 65, defaultReverbSend: 0.6, octaveShift: 0, pan: 0, attack: 0.6, release: 1.4, tone: 0.85 },
      { type: 'pad-lush', label: 'SWEEP', color: '#aa00ff', defaultVolume: 50, defaultReverbSend: 0.8, octaveShift: 1, pan: 0, attack: 2, release: 2 },
    ],
  },
  {
    id: 'la-grand',
    name: 'L.A. Studio Grand',
    category: 'Piano',
    description: 'Iconic West Coast layered piano with rich chorus pad and octave strings',
    layers: [
      { type: 'splendid-grand-piano', label: 'PIANO', color: '#00e5ff', defaultVolume: 115, defaultReverbSend: 0.35, octaveShift: 0, pan: 0, release: 1.1 },
      { type: 'pad-lush', label: 'CHORUS PAD', color: '#aa00ff', defaultVolume: 75, defaultReverbSend: 0.7, octaveShift: 0, pan: 0, attack: 1, release: 1.6, tone: 0.8 },
      { type: 'strings-ensemble', label: 'STRINGS 8VA', color: '#ff3d71', defaultVolume: 55, defaultReverbSend: 0.5, octaveShift: 1, pan: 0, attack: 0.8, release: 1.5, tone: 0.9 },
    ],
  },
  {
    id: 'intimate-felt',
    name: 'Intimate Felt Piano',
    category: 'Worship',
    description: 'Dark, muted felt piano over a low sub-octave pad and distant strings: for quiet moments',
    layers: [
      { type: 'splendid-grand-piano', label: 'GRAND', color: '#00e5ff', defaultVolume: 110, defaultReverbSend: 0.45, octaveShift: 0, pan: 0, release: 1.5, tone: 0.25 },
      { type: 'pad-warm', label: 'SUB PAD', color: '#ff9100', defaultVolume: 55, defaultReverbSend: 0.7, octaveShift: -1, pan: 0, attack: 2.5, release: 2.2, tone: 0.35 },
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 45, defaultReverbSend: 0.85, octaveShift: 0, pan: -0.2, attack: 2, release: 2, tone: 0.5 },
    ],
  },
  {
    id: 'cinematic-ballad',
    name: 'Cinematic Ballad',
    category: 'Piano',
    description: 'Lush ballad piano with symphonic strings and choral breath',
    layers: [
      { type: 'splendid-grand-piano', label: 'PIANO', color: '#00e5ff', defaultVolume: 115, defaultReverbSend: 0.4, octaveShift: 0, pan: 0, release: 1.4, tone: 0.85 },
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 85, defaultReverbSend: 0.7, octaveShift: 0, pan: 0, attack: 0.9, release: 1.6, tone: 0.85 },
      { type: 'pad-choir', label: 'CHOIR', color: '#ff3d71', defaultVolume: 55, defaultReverbSend: 0.8, octaveShift: 0, pan: 0, attack: 1.6, release: 1.8, tone: 0.8 },
    ],
  },
  {
    id: 'pop-rock-piano',
    name: 'Pop Rock Stacker',
    category: 'Piano',
    description: 'Bright Yamaha C5 grand layered with CP80 and acoustic steel accents',
    layers: [
      { type: 'yamaha-grand', label: 'C5 GRAND', color: '#40c4ff', defaultVolume: 86, defaultReverbSend: 0.2, octaveShift: 0, pan: 0, release: 0.6 },
      { type: 'electric-piano-cp80', label: 'CP80', color: '#00e676', defaultVolume: 67, defaultReverbSend: 0.3, octaveShift: 0, pan: -0.15, release: 0.6 },
      { type: 'acoustic-guitar-steel', label: 'STEEL GT', color: '#ff9100', defaultVolume: 45, defaultReverbSend: 0.4, octaveShift: 0, pan: 0.2, release: 0.6 },
    ],
  },
  {
    id: 'pure-grand',
    name: 'Concert Grand Solo',
    category: 'Piano',
    description: 'Pure, dynamic Steinway Model B concert grand piano',
    layers: [
      { type: 'splendid-grand-piano', label: 'GRAND', color: '#00e5ff', defaultVolume: 125, defaultReverbSend: 0.25, octaveShift: 0, pan: 0 },
    ],
  },

  // ─── ELECTRIC PIANOS ───
  {
    id: 'roland-mks20-legend',
    name: 'Gospel Tine EP Legend',
    category: 'E.Piano',
    description: 'Gospel EP stack: real Mark I Rhodes + RD-1000 bell EP + Space Choir',
    layers: [
      { type: 'rhodes-mk1', label: 'MK I', color: '#ff5252', defaultVolume: 90, defaultReverbSend: 0.45, octaveShift: 0, pan: -0.15 },
      { type: 'roland-rd1000-ep', label: 'RD-1000', color: '#2979ff', defaultVolume: 66, defaultReverbSend: 0.55, octaveShift: 0, pan: 0.2, tone: 0.9 },
      { type: 'pad-choir', label: 'CHOIR', color: '#ff3d71', defaultVolume: 51, defaultReverbSend: 0.8, octaveShift: 0, pan: 0, attack: 1.2, release: 1.6, tone: 0.8 },
      { type: 'pad-lush', label: 'SWEEP', color: '#aa00ff', defaultVolume: 39, defaultReverbSend: 0.85, octaveShift: 1, pan: 0, attack: 2, release: 2 },
    ],
  },
  {
    id: 'roland-power-ballad',
    name: 'Roland 80s Power Ballad EP',
    category: 'E.Piano',
    description: 'Iconic 80s Whitney/David Foster stack: RD-1000 + Concert Grand + Halo Shimmer',
    layers: [
      { type: 'roland-rd1000-ep', label: 'RD-1000', color: '#2979ff', defaultVolume: 110, defaultReverbSend: 0.5, octaveShift: 0, pan: -0.15, release: 1.2 },
      { type: 'splendid-grand-piano', label: 'GRAND', color: '#00e5ff', defaultVolume: 90, defaultReverbSend: 0.35, octaveShift: 0, pan: 0.15, release: 1.1, tone: 0.8 },
      { type: 'pad-halo', label: 'SHIMMER', color: '#00e5ff', defaultVolume: 65, defaultReverbSend: 0.85, octaveShift: 1, pan: 0.2, attack: 2, release: 2 },
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 60, defaultReverbSend: 0.65, octaveShift: 0, pan: -0.2, attack: 0.7, release: 1.5, tone: 0.85 },
    ],
  },
  {
    id: 'casio-cz-keys',
    name: 'Casio CZ-101 Phase Keys',
    category: 'E.Piano',
    description: 'Punchy 80s phase distortion digital EP with warm analog pad',
    layers: [
      { type: 'casio-cz-ep', label: 'CZ-101 EP', color: '#ff9100', defaultVolume: 86, defaultReverbSend: 0.35, octaveShift: 0, pan: 0, release: 0.6 },
      { type: 'pad-warm', label: 'WARM PAD', color: '#ff9100', defaultVolume: 56, defaultReverbSend: 0.75, octaveShift: 0, pan: -0.15, attack: 0.4, tone: 0.55 },
      { type: 'vibraphone', label: 'VIBES', color: '#00e5ff', defaultVolume: 45, defaultReverbSend: 0.5, octaveShift: 1, pan: 0.2, release: 0.8 },
    ],
  },
  {
    id: 'casio-celviano-dream',
    name: 'Digital Bell EP Shimmer',
    category: 'E.Piano',
    description: 'Crisp digital bell EP floating on a sweep pad with tape flute',
    layers: [
      { type: 'roland-rd1000-ep', label: 'RD-1000', color: '#2979ff', defaultVolume: 110, defaultReverbSend: 0.55, octaveShift: 0, pan: -0.2, release: 1.2, tone: 0.85 },
      { type: 'pad-sweep', label: 'SWEEP', color: '#aa00ff', defaultVolume: 75, defaultReverbSend: 0.85, octaveShift: 0, pan: 0.2, attack: 1.2, release: 1.8, tone: 0.8 },
      { type: 'mellotron-flute', label: 'FLUTE', color: '#00e5ff', defaultVolume: 60, defaultReverbSend: 0.6, octaveShift: 0, pan: 0, attack: 0.3, release: 1.2, tone: 0.8 },
    ],
  },
  {
    id: 'roland-juno-velvet',
    name: 'Velvet Poly Keys',
    category: 'E.Piano',
    description: 'Warm 80s polysynth keys with FM bite and a sub-octave pad',
    layers: [
      { type: 'pad-polysynth', label: 'POLY PAD', color: '#ff007f', defaultVolume: 110, defaultReverbSend: 0.55, octaveShift: 0, pan: 0, attack: 0.03, release: 1.2, tone: 0.6 },
      { type: 'dx7-fm', label: 'FM TINES', color: '#2979ff', defaultVolume: 75, defaultReverbSend: 0.45, octaveShift: 0, pan: 0.2, tone: 0.9 },
      { type: 'pad-warm', label: 'WARM PAD', color: '#ff9100', defaultVolume: 65, defaultReverbSend: 0.8, octaveShift: -1, pan: -0.2, attack: 0.8, release: 1.6, tone: 0.5 },
    ],
  },
  {
    id: 'tokyo-city-pop',
    name: 'Tokyo 1986 City Pop EP',
    category: 'E.Piano',
    description: 'Vibrant Japanese fusion stack: reedy Pianet + real Mark I Rhodes + Synth Brass',
    layers: [
      { type: 'casio-cz-ep', label: 'CZ-101 EP', color: '#ff9100', defaultVolume: 78, defaultReverbSend: 0.4, octaveShift: 0, pan: -0.25, release: 0.5 },
      { type: 'rhodes-mk1', label: 'MK I', color: '#ff5252', defaultVolume: 70, defaultReverbSend: 0.45, octaveShift: 0, pan: 0.25, release: 0.7 },
      { type: 'synth-brass', label: 'BRASS', color: '#ff9100', defaultVolume: 52, defaultReverbSend: 0.5, octaveShift: -1, pan: 0, attack: 0.02, release: 0.5, tone: 0.9 },
    ],
  },
  {
    id: 'galaxy-ep',
    name: 'Galaxy Tine EP',
    category: 'E.Piano',
    description: 'Real Mark I Rhodes layered with FM tines and warm pad',
    layers: [
      { type: 'rhodes-mk1', label: 'MK I', color: '#ff5252', defaultVolume: 93, defaultReverbSend: 0.5, octaveShift: 0, pan: -0.2, tone: 0.85 },
      { type: 'dx7-fm', label: 'FM TINES', color: '#2979ff', defaultVolume: 75, defaultReverbSend: 0.6, octaveShift: 0, pan: 0.2 },
      { type: 'pad-warm', label: 'WARM PAD', color: '#ff9100', defaultVolume: 53, defaultReverbSend: 0.8, octaveShift: 0, pan: 0, attack: 1, release: 1.6, tone: 0.7 },
    ],
  },
  {
    id: 'vintage-wurly-dream',
    name: 'Vintage Wurly Dream',
    category: 'E.Piano',
    description: 'Warm Wurlitzer 200A bathed in sweep pad and shimmer reverb',
    layers: [
      { type: 'electric-piano-wurlitzer', label: 'WURLY', color: '#ff9100', defaultVolume: 110, defaultReverbSend: 0.45, octaveShift: 0, pan: 0, release: 1.2, tone: 0.65 },
      { type: 'pad-sweep', label: 'SWEEP', color: '#aa00ff', defaultVolume: 65, defaultReverbSend: 0.8, octaveShift: 0, pan: 0.15, attack: 2, release: 2, tone: 0.8 },
      { type: 'pad-halo', label: 'SHIMMER', color: '#00e5ff', defaultVolume: 50, defaultReverbSend: 0.85, octaveShift: 1, pan: -0.15, attack: 2.5, release: 2.2 },
    ],
  },
  {
    id: 'stage-rhodes-73',
    name: 'Stage Rhodes 73',
    category: 'E.Piano',
    description: 'Real 1977 Rhodes Mark I Stage 73 with a light string ensemble',
    layers: [
      { type: 'rhodes-mk1', label: 'MK I', color: '#ff5252', defaultVolume: 85, defaultReverbSend: 0.4, octaveShift: 0, pan: 0, release: 0.8, tone: 0.8 },
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 44, defaultReverbSend: 0.65, octaveShift: 0, pan: 0, attack: 0.5, tone: 0.8 },
    ],
  },
  {
    id: 'dx-crystal-ballad',
    name: 'DX7 Crystal Ballad',
    category: 'E.Piano',
    description: 'Pristine 80s FM tines layered with acoustic grand and choir',
    layers: [
      { type: 'dx7-fm', label: 'FM TINES', color: '#2979ff', defaultVolume: 110, defaultReverbSend: 0.5, octaveShift: 0, pan: -0.2, release: 1.2 },
      { type: 'splendid-grand-piano', label: 'GRAND', color: '#00e5ff', defaultVolume: 80, defaultReverbSend: 0.35, octaveShift: 0, pan: 0.2, release: 1.1, tone: 0.6 },
      { type: 'pad-choir', label: 'CHOIR', color: '#ff3d71', defaultVolume: 55, defaultReverbSend: 0.75, octaveShift: 0, pan: 0, attack: 1.5, release: 1.8, tone: 0.85 },
    ],
  },

  // ─── KEYS & MALLETS ───
  {
    id: 'superstition-clav',
    name: 'Superstition Clav',
    category: 'Keys',
    description: 'Funky percussive clavinet with vibraphone resonance',
    layers: [
      { type: 'clavinet', label: 'CLAV', color: '#ff9100', defaultVolume: 120, defaultReverbSend: 0.15, octaveShift: 0, pan: 0, release: 0.4 },
      { type: 'vibraphone', label: 'VIBES', color: '#00e5ff', defaultVolume: 60, defaultReverbSend: 0.35, octaveShift: 0, pan: 0, release: 0.6, tone: 0.9 },
    ],
  },
  {
    id: 'funk-fusion-keys',
    name: 'Funk Fusion Keys',
    category: 'Keys',
    description: 'Groovy clavinet stacked with CP80 and solid electric bass',
    layers: [
      { type: 'clavinet', label: 'CLAV', color: '#ff9100', defaultVolume: 110, defaultReverbSend: 0.2, octaveShift: 0, pan: -0.2, release: 0.45 },
      { type: 'electric-piano-cp80', label: 'CP80', color: '#00e676', defaultVolume: 90, defaultReverbSend: 0.3, octaveShift: 0, pan: 0.2, release: 0.6, tone: 0.9 },
      { type: 'bass', label: 'BASS', color: '#00e676', defaultVolume: 80, defaultReverbSend: 0.1, octaveShift: -1, pan: 0, release: 0.5, tone: 0.8 },
    ],
  },
  {
    id: 'acoustic-folk-keys',
    name: 'Acoustic Folk Keys',
    category: 'Keys',
    description: 'Organic acoustic guitar steel pick layered with grand piano and vibes',
    layers: [
      { type: 'acoustic-guitar-steel', label: 'STEEL GT', color: '#ff9100', defaultVolume: 105, defaultReverbSend: 0.4, octaveShift: 0, pan: -0.2, release: 0.8 },
      { type: 'splendid-grand-piano', label: 'GRAND', color: '#00e5ff', defaultVolume: 95, defaultReverbSend: 0.3, octaveShift: 0, pan: 0.2, release: 0.9, tone: 0.85 },
      { type: 'vibraphone', label: 'VIBES', color: '#00e5ff', defaultVolume: 65, defaultReverbSend: 0.5, octaveShift: 0, pan: 0, release: 0.8, tone: 0.9 },
    ],
  },

  // ─── ORCHESTRAL ───
  {
    id: 'cinematic-orchestra',
    name: 'Cinematic Orchestra',
    category: 'Orchestral',
    description: 'Lush cinematic harp layered with strings and filter sweep',
    layers: [
      { type: 'orchestral-harp', label: 'HARP', color: '#ffd600', defaultVolume: 115, defaultReverbSend: 0.6, octaveShift: 0, pan: 0, release: 1.2 },
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 85, defaultReverbSend: 0.8, octaveShift: 0, pan: -0.2, attack: 0.6, release: 1.5, tone: 0.85 },
      { type: 'pad-sweep', label: 'SWEEP', color: '#aa00ff', defaultVolume: 55, defaultReverbSend: 0.9, octaveShift: -1, pan: 0.2, attack: 2.5, release: 2.2, tone: 0.7 },
    ],
  },
  {
    id: 'adagio-ensemble',
    name: 'Adagio String & Flute',
    category: 'Orchestral',
    description: 'Warm symphonic strings with Mellotron flute and space choir',
    layers: [
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 105, defaultReverbSend: 0.65, octaveShift: 0, pan: -0.15, attack: 1, release: 1.8, tone: 0.8 },
      { type: 'mellotron-flute', label: 'FLUTE', color: '#00e5ff', defaultVolume: 85, defaultReverbSend: 0.6, octaveShift: 0, pan: 0.2, attack: 0.5, release: 1.4, tone: 0.75 },
      { type: 'pad-choir', label: 'CHOIR', color: '#ff3d71', defaultVolume: 60, defaultReverbSend: 0.8, octaveShift: 0, pan: 0, attack: 1.8, release: 1.8, tone: 0.75 },
    ],
  },
  {
    id: 'epic-brass-symphony',
    name: 'Epic Brass & Symphony',
    category: 'Orchestral',
    description: 'Powerful acoustic brass section layered with orchestral strings and harp',
    layers: [
      { type: 'brass-section', label: 'BRASS', color: '#ffd600', defaultVolume: 110, defaultReverbSend: 0.5, octaveShift: 0, pan: 0, attack: 0.08, release: 0.9 },
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 90, defaultReverbSend: 0.7, octaveShift: 0, pan: -0.2, attack: 0.3, release: 1.1, tone: 0.9 },
      { type: 'orchestral-harp', label: 'HARP', color: '#ffd600', defaultVolume: 70, defaultReverbSend: 0.6, octaveShift: 0, pan: 0.2 },
    ],
  },

  // ─── STRINGS ───
  {
    id: 'vintage-tron',
    name: 'Vintage Mellotron',
    category: 'Strings',
    description: 'Classic tape-based 60s Mellotron strings layered with Mellotron flute',
    layers: [
      { type: 'mellotron-strings', label: 'STRINGS', color: '#ff3d71', defaultVolume: 83, defaultReverbSend: 0.5, octaveShift: 0, pan: -0.25, attack: 0.15, tone: 0.7 },
      { type: 'mellotron-flute', label: 'FLUTE', color: '#00e5ff', defaultVolume: 71, defaultReverbSend: 0.6, octaveShift: 0, pan: 0.25, attack: 0.1, tone: 0.8 },
    ],
  },
  {
    id: 'pizz-staccato-strings',
    name: 'Pizzicato Atmosphere',
    category: 'Strings',
    description: 'Delicate plucked pizzicato strings floating on ambient shimmer',
    layers: [
      { type: 'pizzicato-strings', label: 'PIZZ STR', color: '#ffd600', defaultVolume: 115, defaultReverbSend: 0.35, octaveShift: 0, pan: 0, release: 0.5 },
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 70, defaultReverbSend: 0.7, octaveShift: 0, pan: -0.2, attack: 0.8, release: 1.4, tone: 0.8 },
      { type: 'pad-halo', label: 'SHIMMER', color: '#00e5ff', defaultVolume: 60, defaultReverbSend: 0.85, octaveShift: 1, pan: 0.2, attack: 2, release: 2 },
    ],
  },
  {
    id: 'symphonic-hymn',
    name: 'Symphonic Hymn Strings',
    category: 'Strings',
    description: 'Rich orchestral string section layered with sacred drawbar organ',
    layers: [
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 110, defaultReverbSend: 0.6, octaveShift: 0, pan: 0, attack: 0.7, release: 1.6, tone: 0.85 },
      { type: 'organ', label: 'ORGAN', color: '#ff9100', defaultVolume: 75, defaultReverbSend: 0.45, octaveShift: 0, pan: 0, attack: 0.3, release: 1.3, tone: 0.6 },
    ],
  },

  // ─── SYNTHS & BRASS ───
  {
    id: 'power-lead',
    name: '80s Power Lead',
    category: 'Synth',
    description: 'Cutting sawtooth lead stacked with punchy synth brass and FM bite',
    layers: [
      { type: 'nexus-supersaw', label: 'SUPERSAW', color: '#ff007f', defaultVolume: 105, defaultReverbSend: 0.4, octaveShift: 0, pan: 0, release: 0.5 },
      { type: 'synth-brass', label: 'BRASS', color: '#ff9100', defaultVolume: 80, defaultReverbSend: 0.5, octaveShift: -1, pan: 0, attack: 0.03, release: 0.6, tone: 0.9 },
      { type: 'dx7-fm', label: 'FM BITE', color: '#00e676', defaultVolume: 70, defaultReverbSend: 0.3, octaveShift: 0, pan: 0, release: 0.7 },
    ],
  },
  {
    id: 'synth-anthem',
    name: '80s Anthem Brass',
    category: 'Synth',
    description: 'Massive synth brass with sub-octave sweep and poly pad',
    layers: [
      { type: 'synth-brass', label: 'BRASS', color: '#ff9100', defaultVolume: 110, defaultReverbSend: 0.45, octaveShift: 0, pan: 0, attack: 0.06, release: 0.8 },
      { type: 'pad-sweep', label: 'SWEEP', color: '#aa00ff', defaultVolume: 75, defaultReverbSend: 0.7, octaveShift: -1, pan: 0, attack: 1.5, release: 1.8, tone: 0.7 },
      { type: 'pad-polysynth', label: 'POLY PAD', color: '#ff007f', defaultVolume: 65, defaultReverbSend: 0.6, octaveShift: 0, pan: 0, attack: 0.4, release: 1.2, tone: 0.9 },
    ],
  },
  {
    id: 'vangelis-blade',
    name: 'Vangelis Cinematic Lead',
    category: 'Synth',
    description: 'Expressive CS80-style sawtooth lead over brass and deep evolving sweep',
    layers: [
      { type: 'nexus-supersaw', label: 'SUPERSAW', color: '#ff007f', defaultVolume: 110, defaultReverbSend: 0.6, octaveShift: 0, pan: 0, attack: 0.25, release: 1.8 },
      { type: 'brass-section', label: 'BRASS', color: '#ffd600', defaultVolume: 70, defaultReverbSend: 0.5, octaveShift: 0, pan: -0.2, attack: 0.5, release: 1.5, tone: 0.7 },
      { type: 'pad-sweep', label: 'SWEEP', color: '#aa00ff', defaultVolume: 75, defaultReverbSend: 0.85, octaveShift: -1, pan: 0.2, attack: 2, release: 2, tone: 0.75 },
    ],
  },
  {
    id: 'modern-worship-pulse',
    name: 'Modern Worship Pulse',
    category: 'Synth',
    description: 'Bright polysynth pad layered with FM tines and acoustic grand piano',
    layers: [
      { type: 'pad-polysynth', label: 'POLY PAD', color: '#ff007f', defaultVolume: 95, defaultReverbSend: 0.6, octaveShift: 0, pan: -0.2, release: 0.4 },
      { type: 'dx7-fm', label: 'FM TINES', color: '#2979ff', defaultVolume: 85, defaultReverbSend: 0.5, octaveShift: 0, pan: 0.2, release: 0.5 },
      { type: 'splendid-grand-piano', label: 'GRAND', color: '#00e5ff', defaultVolume: 90, defaultReverbSend: 0.35, octaveShift: 0, pan: 0, release: 0.7, tone: 0.9 },
    ],
  },

  // ─── ORGANS ───
  {
    id: 'gospel-organ',
    name: 'Gospel B3 Organ',
    category: 'Organ',
    description: 'Rich drawbar organ layered in octaves with space choir atmosphere',
    layers: [
      { type: 'organ', label: 'DRAWBAR 1', color: '#ff9100', defaultVolume: 110, defaultReverbSend: 0.3, octaveShift: 0, pan: 0, release: 0.5 },
      { type: 'organ', label: 'DRAWBAR 2', color: '#ff9100', defaultVolume: 90, defaultReverbSend: 0.3, octaveShift: -1, pan: 0, release: 0.5, tone: 0.8 },
      { type: 'pad-choir', label: 'CHOIR', color: '#ff3d71', defaultVolume: 65, defaultReverbSend: 0.65, octaveShift: 0, pan: 0, attack: 1, release: 1.4, tone: 0.85 },
    ],
  },
  {
    id: 'cathedral-pipes',
    name: 'Cathedral Pipe Ensemble',
    category: 'Organ',
    description: 'Grand sacred organ combined with orchestral strings and concert harp',
    layers: [
      { type: 'pipe-organ', label: 'PIPE ORGAN', color: '#ff9100', defaultVolume: 115, defaultReverbSend: 0.6, octaveShift: 0, pan: 0, release: 1.6 },
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 80, defaultReverbSend: 0.7, octaveShift: 0, pan: 0, attack: 1.2, release: 1.8, tone: 0.8 },
      { type: 'orchestral-harp', label: 'HARP', color: '#ffd600', defaultVolume: 60, defaultReverbSend: 0.6, octaveShift: 0, pan: 0.2, release: 1.3, tone: 0.9 },
    ],
  },
  {
    id: 'jazz-drawbar-b3',
    name: 'Jazz Drawbar & Vibes',
    category: 'Organ',
    description: 'Smooth jazz drawbar organ with warm resonant vibraphone',
    layers: [
      { type: 'organ', label: 'DRAWBAR', color: '#ff9100', defaultVolume: 110, defaultReverbSend: 0.3, octaveShift: 0, pan: -0.15, release: 0.4, tone: 0.8 },
      { type: 'vibraphone', label: 'VIBES', color: '#00e5ff', defaultVolume: 85, defaultReverbSend: 0.45, octaveShift: 0, pan: 0.2, release: 0.8, tone: 0.9 },
    ],
  },

  {
    id: 'baroque-harpsichord',
    name: 'Baroque Harpsichord & Strings',
    category: 'Orchestral',
    description: 'Flemish harpsichord continuo over a soft chamber string section',
    layers: [
      { type: 'harpsichord', label: 'HARPSICHORD', color: '#ffd600', defaultVolume: 115, defaultReverbSend: 0.35, octaveShift: 0, pan: -0.1, release: 0.7 },
      { type: 'strings-ensemble', label: 'CHAMBER STR', color: '#ff3d71', defaultVolume: 60, defaultReverbSend: 0.55, octaveShift: 0, pan: 0.15, attack: 0.2, release: 0.7, tone: 0.75 },
    ],
  },
  {
    id: 'late-night-tenor-sax',
    name: 'Late Night Tenor Sax',
    category: 'Synth',
    description: 'Breathy tenor sax lead over a warm Mark I Rhodes and fingered bass',
    layers: [
      { type: 'tenor-sax', label: 'TENOR SAX', color: '#ff9100', defaultVolume: 115, defaultReverbSend: 0.4, octaveShift: 0, pan: 0.1, release: 0.8 },
      { type: 'rhodes-mk1', label: 'MK I', color: '#ff5252', defaultVolume: 70, defaultReverbSend: 0.35, octaveShift: -1, pan: -0.2, tone: 0.6 },
      { type: 'bass', label: 'BASS', color: '#00e676', defaultVolume: 75, defaultReverbSend: 0.1, octaveShift: -2, pan: 0, release: 0.6, tone: 0.6 },
    ],
  },

  // ─── PADS & AMBIENCE ───
  {
    id: 'ambient-keys',
    name: 'Ambient Worship Keys',
    category: 'Pad',
    description: 'Deep cinematic pad with shimmering FM bells and warm Wurlitzer',
    layers: [
      { type: 'electric-piano-wurlitzer', label: 'WURLY', color: '#00e676', defaultVolume: 85, defaultReverbSend: 0.6, octaveShift: 0, pan: 0, release: 1.2, tone: 0.6 },
      { type: 'pad-lush', label: 'DEEP PAD', color: '#aa00ff', defaultVolume: 95, defaultReverbSend: 0.9, octaveShift: 0, pan: 0, attack: 1.5, release: 2, tone: 0.8 },
      { type: 'dx7-fm', label: 'BELLS', color: '#2979ff', defaultVolume: 65, defaultReverbSend: 0.8, octaveShift: 1, pan: 0, attack: 0.2, release: 1.4 },
    ],
  },
  {
    id: 'celestial-clouds',
    name: 'Celestial Clouds',
    category: 'Pad',
    description: 'Airy celestial shimmer pad with ethereal choir and harp ripples',
    layers: [
      { type: 'pad-halo', label: 'SHIMMER', color: '#00e5ff', defaultVolume: 100, defaultReverbSend: 0.9, octaveShift: 0, pan: -0.2, attack: 2.5, release: 2.2 },
      { type: 'pad-choir', label: 'CHOIR', color: '#ff3d71', defaultVolume: 80, defaultReverbSend: 0.8, octaveShift: 0, pan: 0.2, attack: 3, release: 2, tone: 0.85 },
      { type: 'orchestral-harp', label: 'HARP', color: '#ffd600', defaultVolume: 70, defaultReverbSend: 0.7, octaveShift: 0, pan: 0, release: 1.5 },
    ],
  },
  {
    id: 'deep-atmosphere-drone',
    name: 'Deep Atmosphere Stack',
    category: 'Pad',
    description: 'Rich warm analog pad with resonant filter sweep and symphonic strings',
    layers: [
      { type: 'pad-warm', label: 'WARM PAD', color: '#ff9100', defaultVolume: 100, defaultReverbSend: 0.8, octaveShift: 0, pan: -0.2, attack: 3, release: 2.5, tone: 0.4 },
      { type: 'pad-sweep', label: 'SWEEP', color: '#aa00ff', defaultVolume: 85, defaultReverbSend: 0.85, octaveShift: -1, pan: 0.2, attack: 4, release: 2.5, tone: 0.6 },
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 70, defaultReverbSend: 0.75, octaveShift: 0, pan: 0, attack: 3, release: 2.5, tone: 0.5 },
    ],
  },

  // ─── KORG WORKSTATION CLASSICS ───
  {
    id: 'korg-m1-universe',
    name: 'Korg M1 Universe & Choir',
    category: 'Korg',
    description: 'The #1 most famous synth sound in history: M1 Piano 16\' + Ooh-Aah Voice + Universe Bells',
    layers: [
      { type: 'korg-m1-piano', label: 'M1 PIANO', color: '#00e5ff', defaultVolume: 110, defaultReverbSend: 0.45, octaveShift: 0, pan: -0.15 },
      { type: 'pad-choir', label: 'OOH-AAH', color: '#ff3d71', defaultVolume: 80, defaultReverbSend: 0.75, octaveShift: 0, pan: 0.2, attack: 1.2, release: 1.6, tone: 0.85 },
      { type: 'pad-halo', label: 'UNIVERSE', color: '#00e5ff', defaultVolume: 65, defaultReverbSend: 0.85, octaveShift: 1, pan: 0, attack: 2, release: 2 },
      { type: 'pad-lush', label: 'ANALOG PAD', color: '#aa00ff', defaultVolume: 55, defaultReverbSend: 0.7, octaveShift: 0, pan: 0, attack: 1.5, release: 1.8, tone: 0.7 },
    ],
  },
  {
    id: 'korg-m1-house-piano',
    name: 'Korg M1 Piano 16\' House Legend',
    category: 'Korg',
    description: 'World-famous 90s dance, rave, and modern gospel punchy piano stack',
    layers: [
      { type: 'korg-m1-piano', label: 'M1 PIANO', color: '#00e5ff', defaultVolume: 120, defaultReverbSend: 0.35, octaveShift: 0, pan: 0, release: 0.5 },
      { type: 'organ', label: 'ORGAN 2', color: '#ff9100', defaultVolume: 75, defaultReverbSend: 0.3, octaveShift: 0, pan: -0.15, release: 0.4, tone: 0.9 },
      { type: 'electric-piano-cp80', label: 'CP80 BITE', color: '#00e676', defaultVolume: 65, defaultReverbSend: 0.25, octaveShift: 0, pan: 0.15, release: 0.5 },
      { type: 'bass', label: 'BASS 1', color: '#00e676', defaultVolume: 60, defaultReverbSend: 0.1, octaveShift: -1, pan: 0, release: 0.4, tone: 0.85 },
    ],
  },
  {
    id: 'korg-triton-anthem',
    name: 'Korg Triton 2000s Anthem Lead',
    category: 'Korg',
    description: 'Signature 2000s Timbaland/Neptunes hip-hop & pop: Saw Lead + Hyper Pad + Pizz Stabs',
    layers: [
      { type: 'nexus-supersaw', label: 'SUPERSAW', color: '#ff007f', defaultVolume: 110, defaultReverbSend: 0.45, octaveShift: 0, pan: 0, attack: 0.02, release: 0.6 },
      { type: 'korg-triton-pad', label: 'HYPER PAD', color: '#aa00ff', defaultVolume: 80, defaultReverbSend: 0.7, octaveShift: 0, pan: -0.2, attack: 1, release: 1.6, tone: 0.85 },
      { type: 'pizzicato-strings', label: 'PIZZ STAB', color: '#ffd600', defaultVolume: 75, defaultReverbSend: 0.4, octaveShift: 0, pan: 0.2, release: 0.6 },
      { type: 'synth-brass', label: 'POWER BRASS', color: '#ff9100', defaultVolume: 70, defaultReverbSend: 0.5, octaveShift: -1, pan: 0, attack: 0.03, release: 0.6, tone: 0.9 },
    ],
  },
  {
    id: 'korg-triton-fusion-ep',
    name: 'Korg Triton Classic Fusion EP',
    category: 'Korg',
    description: 'Smooth Mark I Rhodes layered with Triton airy atmosphere and crystal vibes',
    layers: [
      { type: 'rhodes-mk1', label: 'MK I', color: '#ff5252', defaultVolume: 84, defaultReverbSend: 0.45, octaveShift: 0, pan: -0.15, tone: 0.85 },
      { type: 'korg-triton-pad', label: 'AIR PAD', color: '#aa00ff', defaultVolume: 55, defaultReverbSend: 0.8, octaveShift: 0, pan: 0.2, attack: 1.2, release: 1.6, tone: 0.8 },
      { type: 'vibraphone', label: 'VIBES', color: '#00e5ff', defaultVolume: 44, defaultReverbSend: 0.55, octaveShift: 1, pan: 0 },
    ],
  },
  {
    id: 'korg-wavestation-vector',
    name: 'Korg Wavestation Vector Dreams',
    category: 'Korg',
    description: 'Iconic 1990 evolving vector synth atmosphere with sweeping motion and air flute',
    layers: [
      { type: 'korg-wavestation', label: 'VECTOR PAD', color: '#00e676', defaultVolume: 105, defaultReverbSend: 0.85, octaveShift: 0, pan: -0.2, attack: 1.5, release: 2.5 },
      { type: 'pad-sweep', label: 'WAVESEQUENCE', color: '#aa00ff', defaultVolume: 80, defaultReverbSend: 0.8, octaveShift: -1, pan: 0.2, attack: 3, release: 2.5, tone: 0.65 },
      { type: 'mellotron-flute', label: 'AIR FLUTE', color: '#00e5ff', defaultVolume: 65, defaultReverbSend: 0.7, octaveShift: 0, pan: 0, attack: 1, release: 1.8, tone: 0.8 },
      { type: 'pad-halo', label: 'SHIMMER', color: '#00e5ff', defaultVolume: 60, defaultReverbSend: 0.9, octaveShift: 1, pan: 0, attack: 3, release: 2.2 },
    ],
  },

  // ─── reFX NEXUS MODERN ANTHEMS ───
  {
    id: 'nexus-7-hills-piano',
    name: 'reFX Nexus 7 Hills Stadium Piano',
    category: 'Nexus',
    description: 'The undisputed king of EDM, pop ballad & anthem pianos: Compressed Grand + Wide Detuned Supersaw Pad',
    layers: [
      { type: 'splendid-grand-piano', label: '7 HILLS GRAND', color: '#00e5ff', defaultVolume: 115, defaultReverbSend: 0.35, octaveShift: 0, pan: 0, release: 0.8 },
      { type: 'nexus-supersaw', label: 'SUPERSAW PAD', color: '#ff007f', defaultVolume: 80, defaultReverbSend: 0.75, octaveShift: 0, pan: -0.2, attack: 0.02, release: 0.5, tone: 0.95 },
      { type: 'dx7-fm', label: 'CHIME ATTACK', color: '#2979ff', defaultVolume: 65, defaultReverbSend: 0.6, octaveShift: 1, pan: 0.2, release: 0.8 },
      { type: 'pad-halo', label: 'SHIMMER AIR', color: '#00e5ff', defaultVolume: 55, defaultReverbSend: 0.85, octaveShift: 1, pan: 0, attack: 1.5, release: 1.8 },
    ],
  },
  {
    id: 'nexus-single-pitted-lead',
    name: 'reFX Nexus Single Pitted Supersaw',
    category: 'Nexus',
    description: 'Massive detuned stadium supersaw lead with stereo unison spread and resonant filter riser',
    layers: [
      { type: 'nexus-supersaw', label: 'SUPERSAW LEAD', color: '#ff007f', defaultVolume: 115, defaultReverbSend: 0.5, octaveShift: 0, pan: 0, release: 0.6 },
      { type: 'pad-polysynth', label: 'POLY UNISON', color: '#ff007f', defaultVolume: 80, defaultReverbSend: 0.6, octaveShift: 0, pan: -0.2, attack: 0.2, tone: 0.9 },
      { type: 'synth-brass', label: 'MID PUNCH', color: '#ff9100', defaultVolume: 75, defaultReverbSend: 0.45, octaveShift: -1, pan: 0.2, attack: 0.03, release: 0.6, tone: 0.9 },
      { type: 'pad-sweep', label: 'SWEEP RISER', color: '#aa00ff', defaultVolume: 65, defaultReverbSend: 0.8, octaveShift: 0, pan: 0, attack: 1.5, release: 1.8, tone: 0.8 },
    ],
  },
  {
    id: 'nexus-hollywood-epic-stack',
    name: 'reFX Nexus Epic Brass Stack',
    category: 'Nexus',
    description: 'Powerhouse cinematic trailer brass with soaring symphonic strings and choir stabs',
    layers: [
      { type: 'brass-section', label: 'BRASS', color: '#ffd600', defaultVolume: 120, defaultReverbSend: 0.55, octaveShift: 0, pan: 0, attack: 0.1, release: 1.2 },
      { type: 'strings-ensemble', label: 'STRINGS 8VA', color: '#ff3d71', defaultVolume: 90, defaultReverbSend: 0.7, octaveShift: 1, pan: -0.2, attack: 0.4, release: 1.3, tone: 0.9 },
      { type: 'pad-choir', label: 'REQUIEM CHOIR', color: '#ff3d71', defaultVolume: 75, defaultReverbSend: 0.8, octaveShift: 0, pan: 0.2, attack: 1.2, release: 1.6, tone: 0.85 },
      { type: 'synth-brass', label: 'SUB BRASS', color: '#ffd600', defaultVolume: 70, defaultReverbSend: 0.4, octaveShift: -1, pan: 0, attack: 0.05, release: 0.9, tone: 0.85 },
    ],
  },
  {
    id: 'nexus-dance-bella-pluck',
    name: 'reFX Nexus Bella Dance Pluck',
    category: 'Nexus',
    description: 'Signature punchy percussive EDM dance pluck with crystal vibraphone and floating lush pad',
    layers: [
      { type: 'nexus-pluck', label: 'BELLA PLUCK', color: '#ffd600', defaultVolume: 115, defaultReverbSend: 0.45, octaveShift: 0, pan: 0, release: 0.4 },
      { type: 'vibraphone', label: 'MALLET BELL', color: '#00e5ff', defaultVolume: 80, defaultReverbSend: 0.55, octaveShift: 1, pan: 0.2, release: 0.5 },
      { type: 'pad-lush', label: 'FLOAT PAD', color: '#aa00ff', defaultVolume: 65, defaultReverbSend: 0.85, octaveShift: 0, pan: -0.2, attack: 0.8, release: 1.4, tone: 0.8 },
      { type: 'pizzicato-strings', label: 'PIZZ ATTACK', color: '#ffd600', defaultVolume: 60, defaultReverbSend: 0.35, octaveShift: 0, pan: 0, release: 0.4 },
    ],
  },
  {
    id: 'nexus-chillout-dreams',
    name: 'reFX Nexus Chillout Sweep & Air',
    category: 'Nexus',
    description: 'Deep resonant filter sweep with celestial choir aahs, shimmer air, and warm electric piano',
    layers: [
      { type: 'pad-sweep', label: 'NEXUS SWEEP', color: '#aa00ff', defaultVolume: 105, defaultReverbSend: 0.85, octaveShift: 0, pan: 0, attack: 2.5, release: 2.2, tone: 0.8 },
      { type: 'pad-choir', label: 'AIR CHOIR', color: '#ff3d71', defaultVolume: 85, defaultReverbSend: 0.8, octaveShift: 0, pan: 0.2, attack: 2, release: 2, tone: 0.85 },
      { type: 'pad-halo', label: 'SHIMMER', color: '#00e5ff', defaultVolume: 75, defaultReverbSend: 0.9, octaveShift: 1, pan: -0.2, attack: 3, release: 2.2 },
      { type: 'electric-piano-wurlitzer', label: 'WARM WURLY', color: '#ff9100', defaultVolume: 65, defaultReverbSend: 0.6, octaveShift: 0, pan: 0, release: 1.2, tone: 0.6 },
    ],
  },

  // ─── CLASSIC REGGAETON & URBANO STYLES ───
  {
    id: 'reggaeton-gasolina-lead',
    name: 'Luny Tunes Gasolina Synth',
    category: 'Reggaeton',
    description: 'Iconic 2000s reggaeton portamento saw lead stacked with Latin nylon guitar and pizz stabs',
    layers: [
      { type: 'nexus-supersaw', label: 'SUPERSAW', color: '#ff007f', defaultVolume: 115, defaultReverbSend: 0.35, octaveShift: 0, pan: 0, release: 0.35 },
      { type: 'nylon-guitar', label: 'NYLON GT', color: '#ffd600', defaultVolume: 85, defaultReverbSend: 0.25, octaveShift: 0, pan: -0.2, release: 0.5 },
      { type: 'pizzicato-strings', label: 'PIZZ STAB', color: '#ffd600', defaultVolume: 75, defaultReverbSend: 0.3, octaveShift: 0, pan: 0.2, release: 0.35 },
      { type: 'synth-brass', label: 'SUB BRASS', color: '#ff9100', defaultVolume: 70, defaultReverbSend: 0.2, octaveShift: -1, pan: 0, attack: 0.02, release: 0.4, tone: 0.9 },
    ],
  },
  {
    id: 'reggaeton-tainy-mood-piano',
    name: 'Tainy 808 Mood Piano',
    category: 'Reggaeton',
    description: 'Moody Bad Bunny & Tainy dark felt concert grand with FM bell harmonics and sub atmosphere',
    layers: [
      { type: 'splendid-grand-piano', label: 'MOOD GRAND', color: '#00e5ff', defaultVolume: 115, defaultReverbSend: 0.45, octaveShift: 0, pan: 0, release: 1.2, tone: 0.45 },
      { type: 'dx7-fm', label: 'BELL TINES', color: '#2979ff', defaultVolume: 75, defaultReverbSend: 0.6, octaveShift: 1, pan: 0.2 },
      { type: 'pad-sweep', label: 'URBAN SWEEP', color: '#aa00ff', defaultVolume: 65, defaultReverbSend: 0.8, octaveShift: -1, pan: -0.2, attack: 2, release: 2, tone: 0.7 },
      { type: 'pad-warm', label: 'SUB PAD', color: '#ff9100', defaultVolume: 55, defaultReverbSend: 0.75, octaveShift: 0, pan: 0, attack: 1.5, release: 1.8, tone: 0.55 },
    ],
  },
  {
    id: 'reggaeton-staccato-strings',
    name: 'Reggaeton 2000s Staccato Strings',
    category: 'Reggaeton',
    description: 'The unmistakable rhythmic staccato string stabs from 2000s club hits',
    layers: [
      { type: 'pizzicato-strings', label: 'STACC PIZZ', color: '#ffd600', defaultVolume: 120, defaultReverbSend: 0.25, octaveShift: 0, pan: 0, release: 0.3 },
      { type: 'strings-ensemble', label: 'OCT STRINGS', color: '#ff3d71', defaultVolume: 90, defaultReverbSend: 0.5, octaveShift: 1, pan: -0.15, attack: 0.02, release: 0.4, tone: 0.95 },
      { type: 'brass-section', label: 'HORN STAB', color: '#ffd600', defaultVolume: 75, defaultReverbSend: 0.35, octaveShift: 0, pan: 0.15, release: 0.4 },
      { type: 'synth-brass', label: 'SUB PUNCH', color: '#ff9100', defaultVolume: 70, defaultReverbSend: 0.2, octaveShift: -1, pan: 0, release: 0.35, tone: 0.9 },
    ],
  },
  {
    id: 'reggaeton-urbano-flute',
    name: 'Urbano Trap Flute & Vibes',
    category: 'Reggaeton',
    description: 'Tropical Latin urban flute layered with warm vibraphone and airy choir halo',
    layers: [
      { type: 'mellotron-flute', label: 'URBANO FLT', color: '#00e5ff', defaultVolume: 101, defaultReverbSend: 0.5, octaveShift: 0, pan: 0, release: 0.6, tone: 0.9 },
      { type: 'vibraphone', label: 'VIBES', color: '#00e5ff', defaultVolume: 78, defaultReverbSend: 0.55, octaveShift: 0, pan: 0.2, release: 0.6 },
      { type: 'pad-choir', label: 'AIR CHOIR', color: '#ff3d71', defaultVolume: 60, defaultReverbSend: 0.8, octaveShift: 0, pan: -0.2, attack: 1.4, release: 1.6, tone: 0.85 },
      { type: 'pad-halo', label: 'SHIMMER', color: '#00e5ff', defaultVolume: 51, defaultReverbSend: 0.85, octaveShift: 1, pan: 0, attack: 2, release: 2 },
    ],
  },
  {
    id: 'reggaeton-latin-guitar',
    name: 'Latin Acoustic Pluck Stacker',
    category: 'Reggaeton',
    description: 'Rich Latin classical nylon guitar layered with steel acoustic chords and CP80 bite',
    layers: [
      { type: 'nylon-guitar', label: 'LATIN NYLON', color: '#ffd600', defaultVolume: 115, defaultReverbSend: 0.35, octaveShift: 0, pan: -0.15, release: 0.7 },
      { type: 'acoustic-guitar-steel', label: 'STEEL STRUM', color: '#ff9100', defaultVolume: 85, defaultReverbSend: 0.4, octaveShift: 0, pan: 0.2, release: 0.6 },
      { type: 'electric-piano-cp80', label: 'CP80 TONE', color: '#00e676', defaultVolume: 70, defaultReverbSend: 0.3, octaveShift: 0, pan: 0, release: 0.6, tone: 0.9 },
      { type: 'pad-lush', label: 'WARM AIR', color: '#aa00ff', defaultVolume: 55, defaultReverbSend: 0.7, octaveShift: 0, pan: 0, attack: 1, release: 1.6, tone: 0.8 },
    ],
  },
];
