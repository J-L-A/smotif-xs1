import {
  SplendidGrandPiano,
  Soundfont,
  ElectricPiano,
  Mellotron,
  Reverb,
  CacheStorage,
  type Smplr,
  type LoadProgress,
} from 'smplr';
import { recorder } from './recorder';
import { droneEngine } from './drone';
import { edirolRack } from './edirol';

// ─── Layer Types ──────────────────────────────────────────────

export type LayerType =
  | 'splendid-grand-piano'
  | 'electric-piano-cp80'
  | 'electric-piano-wurlitzer'
  | 'ep-chorus'
  | 'dx7-fm'
  | 'roland-mks20-ep'
  | 'roland-rd1000-ep'
  | 'casio-cz-ep'
  | 'casio-celviano-ep'
  | 'roland-juno-ep'
  | 'korg-m1-piano'
  | 'korg-triton-pad'
  | 'korg-wavestation'
  | 'nexus-supersaw'
  | 'nexus-pluck'
  | 'nexus-hollywood-brass'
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
  | 'synth-lead'
  | 'mellotron-strings'
  | 'mellotron-flute'
  | 'orchestral-harp'
  | 'vibraphone'
  | 'marimba'
  | 'nylon-guitar'
  | 'acoustic-guitar-steel'
  | 'clavinet'
  | 'bass';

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
  { type: 'ep-chorus', name: 'Motif Dyno EP (Chorus)', category: 'Pianos & Keys', defaultColor: '#00e676', defaultLabel: 'CHORUS EP', description: 'Lush chorused electric piano' },
  { type: 'dx7-fm', name: 'DX7 FM Tines', category: 'Pianos & Keys', defaultColor: '#2979ff', defaultLabel: 'FM TINES', description: 'Iconic crystal clear 80s digital EP' },
  { type: 'roland-mks20-ep', name: 'Roland MKS-20 EP 1 (SA Chorus)', category: 'Pianos & Keys', defaultColor: '#00e5ff', defaultLabel: 'MKS-20 EP', description: 'Legendary 80s Structured Adaptive digital EP with rich chorus' },
  { type: 'roland-rd1000-ep', name: 'Roland RD-1000 Ballad EP', category: 'Pianos & Keys', defaultColor: '#2979ff', defaultLabel: 'RD-1000', description: 'Crystal clear Roland gospel & ballad bell tine EP' },
  { type: 'casio-cz-ep', name: 'Casio CZ-101 Phase Distortion EP', category: 'Pianos & Keys', defaultColor: '#ff9100', defaultLabel: 'CZ-101 EP', description: 'Punchy retro 80s phase distortion electric piano' },
  { type: 'casio-celviano-ep', name: 'Casio Celviano Vintage EP', category: 'Pianos & Keys', defaultColor: '#00e676', defaultLabel: 'CASIO EP', description: 'Crisp digital bell EP with signature stereo chorus' },
  { type: 'roland-juno-ep', name: 'Roland Juno-106 Velvet Keys', category: 'Pianos & Keys', defaultColor: '#ff007f', defaultLabel: 'JUNO KEYS', description: 'Warm analog polysynth electric piano with lush chorus II' },
  { type: 'korg-m1-piano', name: 'Korg M1 Piano 16\' (House Legend)', category: 'Pianos & Keys', defaultColor: '#00e5ff', defaultLabel: 'M1 PIANO', description: 'World-famous 1988 punchy digital dance & gospel piano' },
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
  { type: 'orchestral-harp', name: 'Concert Concert Harp', category: 'Strings & Orchestral', defaultColor: '#ffd600', defaultLabel: 'HARP', description: 'Resonant plucked orchestral harp' },
  { type: 'mellotron-strings', name: 'Vintage Tron Strings', category: 'Strings & Orchestral', defaultColor: '#ff3d71', defaultLabel: 'TRON STR', description: 'Tape-based vintage 60s Mellotron strings' },
  { type: 'mellotron-flute', name: 'Vintage Tron Flute', category: 'Strings & Orchestral', defaultColor: '#00e5ff', defaultLabel: 'TRON FLT', description: 'Strawberry Fields vintage tape flute' },

  // Synths & Brass
  { type: 'nexus-supersaw', name: 'reFX Nexus Stadium Supersaw', category: 'Synths & Brass', defaultColor: '#ff007f', defaultLabel: 'SUPERSAW', description: 'Massive detuned unison EDM stadium lead & pad' },
  { type: 'nexus-pluck', name: 'reFX Nexus Bella Dance Pluck', category: 'Synths & Brass', defaultColor: '#ffd600', defaultLabel: 'NEXUS PLK', description: 'Signature punchy percussive EDM dance pluck' },
  { type: 'nexus-hollywood-brass', name: 'reFX Nexus Hollywood Epic Brass', category: 'Synths & Brass', defaultColor: '#ff9100', defaultLabel: 'EPIC BRASS', description: 'Powerhouse cinematic trailer brass section' },
  { type: 'synth-brass', name: 'Motif Synth Brass', category: 'Synths & Brass', defaultColor: '#ff9100', defaultLabel: 'SYN BRASS', description: 'Punchy 80s sawtooth synth brass' },
  { type: 'brass-section', name: 'Acoustic Brass Section', category: 'Synths & Brass', defaultColor: '#ffd600', defaultLabel: 'BRASS', description: 'Dynamic orchestral brass section' },
  { type: 'synth-lead', name: 'Sawtooth Power Lead', category: 'Synths & Brass', defaultColor: '#ff3d00', defaultLabel: 'SAW LEAD', description: 'Cutting solo synth lead with glide feel' },

  // Mallets & Guitars
  { type: 'vibraphone', name: 'Concert Vibraphone', category: 'Mallets & Guitars', defaultColor: '#00e5ff', defaultLabel: 'VIBES', description: 'Warm resonant metal mallet bars' },
  { type: 'marimba', name: 'Percussive Marimba', category: 'Mallets & Guitars', defaultColor: '#ffd600', defaultLabel: 'MARIMBA', description: 'Natural wooden acoustic marimba' },
  { type: 'nylon-guitar', name: 'Acoustic Nylon Guitar', category: 'Mallets & Guitars', defaultColor: '#ffd600', defaultLabel: 'NYLON GT', description: 'Warm classical acoustic guitar' },
  { type: 'acoustic-guitar-steel', name: 'Acoustic Steel Guitar', category: 'Mallets & Guitars', defaultColor: '#ff9100', defaultLabel: 'STEEL GT', description: 'Bright acoustic folk guitar' },

  // Organ & Bass
  { type: 'organ', name: 'Drawbar B3 Organ', category: 'Organ & Bass', defaultColor: '#ff9100', defaultLabel: 'ORGAN', description: 'Vintage gospel tonewheel organ' },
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
  // ─── PIANOS ───
  {
    id: 'worship-master',
    name: 'Worship Master',
    category: 'Piano',
    description: 'Massive 4-layer stack: Grand + CP80 + Strings + Sweep Pad',
    layers: [
      { type: 'splendid-grand-piano', label: 'GRAND', color: '#00e5ff', defaultVolume: 110, defaultReverbSend: 0.3, octaveShift: 0, pan: 0 },
      { type: 'electric-piano-cp80', label: 'CP80', color: '#00e676', defaultVolume: 80, defaultReverbSend: 0.4, octaveShift: 0, pan: 0 },
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 65, defaultReverbSend: 0.6, octaveShift: 0, pan: 0 },
      { type: 'pad-lush', label: 'SWEEP', color: '#aa00ff', defaultVolume: 50, defaultReverbSend: 0.8, octaveShift: 1, pan: 0 },
    ],
  },
  {
    id: 'la-grand',
    name: 'L.A. Studio Grand',
    category: 'Piano',
    description: 'Iconic West Coast layered piano with rich chorus pad and octave strings',
    layers: [
      { type: 'splendid-grand-piano', label: 'PIANO', color: '#00e5ff', defaultVolume: 115, defaultReverbSend: 0.35, octaveShift: 0, pan: 0 },
      { type: 'pad-lush', label: 'CHORUS PAD', color: '#aa00ff', defaultVolume: 75, defaultReverbSend: 0.7, octaveShift: 0, pan: 0 },
      { type: 'strings-ensemble', label: 'STRINGS 8VA', color: '#ff3d71', defaultVolume: 55, defaultReverbSend: 0.5, octaveShift: 1, pan: 0 },
    ],
  },
  {
    id: 'intimate-felt',
    name: 'Intimate Shimmer Grand',
    category: 'Piano',
    description: 'Soft concert piano wrapped in halo shimmer and warm pad',
    layers: [
      { type: 'splendid-grand-piano', label: 'GRAND', color: '#00e5ff', defaultVolume: 110, defaultReverbSend: 0.45, octaveShift: 0, pan: 0 },
      { type: 'pad-halo', label: 'SHIMMER', color: '#00e5ff', defaultVolume: 70, defaultReverbSend: 0.85, octaveShift: 1, pan: 0.2 },
      { type: 'pad-warm', label: 'WARM PAD', color: '#ff9100', defaultVolume: 60, defaultReverbSend: 0.75, octaveShift: 0, pan: -0.2 },
    ],
  },
  {
    id: 'cinematic-ballad',
    name: 'Cinematic Ballad',
    category: 'Piano',
    description: 'Lush ballad piano with symphonic strings and choral breath',
    layers: [
      { type: 'splendid-grand-piano', label: 'PIANO', color: '#00e5ff', defaultVolume: 115, defaultReverbSend: 0.4, octaveShift: 0, pan: 0 },
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 85, defaultReverbSend: 0.7, octaveShift: 0, pan: 0 },
      { type: 'pad-choir', label: 'CHOIR', color: '#ff3d71', defaultVolume: 55, defaultReverbSend: 0.8, octaveShift: 0, pan: 0 },
    ],
  },
  {
    id: 'pop-rock-piano',
    name: 'Pop Rock Stacker',
    category: 'Piano',
    description: 'Punchy acoustic grand layered with CP80 and acoustic steel accents',
    layers: [
      { type: 'splendid-grand-piano', label: 'GRAND', color: '#00e5ff', defaultVolume: 115, defaultReverbSend: 0.2, octaveShift: 0, pan: 0 },
      { type: 'electric-piano-cp80', label: 'CP80', color: '#00e676', defaultVolume: 90, defaultReverbSend: 0.3, octaveShift: 0, pan: -0.15 },
      { type: 'acoustic-guitar-steel', label: 'STEEL GT', color: '#ff9100', defaultVolume: 60, defaultReverbSend: 0.4, octaveShift: 0, pan: 0.2 },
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
    name: 'Roland MKS-20 Gospel Legend',
    category: 'E.Piano',
    description: 'Legendary SA digital EP stack: MKS-20 EP 1 + RD-1000 EP 2 + Space Choir',
    layers: [
      { type: 'roland-mks20-ep', label: 'MKS-20 EP', color: '#00e5ff', defaultVolume: 115, defaultReverbSend: 0.45, octaveShift: 0, pan: -0.15 },
      { type: 'roland-rd1000-ep', label: 'RD-1000', color: '#2979ff', defaultVolume: 85, defaultReverbSend: 0.55, octaveShift: 0, pan: 0.2 },
      { type: 'pad-choir', label: 'CHOIR', color: '#ff3d71', defaultVolume: 65, defaultReverbSend: 0.8, octaveShift: 0, pan: 0 },
      { type: 'pad-lush', label: 'SWEEP', color: '#aa00ff', defaultVolume: 50, defaultReverbSend: 0.85, octaveShift: 1, pan: 0 },
    ],
  },
  {
    id: 'roland-power-ballad',
    name: 'Roland 80s Power Ballad EP',
    category: 'E.Piano',
    description: 'Iconic 80s Whitney/David Foster stack: RD-1000 + Concert Grand + Halo Shimmer',
    layers: [
      { type: 'roland-rd1000-ep', label: 'RD-1000', color: '#2979ff', defaultVolume: 110, defaultReverbSend: 0.5, octaveShift: 0, pan: -0.15 },
      { type: 'splendid-grand-piano', label: 'GRAND', color: '#00e5ff', defaultVolume: 90, defaultReverbSend: 0.35, octaveShift: 0, pan: 0.15 },
      { type: 'pad-halo', label: 'SHIMMER', color: '#00e5ff', defaultVolume: 65, defaultReverbSend: 0.85, octaveShift: 1, pan: 0.2 },
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 60, defaultReverbSend: 0.65, octaveShift: 0, pan: -0.2 },
    ],
  },
  {
    id: 'casio-cz-keys',
    name: 'Casio CZ-101 Phase Keys',
    category: 'E.Piano',
    description: 'Punchy 80s phase distortion digital EP with warm analog pad',
    layers: [
      { type: 'casio-cz-ep', label: 'CZ-101 EP', color: '#ff9100', defaultVolume: 115, defaultReverbSend: 0.35, octaveShift: 0, pan: 0 },
      { type: 'pad-warm', label: 'WARM PAD', color: '#ff9100', defaultVolume: 75, defaultReverbSend: 0.75, octaveShift: 0, pan: -0.15 },
      { type: 'vibraphone', label: 'VIBES', color: '#00e5ff', defaultVolume: 60, defaultReverbSend: 0.5, octaveShift: 1, pan: 0.2 },
    ],
  },
  {
    id: 'casio-celviano-dream',
    name: 'Casio Celviano Shimmer EP',
    category: 'E.Piano',
    description: 'Crisp Casio bell tine electric piano floating on sweep pad',
    layers: [
      { type: 'casio-celviano-ep', label: 'CASIO EP', color: '#00e676', defaultVolume: 110, defaultReverbSend: 0.55, octaveShift: 0, pan: -0.2 },
      { type: 'pad-sweep', label: 'SWEEP', color: '#aa00ff', defaultVolume: 75, defaultReverbSend: 0.85, octaveShift: 0, pan: 0.2 },
      { type: 'mellotron-flute', label: 'FLUTE', color: '#00e5ff', defaultVolume: 60, defaultReverbSend: 0.6, octaveShift: 0, pan: 0 },
    ],
  },
  {
    id: 'roland-juno-velvet',
    name: 'Roland Juno-106 Velvet Keys',
    category: 'E.Piano',
    description: 'Warm analog polysynth electric piano with lush chorus II and FM bite',
    layers: [
      { type: 'roland-juno-ep', label: 'JUNO KEYS', color: '#ff007f', defaultVolume: 110, defaultReverbSend: 0.55, octaveShift: 0, pan: 0 },
      { type: 'dx7-fm', label: 'FM TINES', color: '#2979ff', defaultVolume: 75, defaultReverbSend: 0.45, octaveShift: 0, pan: 0.2 },
      { type: 'pad-warm', label: 'WARM PAD', color: '#ff9100', defaultVolume: 65, defaultReverbSend: 0.8, octaveShift: -1, pan: -0.2 },
    ],
  },
  {
    id: 'tokyo-city-pop',
    name: 'Tokyo 1986 City Pop EP',
    category: 'E.Piano',
    description: 'Vibrant Japanese fusion EP stack: Casio CZ + Roland MKS-20 + Synth Brass',
    layers: [
      { type: 'casio-cz-ep', label: 'CZ-101 EP', color: '#ff9100', defaultVolume: 105, defaultReverbSend: 0.4, octaveShift: 0, pan: -0.25 },
      { type: 'roland-mks20-ep', label: 'MKS-20 EP', color: '#00e5ff', defaultVolume: 95, defaultReverbSend: 0.45, octaveShift: 0, pan: 0.25 },
      { type: 'synth-brass', label: 'BRASS', color: '#ff9100', defaultVolume: 70, defaultReverbSend: 0.5, octaveShift: -1, pan: 0 },
    ],
  },
  {
    id: 'galaxy-ep',
    name: 'Galaxy Dyno EP',
    category: 'E.Piano',
    description: 'Lush chorused electric piano layered with FM tines and warm pad',
    layers: [
      { type: 'ep-chorus', label: 'CHORUS EP', color: '#00e676', defaultVolume: 105, defaultReverbSend: 0.5, octaveShift: 0, pan: -0.2 },
      { type: 'dx7-fm', label: 'FM TINES', color: '#2979ff', defaultVolume: 85, defaultReverbSend: 0.6, octaveShift: 0, pan: 0.2 },
      { type: 'pad-warm', label: 'WARM PAD', color: '#ff9100', defaultVolume: 60, defaultReverbSend: 0.8, octaveShift: 0, pan: 0 },
    ],
  },
  {
    id: 'vintage-wurly-dream',
    name: 'Vintage Wurly Dream',
    category: 'E.Piano',
    description: 'Warm Wurlitzer 200A bathed in sweep pad and shimmer reverb',
    layers: [
      { type: 'electric-piano-wurlitzer', label: 'WURLY', color: '#ff9100', defaultVolume: 110, defaultReverbSend: 0.45, octaveShift: 0, pan: 0 },
      { type: 'pad-sweep', label: 'SWEEP', color: '#aa00ff', defaultVolume: 65, defaultReverbSend: 0.8, octaveShift: 0, pan: 0.15 },
      { type: 'pad-halo', label: 'SHIMMER', color: '#00e5ff', defaultVolume: 50, defaultReverbSend: 0.85, octaveShift: 1, pan: -0.15 },
    ],
  },
  {
    id: 'stage-rhodes-73',
    name: 'Stage Rhodes 73',
    category: 'E.Piano',
    description: 'Classic bell-like chorused electric piano with string ensemble',
    layers: [
      { type: 'ep-chorus', label: 'RHODES', color: '#00e676', defaultVolume: 115, defaultReverbSend: 0.4, octaveShift: 0, pan: 0 },
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 60, defaultReverbSend: 0.65, octaveShift: 0, pan: 0 },
    ],
  },
  {
    id: 'dx-crystal-ballad',
    name: 'DX7 Crystal Ballad',
    category: 'E.Piano',
    description: 'Pristine 80s FM tines layered with acoustic grand and choir',
    layers: [
      { type: 'dx7-fm', label: 'FM TINES', color: '#2979ff', defaultVolume: 110, defaultReverbSend: 0.5, octaveShift: 0, pan: -0.2 },
      { type: 'splendid-grand-piano', label: 'GRAND', color: '#00e5ff', defaultVolume: 80, defaultReverbSend: 0.35, octaveShift: 0, pan: 0.2 },
      { type: 'pad-choir', label: 'CHOIR', color: '#ff3d71', defaultVolume: 55, defaultReverbSend: 0.75, octaveShift: 0, pan: 0 },
    ],
  },

  // ─── KEYS & MALLETS ───
  {
    id: 'superstition-clav',
    name: 'Superstition Clav',
    category: 'Keys',
    description: 'Funky percussive clavinet with vibraphone resonance',
    layers: [
      { type: 'clavinet', label: 'CLAV', color: '#ff9100', defaultVolume: 120, defaultReverbSend: 0.15, octaveShift: 0, pan: 0 },
      { type: 'vibraphone', label: 'VIBES', color: '#00e5ff', defaultVolume: 60, defaultReverbSend: 0.35, octaveShift: 0, pan: 0 },
    ],
  },
  {
    id: 'funk-fusion-keys',
    name: 'Funk Fusion Keys',
    category: 'Keys',
    description: 'Groovy clavinet stacked with CP80 and solid electric bass',
    layers: [
      { type: 'clavinet', label: 'CLAV', color: '#ff9100', defaultVolume: 110, defaultReverbSend: 0.2, octaveShift: 0, pan: -0.2 },
      { type: 'electric-piano-cp80', label: 'CP80', color: '#00e676', defaultVolume: 90, defaultReverbSend: 0.3, octaveShift: 0, pan: 0.2 },
      { type: 'bass', label: 'BASS', color: '#00e676', defaultVolume: 80, defaultReverbSend: 0.1, octaveShift: -1, pan: 0 },
    ],
  },
  {
    id: 'acoustic-folk-keys',
    name: 'Acoustic Folk Keys',
    category: 'Keys',
    description: 'Organic acoustic guitar steel pick layered with grand piano and vibes',
    layers: [
      { type: 'acoustic-guitar-steel', label: 'STEEL GT', color: '#ff9100', defaultVolume: 105, defaultReverbSend: 0.4, octaveShift: 0, pan: -0.2 },
      { type: 'splendid-grand-piano', label: 'GRAND', color: '#00e5ff', defaultVolume: 95, defaultReverbSend: 0.3, octaveShift: 0, pan: 0.2 },
      { type: 'vibraphone', label: 'VIBES', color: '#00e5ff', defaultVolume: 65, defaultReverbSend: 0.5, octaveShift: 0, pan: 0 },
    ],
  },

  // ─── ORCHESTRAL ───
  {
    id: 'cinematic-orchestra',
    name: 'Cinematic Orchestra',
    category: 'Orchestral',
    description: 'Lush cinematic harp layered with strings and filter sweep',
    layers: [
      { type: 'orchestral-harp', label: 'HARP', color: '#ffd600', defaultVolume: 115, defaultReverbSend: 0.6, octaveShift: 0, pan: 0 },
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 85, defaultReverbSend: 0.8, octaveShift: 0, pan: -0.2 },
      { type: 'pad-sweep', label: 'SWEEP', color: '#aa00ff', defaultVolume: 55, defaultReverbSend: 0.9, octaveShift: -1, pan: 0.2 },
    ],
  },
  {
    id: 'adagio-ensemble',
    name: 'Adagio String & Flute',
    category: 'Orchestral',
    description: 'Warm symphonic strings with Mellotron flute and space choir',
    layers: [
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 105, defaultReverbSend: 0.65, octaveShift: 0, pan: -0.15 },
      { type: 'mellotron-flute', label: 'FLUTE', color: '#00e5ff', defaultVolume: 85, defaultReverbSend: 0.6, octaveShift: 0, pan: 0.2 },
      { type: 'pad-choir', label: 'CHOIR', color: '#ff3d71', defaultVolume: 60, defaultReverbSend: 0.8, octaveShift: 0, pan: 0 },
    ],
  },
  {
    id: 'epic-brass-symphony',
    name: 'Epic Brass & Symphony',
    category: 'Orchestral',
    description: 'Powerful acoustic brass section layered with orchestral strings and harp',
    layers: [
      { type: 'brass-section', label: 'BRASS', color: '#ffd600', defaultVolume: 110, defaultReverbSend: 0.5, octaveShift: 0, pan: 0 },
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 90, defaultReverbSend: 0.7, octaveShift: 0, pan: -0.2 },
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
      { type: 'mellotron-strings', label: 'STRINGS', color: '#ff3d71', defaultVolume: 105, defaultReverbSend: 0.5, octaveShift: 0, pan: -0.25 },
      { type: 'mellotron-flute', label: 'FLUTE', color: '#00e5ff', defaultVolume: 90, defaultReverbSend: 0.6, octaveShift: 0, pan: 0.25 },
    ],
  },
  {
    id: 'pizz-staccato-strings',
    name: 'Pizzicato Atmosphere',
    category: 'Strings',
    description: 'Delicate plucked pizzicato strings floating on ambient shimmer',
    layers: [
      { type: 'pizzicato-strings', label: 'PIZZ STR', color: '#ffd600', defaultVolume: 115, defaultReverbSend: 0.35, octaveShift: 0, pan: 0 },
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 70, defaultReverbSend: 0.7, octaveShift: 0, pan: -0.2 },
      { type: 'pad-halo', label: 'SHIMMER', color: '#00e5ff', defaultVolume: 60, defaultReverbSend: 0.85, octaveShift: 1, pan: 0.2 },
    ],
  },
  {
    id: 'symphonic-hymn',
    name: 'Symphonic Hymn Strings',
    category: 'Strings',
    description: 'Rich orchestral string section layered with sacred drawbar organ',
    layers: [
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 110, defaultReverbSend: 0.6, octaveShift: 0, pan: 0 },
      { type: 'organ', label: 'ORGAN', color: '#ff9100', defaultVolume: 75, defaultReverbSend: 0.45, octaveShift: 0, pan: 0 },
    ],
  },

  // ─── SYNTHS & BRASS ───
  {
    id: 'power-lead',
    name: '80s Power Lead',
    category: 'Synth',
    description: 'Cutting sawtooth lead stacked with punchy synth brass and FM bite',
    layers: [
      { type: 'synth-lead', label: 'SAW LEAD', color: '#ff3d00', defaultVolume: 105, defaultReverbSend: 0.4, octaveShift: 0, pan: 0 },
      { type: 'synth-brass', label: 'BRASS', color: '#ff9100', defaultVolume: 80, defaultReverbSend: 0.5, octaveShift: -1, pan: 0 },
      { type: 'dx7-fm', label: 'FM BITE', color: '#00e676', defaultVolume: 70, defaultReverbSend: 0.3, octaveShift: 0, pan: 0 },
    ],
  },
  {
    id: 'synth-anthem',
    name: '80s Anthem Brass',
    category: 'Synth',
    description: 'Massive synth brass with sub-octave sweep and poly pad',
    layers: [
      { type: 'synth-brass', label: 'BRASS', color: '#ff9100', defaultVolume: 110, defaultReverbSend: 0.45, octaveShift: 0, pan: 0 },
      { type: 'pad-sweep', label: 'SWEEP', color: '#aa00ff', defaultVolume: 75, defaultReverbSend: 0.7, octaveShift: -1, pan: 0 },
      { type: 'pad-polysynth', label: 'POLY PAD', color: '#ff007f', defaultVolume: 65, defaultReverbSend: 0.6, octaveShift: 0, pan: 0 },
    ],
  },
  {
    id: 'vangelis-blade',
    name: 'Vangelis Cinematic Lead',
    category: 'Synth',
    description: 'Expressive CS80-style sawtooth lead over brass and deep evolving sweep',
    layers: [
      { type: 'synth-lead', label: 'LEAD', color: '#ff3d00', defaultVolume: 110, defaultReverbSend: 0.6, octaveShift: 0, pan: 0 },
      { type: 'brass-section', label: 'BRASS', color: '#ffd600', defaultVolume: 70, defaultReverbSend: 0.5, octaveShift: 0, pan: -0.2 },
      { type: 'pad-sweep', label: 'SWEEP', color: '#aa00ff', defaultVolume: 75, defaultReverbSend: 0.85, octaveShift: -1, pan: 0.2 },
    ],
  },
  {
    id: 'modern-worship-pulse',
    name: 'Modern Worship Pulse',
    category: 'Synth',
    description: 'Bright polysynth pad layered with FM tines and acoustic grand piano',
    layers: [
      { type: 'pad-polysynth', label: 'POLY PAD', color: '#ff007f', defaultVolume: 95, defaultReverbSend: 0.6, octaveShift: 0, pan: -0.2 },
      { type: 'dx7-fm', label: 'FM TINES', color: '#2979ff', defaultVolume: 85, defaultReverbSend: 0.5, octaveShift: 0, pan: 0.2 },
      { type: 'splendid-grand-piano', label: 'GRAND', color: '#00e5ff', defaultVolume: 90, defaultReverbSend: 0.35, octaveShift: 0, pan: 0 },
    ],
  },

  // ─── ORGANS ───
  {
    id: 'gospel-organ',
    name: 'Gospel B3 Organ',
    category: 'Organ',
    description: 'Rich drawbar organ layered in octaves with space choir atmosphere',
    layers: [
      { type: 'organ', label: 'DRAWBAR 1', color: '#ff9100', defaultVolume: 110, defaultReverbSend: 0.3, octaveShift: 0, pan: 0 },
      { type: 'organ', label: 'DRAWBAR 2', color: '#ff9100', defaultVolume: 90, defaultReverbSend: 0.3, octaveShift: -1, pan: 0 },
      { type: 'pad-choir', label: 'CHOIR', color: '#ff3d71', defaultVolume: 65, defaultReverbSend: 0.65, octaveShift: 0, pan: 0 },
    ],
  },
  {
    id: 'cathedral-pipes',
    name: 'Cathedral Pipe Ensemble',
    category: 'Organ',
    description: 'Grand sacred organ combined with orchestral strings and concert harp',
    layers: [
      { type: 'organ', label: 'PIPE ORGAN', color: '#ff9100', defaultVolume: 115, defaultReverbSend: 0.5, octaveShift: 0, pan: 0 },
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 80, defaultReverbSend: 0.7, octaveShift: 0, pan: 0 },
      { type: 'orchestral-harp', label: 'HARP', color: '#ffd600', defaultVolume: 60, defaultReverbSend: 0.6, octaveShift: 0, pan: 0.2 },
    ],
  },
  {
    id: 'jazz-drawbar-b3',
    name: 'Jazz Drawbar & Vibes',
    category: 'Organ',
    description: 'Smooth jazz drawbar organ with warm resonant vibraphone',
    layers: [
      { type: 'organ', label: 'DRAWBAR', color: '#ff9100', defaultVolume: 110, defaultReverbSend: 0.3, octaveShift: 0, pan: -0.15 },
      { type: 'vibraphone', label: 'VIBES', color: '#00e5ff', defaultVolume: 85, defaultReverbSend: 0.45, octaveShift: 0, pan: 0.2 },
    ],
  },

  // ─── PADS & AMBIENCE ───
  {
    id: 'ambient-keys',
    name: 'Ambient Worship Keys',
    category: 'Pad',
    description: 'Deep cinematic pad with shimmering FM bells and warm Wurlitzer',
    layers: [
      { type: 'electric-piano-wurlitzer', label: 'WURLY', color: '#00e676', defaultVolume: 85, defaultReverbSend: 0.6, octaveShift: 0, pan: 0 },
      { type: 'pad-lush', label: 'DEEP PAD', color: '#aa00ff', defaultVolume: 95, defaultReverbSend: 0.9, octaveShift: 0, pan: 0 },
      { type: 'dx7-fm', label: 'BELLS', color: '#2979ff', defaultVolume: 65, defaultReverbSend: 0.8, octaveShift: 1, pan: 0 },
    ],
  },
  {
    id: 'celestial-clouds',
    name: 'Celestial Clouds',
    category: 'Pad',
    description: 'Airy celestial shimmer pad with ethereal choir and harp ripples',
    layers: [
      { type: 'pad-halo', label: 'SHIMMER', color: '#00e5ff', defaultVolume: 100, defaultReverbSend: 0.9, octaveShift: 0, pan: -0.2 },
      { type: 'pad-choir', label: 'CHOIR', color: '#ff3d71', defaultVolume: 80, defaultReverbSend: 0.8, octaveShift: 0, pan: 0.2 },
      { type: 'orchestral-harp', label: 'HARP', color: '#ffd600', defaultVolume: 70, defaultReverbSend: 0.7, octaveShift: 0, pan: 0 },
    ],
  },
  {
    id: 'deep-atmosphere-drone',
    name: 'Deep Atmosphere Stack',
    category: 'Pad',
    description: 'Rich warm analog pad with resonant filter sweep and symphonic strings',
    layers: [
      { type: 'pad-warm', label: 'WARM PAD', color: '#ff9100', defaultVolume: 100, defaultReverbSend: 0.8, octaveShift: 0, pan: -0.2 },
      { type: 'pad-sweep', label: 'SWEEP', color: '#aa00ff', defaultVolume: 85, defaultReverbSend: 0.85, octaveShift: -1, pan: 0.2 },
      { type: 'strings-ensemble', label: 'STRINGS', color: '#ff3d71', defaultVolume: 70, defaultReverbSend: 0.75, octaveShift: 0, pan: 0 },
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
      { type: 'pad-choir', label: 'OOH-AAH', color: '#ff3d71', defaultVolume: 80, defaultReverbSend: 0.75, octaveShift: 0, pan: 0.2 },
      { type: 'pad-halo', label: 'UNIVERSE', color: '#00e5ff', defaultVolume: 65, defaultReverbSend: 0.85, octaveShift: 1, pan: 0 },
      { type: 'pad-lush', label: 'ANALOG PAD', color: '#aa00ff', defaultVolume: 55, defaultReverbSend: 0.7, octaveShift: 0, pan: 0 },
    ],
  },
  {
    id: 'korg-m1-house-piano',
    name: 'Korg M1 Piano 16\' House Legend',
    category: 'Korg',
    description: 'World-famous 90s dance, rave, and modern gospel punchy piano stack',
    layers: [
      { type: 'korg-m1-piano', label: 'M1 PIANO', color: '#00e5ff', defaultVolume: 120, defaultReverbSend: 0.35, octaveShift: 0, pan: 0 },
      { type: 'organ', label: 'ORGAN 2', color: '#ff9100', defaultVolume: 75, defaultReverbSend: 0.3, octaveShift: 0, pan: -0.15 },
      { type: 'electric-piano-cp80', label: 'CP80 BITE', color: '#00e676', defaultVolume: 65, defaultReverbSend: 0.25, octaveShift: 0, pan: 0.15 },
      { type: 'bass', label: 'BASS 1', color: '#00e676', defaultVolume: 60, defaultReverbSend: 0.1, octaveShift: -1, pan: 0 },
    ],
  },
  {
    id: 'korg-triton-anthem',
    name: 'Korg Triton 2000s Anthem Lead',
    category: 'Korg',
    description: 'Signature 2000s Timbaland/Neptunes hip-hop & pop: Saw Lead + Hyper Pad + Pizz Stabs',
    layers: [
      { type: 'synth-lead', label: 'TRITON SAW', color: '#ff3d00', defaultVolume: 110, defaultReverbSend: 0.45, octaveShift: 0, pan: 0 },
      { type: 'korg-triton-pad', label: 'HYPER PAD', color: '#aa00ff', defaultVolume: 80, defaultReverbSend: 0.7, octaveShift: 0, pan: -0.2 },
      { type: 'pizzicato-strings', label: 'PIZZ STAB', color: '#ffd600', defaultVolume: 75, defaultReverbSend: 0.4, octaveShift: 0, pan: 0.2 },
      { type: 'synth-brass', label: 'POWER BRASS', color: '#ff9100', defaultVolume: 70, defaultReverbSend: 0.5, octaveShift: -1, pan: 0 },
    ],
  },
  {
    id: 'korg-triton-fusion-ep',
    name: 'Korg Triton Classic Fusion EP',
    category: 'Korg',
    description: 'Smooth chorused studio electric piano layered with Triton airy atmosphere and crystal vibes',
    layers: [
      { type: 'ep-chorus', label: 'TRITON EP', color: '#00e676', defaultVolume: 115, defaultReverbSend: 0.45, octaveShift: 0, pan: -0.15 },
      { type: 'korg-triton-pad', label: 'AIR PAD', color: '#aa00ff', defaultVolume: 75, defaultReverbSend: 0.8, octaveShift: 0, pan: 0.2 },
      { type: 'vibraphone', label: 'VIBES', color: '#00e5ff', defaultVolume: 60, defaultReverbSend: 0.55, octaveShift: 1, pan: 0 },
    ],
  },
  {
    id: 'korg-wavestation-vector',
    name: 'Korg Wavestation Vector Dreams',
    category: 'Korg',
    description: 'Iconic 1990 evolving vector synth atmosphere with sweeping motion and air flute',
    layers: [
      { type: 'korg-wavestation', label: 'VECTOR PAD', color: '#00e676', defaultVolume: 105, defaultReverbSend: 0.85, octaveShift: 0, pan: -0.2 },
      { type: 'pad-sweep', label: 'WAVESEQUENCE', color: '#aa00ff', defaultVolume: 80, defaultReverbSend: 0.8, octaveShift: -1, pan: 0.2 },
      { type: 'mellotron-flute', label: 'AIR FLUTE', color: '#00e5ff', defaultVolume: 65, defaultReverbSend: 0.7, octaveShift: 0, pan: 0 },
      { type: 'pad-halo', label: 'SHIMMER', color: '#00e5ff', defaultVolume: 60, defaultReverbSend: 0.9, octaveShift: 1, pan: 0 },
    ],
  },

  // ─── reFX NEXUS MODERN ANTHEMS ───
  {
    id: 'nexus-7-hills-piano',
    name: 'reFX Nexus 7 Hills Stadium Piano',
    category: 'Nexus',
    description: 'The undisputed king of EDM, pop ballad & anthem pianos: Compressed Grand + Wide Detuned Supersaw Pad',
    layers: [
      { type: 'splendid-grand-piano', label: '7 HILLS GRAND', color: '#00e5ff', defaultVolume: 115, defaultReverbSend: 0.35, octaveShift: 0, pan: 0 },
      { type: 'nexus-supersaw', label: 'SUPERSAW PAD', color: '#ff007f', defaultVolume: 80, defaultReverbSend: 0.75, octaveShift: 0, pan: -0.2 },
      { type: 'dx7-fm', label: 'CHIME ATTACK', color: '#2979ff', defaultVolume: 65, defaultReverbSend: 0.6, octaveShift: 1, pan: 0.2 },
      { type: 'pad-halo', label: 'SHIMMER AIR', color: '#00e5ff', defaultVolume: 55, defaultReverbSend: 0.85, octaveShift: 1, pan: 0 },
    ],
  },
  {
    id: 'nexus-single-pitted-lead',
    name: 'reFX Nexus Single Pitted Supersaw',
    category: 'Nexus',
    description: 'Massive detuned stadium supersaw lead with stereo unison spread and resonant filter riser',
    layers: [
      { type: 'nexus-supersaw', label: 'SUPERSAW LEAD', color: '#ff007f', defaultVolume: 115, defaultReverbSend: 0.5, octaveShift: 0, pan: 0 },
      { type: 'pad-polysynth', label: 'POLY UNISON', color: '#ff007f', defaultVolume: 80, defaultReverbSend: 0.6, octaveShift: 0, pan: -0.2 },
      { type: 'synth-brass', label: 'MID PUNCH', color: '#ff9100', defaultVolume: 75, defaultReverbSend: 0.45, octaveShift: -1, pan: 0.2 },
      { type: 'pad-sweep', label: 'SWEEP RISER', color: '#aa00ff', defaultVolume: 65, defaultReverbSend: 0.8, octaveShift: 0, pan: 0 },
    ],
  },
  {
    id: 'nexus-hollywood-epic-stack',
    name: 'reFX Nexus Hollywood Epic Brass',
    category: 'Nexus',
    description: 'Powerhouse cinematic trailer brass with soaring symphonic strings and choir stabs',
    layers: [
      { type: 'nexus-hollywood-brass', label: 'HOLLYWOOD BRASS', color: '#ff9100', defaultVolume: 120, defaultReverbSend: 0.55, octaveShift: 0, pan: 0 },
      { type: 'strings-ensemble', label: 'STRINGS 8VA', color: '#ff3d71', defaultVolume: 90, defaultReverbSend: 0.7, octaveShift: 1, pan: -0.2 },
      { type: 'pad-choir', label: 'REQUIEM CHOIR', color: '#ff3d71', defaultVolume: 75, defaultReverbSend: 0.8, octaveShift: 0, pan: 0.2 },
      { type: 'synth-brass', label: 'SUB BRASS', color: '#ffd600', defaultVolume: 70, defaultReverbSend: 0.4, octaveShift: -1, pan: 0 },
    ],
  },
  {
    id: 'nexus-dance-bella-pluck',
    name: 'reFX Nexus Bella Dance Pluck',
    category: 'Nexus',
    description: 'Signature punchy percussive EDM dance pluck with crystal vibraphone and floating lush pad',
    layers: [
      { type: 'nexus-pluck', label: 'BELLA PLUCK', color: '#ffd600', defaultVolume: 115, defaultReverbSend: 0.45, octaveShift: 0, pan: 0 },
      { type: 'vibraphone', label: 'MALLET BELL', color: '#00e5ff', defaultVolume: 80, defaultReverbSend: 0.55, octaveShift: 1, pan: 0.2 },
      { type: 'pad-lush', label: 'FLOAT PAD', color: '#aa00ff', defaultVolume: 65, defaultReverbSend: 0.85, octaveShift: 0, pan: -0.2 },
      { type: 'pizzicato-strings', label: 'PIZZ ATTACK', color: '#ffd600', defaultVolume: 60, defaultReverbSend: 0.35, octaveShift: 0, pan: 0 },
    ],
  },
  {
    id: 'nexus-chillout-dreams',
    name: 'reFX Nexus Chillout Sweep & Air',
    category: 'Nexus',
    description: 'Deep resonant filter sweep with celestial choir aahs, shimmer air, and warm electric piano',
    layers: [
      { type: 'pad-sweep', label: 'NEXUS SWEEP', color: '#aa00ff', defaultVolume: 105, defaultReverbSend: 0.85, octaveShift: 0, pan: 0 },
      { type: 'pad-choir', label: 'AIR CHOIR', color: '#ff3d71', defaultVolume: 85, defaultReverbSend: 0.8, octaveShift: 0, pan: 0.2 },
      { type: 'pad-halo', label: 'SHIMMER', color: '#00e5ff', defaultVolume: 75, defaultReverbSend: 0.9, octaveShift: 1, pan: -0.2 },
      { type: 'electric-piano-wurlitzer', label: 'WARM WURLY', color: '#ff9100', defaultVolume: 65, defaultReverbSend: 0.6, octaveShift: 0, pan: 0 },
    ],
  },

  // ─── CLASSIC REGGAETON & URBANO STYLES ───
  {
    id: 'reggaeton-gasolina-lead',
    name: 'Luny Tunes Gasolina Synth',
    category: 'Reggaeton',
    description: 'Iconic 2000s reggaeton portamento saw lead stacked with Latin nylon guitar and pizz stabs',
    layers: [
      { type: 'synth-lead', label: 'LUNY LEAD', color: '#ff3d00', defaultVolume: 115, defaultReverbSend: 0.35, octaveShift: 0, pan: 0 },
      { type: 'nylon-guitar', label: 'NYLON GT', color: '#ffd600', defaultVolume: 85, defaultReverbSend: 0.25, octaveShift: 0, pan: -0.2 },
      { type: 'pizzicato-strings', label: 'PIZZ STAB', color: '#ffd600', defaultVolume: 75, defaultReverbSend: 0.3, octaveShift: 0, pan: 0.2 },
      { type: 'synth-brass', label: 'SUB BRASS', color: '#ff9100', defaultVolume: 70, defaultReverbSend: 0.2, octaveShift: -1, pan: 0 },
    ],
  },
  {
    id: 'reggaeton-tainy-mood-piano',
    name: 'Tainy 808 Mood Piano',
    category: 'Reggaeton',
    description: 'Moody Bad Bunny & Tainy dark felt concert grand with FM bell harmonics and sub atmosphere',
    layers: [
      { type: 'splendid-grand-piano', label: 'MOOD GRAND', color: '#00e5ff', defaultVolume: 115, defaultReverbSend: 0.45, octaveShift: 0, pan: 0 },
      { type: 'dx7-fm', label: 'BELL TINES', color: '#2979ff', defaultVolume: 75, defaultReverbSend: 0.6, octaveShift: 1, pan: 0.2 },
      { type: 'pad-sweep', label: 'URBAN SWEEP', color: '#aa00ff', defaultVolume: 65, defaultReverbSend: 0.8, octaveShift: -1, pan: -0.2 },
      { type: 'pad-warm', label: 'SUB PAD', color: '#ff9100', defaultVolume: 55, defaultReverbSend: 0.75, octaveShift: 0, pan: 0 },
    ],
  },
  {
    id: 'reggaeton-perreo-strings',
    name: 'Perreo 2000s Staccato Strings',
    category: 'Reggaeton',
    description: 'The unmistakable rhythmic staccato string stabs from 2000s perreo club hits',
    layers: [
      { type: 'pizzicato-strings', label: 'PERREO PIZZ', color: '#ffd600', defaultVolume: 120, defaultReverbSend: 0.25, octaveShift: 0, pan: 0 },
      { type: 'strings-ensemble', label: 'OCT STRINGS', color: '#ff3d71', defaultVolume: 90, defaultReverbSend: 0.5, octaveShift: 1, pan: -0.15 },
      { type: 'brass-section', label: 'HORN STAB', color: '#ffd600', defaultVolume: 75, defaultReverbSend: 0.35, octaveShift: 0, pan: 0.15 },
      { type: 'synth-brass', label: 'SUB PUNCH', color: '#ff9100', defaultVolume: 70, defaultReverbSend: 0.2, octaveShift: -1, pan: 0 },
    ],
  },
  {
    id: 'reggaeton-urbano-flute',
    name: 'Urbano Trap Flute & Vibes',
    category: 'Reggaeton',
    description: 'Tropical Latin urban flute layered with warm vibraphone and airy choir halo',
    layers: [
      { type: 'mellotron-flute', label: 'URBANO FLT', color: '#00e5ff', defaultVolume: 110, defaultReverbSend: 0.5, octaveShift: 0, pan: 0 },
      { type: 'vibraphone', label: 'VIBES', color: '#00e5ff', defaultVolume: 85, defaultReverbSend: 0.55, octaveShift: 0, pan: 0.2 },
      { type: 'pad-choir', label: 'AIR CHOIR', color: '#ff3d71', defaultVolume: 65, defaultReverbSend: 0.8, octaveShift: 0, pan: -0.2 },
      { type: 'pad-halo', label: 'SHIMMER', color: '#00e5ff', defaultVolume: 55, defaultReverbSend: 0.85, octaveShift: 1, pan: 0 },
    ],
  },
  {
    id: 'reggaeton-latin-guitar',
    name: 'Latin Acoustic Pluck Stacker',
    category: 'Reggaeton',
    description: 'Rich Latin classical nylon guitar layered with steel acoustic chords and CP80 bite',
    layers: [
      { type: 'nylon-guitar', label: 'LATIN NYLON', color: '#ffd600', defaultVolume: 115, defaultReverbSend: 0.35, octaveShift: 0, pan: -0.15 },
      { type: 'acoustic-guitar-steel', label: 'STEEL STRUM', color: '#ff9100', defaultVolume: 85, defaultReverbSend: 0.4, octaveShift: 0, pan: 0.2 },
      { type: 'electric-piano-cp80', label: 'CP80 TONE', color: '#00e676', defaultVolume: 70, defaultReverbSend: 0.3, octaveShift: 0, pan: 0 },
      { type: 'pad-lush', label: 'WARM AIR', color: '#aa00ff', defaultVolume: 55, defaultReverbSend: 0.7, octaveShift: 0, pan: 0 },
    ],
  },
];

// ─── Engine ───────────────────────────────────────────────────

export class SynthEngine {
  private ctx: AudioContext | null = null;
  private reverb: ReturnType<typeof Reverb> | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private analyserData: Float32Array | null = null;
  private instrumentCache: Map<string, Smplr> = new Map();
  private storage = CacheStorage('motif-xs8');

  private _layers: LayerState[] = [];
  private _isInitialized = false;
  private _masterVolume = 100; // 0-127
  private _decay = 64; // 0-127 (controls voice release time & reverb decay)
  private _globalTranspose = 0; // -12 to +12
  private _sustain = false;
  private _sustainedNotes: Set<number> = new Set();
  
  // Tracks input note -> array of actual MIDI notes triggered (per layer)
  private _playingNotes: Map<number, number[]> = new Map();

  private onLoadProgressCb: ((layerIdx: number, progress: LoadProgress) => void) | null = null;
  private onLayersChangedCb: ((layers: LayerState[]) => void) | null = null;

  get isInitialized() { return this._isInitialized; }
  get layers() { return this._layers; }
  get masterVolume() { return this._masterVolume; }
  get decay() { return this._decay; }
  get sustain() { return this._sustain; }
  get transpose() { return this._globalTranspose; }
  get audioContext() { return this.ctx; }
  get masterGainNode() { return this.masterGain; }

  setOnLoadProgress(cb: (layerIdx: number, progress: LoadProgress) => void) {
    this.onLoadProgressCb = cb;
  }

  setOnLayersChanged(cb: (layers: LayerState[]) => void) {
    this.onLayersChangedCb = cb;
  }

  private notifyLayersChanged() {
    this.onLayersChangedCb?.([...this._layers]);
  }

  async init() {
    if (this._isInitialized) return;
    this.ctx = new AudioContext({
      latencyHint: 'interactive',
      sampleRate: 44100,
    });

    // Master gain
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this._masterVolume / 127;
    
    // Mastering Compressor (Glue Compressor)
    // This makes note releases and reverb tails smoother by bringing them up slightly as they fade
    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 15;
    compressor.ratio.value = 2.5;
    compressor.attack.value = 0.02; // Let transients through
    compressor.release.value = 0.35; // Smooth release

    // Mastering EQ (High-end sheen + Low-end warmth)
    const eqLow = this.ctx.createBiquadFilter();
    eqLow.type = 'lowshelf';
    eqLow.frequency.value = 100;
    eqLow.gain.value = 1.5;

    const eqHigh = this.ctx.createBiquadFilter();
    eqHigh.type = 'highshelf';
    eqHigh.frequency.value = 6000;
    eqHigh.gain.value = 2.5; // That "high-end" effect
    
    // Analyser for VU Meter
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 512;
    this.analyser.smoothingTimeConstant = 0.8;
    this.analyserData = new Float32Array(this.analyser.frequencyBinCount);
    
    // Connect the chain
    this.masterGain.connect(compressor);
    compressor.connect(eqLow);
    eqLow.connect(eqHigh);
    eqHigh.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);

    // Global reverb
    this.reverb = Reverb(this.ctx);
    await this.reverb.ready();
    this.reverb.connect(this.masterGain);

    // Set lush reverb defaults based on current decay
    const initialReverbDecay = 0.05 + (this._decay / 127) * 0.90;
    this.reverb.getParam('decay')?.setValueAtTime(initialReverbDecay, this.ctx.currentTime);
    this.reverb.getParam('preDelay')?.setValueAtTime(0.02, this.ctx.currentTime);
    this.reverb.getParam('bandwidth')?.setValueAtTime(0.9, this.ctx.currentTime);
    this.reverb.getParam('damping')?.setValueAtTime(0.3, this.ctx.currentTime);
    this.reverb.getParam('wet')?.setValueAtTime(0.5, this.ctx.currentTime);
    this.reverb.getParam('dry')?.setValueAtTime(0.65, this.ctx.currentTime);
    
    // Initialize the recorder with our context and master gain
    recorder.init(this.ctx, this.masterGain);

    // Initialize the continuous ambient pad drone engine
    droneEngine.init(this.ctx, this.masterGain);

    this._isInitialized = true;
  }

  async resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  setMasterVolume(v: number) {
    this._masterVolume = v;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(v / 127, this.ctx.currentTime, 0.01);
    }
  }

  setDecay(v: number) {
    this._decay = Math.max(0, Math.min(127, v));
    if (this.reverb && this.ctx) {
      // Scale reverb decay from 0.05 (almost dry instant ring) to 0.95 (cavernous)
      const reverbDecayVal = 0.05 + (this._decay / 127) * 0.90;
      this.reverb.getParam('decay')?.setTargetAtTime(reverbDecayVal, this.ctx.currentTime, 0.05);
    }
  }

  // Maps the DECAY knob (0-127) to voice release envelope time in seconds:
  // 0 -> 0.45s (soft natural acoustic damper touch, no clicks)
  // 64 -> 1.40s (warm worship release)
  // 127 -> 4.50s (lush ambient tail)
  getVoiceReleaseTime(): number {
    const norm = this._decay / 127;
    return 0.45 + Math.pow(norm, 1.4) * 4.05;
  }

  setReverbDecay(value: number) {
    // Keep backward-compatibility for normalized 0-1 input
    this.setDecay(Math.round(value * 127));
  }

  setReverbMix(value: number) {
    if (!this.reverb || !this.ctx) return;
    this.reverb.getParam('wet')?.setTargetAtTime(value, this.ctx.currentTime, 0.05);
    this.reverb.getParam('dry')?.setTargetAtTime(1 - value, this.ctx.currentTime, 0.05);
  }

  getMasterLevel(): number {
    if (!this.analyser || !this.analyserData) return 0;
    this.analyser.getFloatTimeDomainData(this.analyserData as any);
    
    let sum = 0;
    for (let i = 0; i < this.analyserData.length; i++) {
      const v = this.analyserData[i];
      sum += v * v;
    }
    const rms = Math.sqrt(sum / this.analyserData.length);
    
    // Convert to a 0-1 scale roughly mapped to typical volume
    // An RMS of 0.25 is quite loud in this setup.
    const level = Math.min(1, rms * 4);
    return level;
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
    
    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 1.5; // 1.5Hz modulation rate
    
    const depth = this.ctx.createGain();
    depth.gain.value = 0.005; // 5ms modulation depth
    
    lfo.connect(depth);
    depth.connect(delay.delayTime);
    lfo.start();
    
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
    const lfo1 = this.ctx.createOscillator();
    lfo1.type = 'sine';
    lfo1.frequency.value = 0.8;
    const depth1 = this.ctx.createGain();
    depth1.gain.value = 0.006;
    lfo1.connect(depth1);
    depth1.connect(delay1.delayTime);
    lfo1.start();
    
    const delay2 = this.ctx.createDelay();
    delay2.delayTime.value = 0.035;
    const lfo2 = this.ctx.createOscillator();
    lfo2.type = 'triangle';
    lfo2.frequency.value = 1.6;
    const depth2 = this.ctx.createGain();
    depth2.gain.value = 0.004;
    lfo2.connect(depth2);
    depth2.connect(delay2.delayTime);
    lfo2.start();
    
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
    
    const lfo = this.ctx.createOscillator();
    lfo.type = 'sawtooth';
    lfo.frequency.value = 2.8;
    const depth = this.ctx.createGain();
    depth.gain.value = 0.003;
    lfo.connect(depth);
    depth.connect(delay.delayTime);
    lfo.start();
    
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
    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.95;
    const depth = this.ctx.createGain();
    depth.gain.value = 0.005;
    lfo.connect(depth);
    depth.connect(delay.delayTime);
    lfo.start();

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
    const lfo1 = this.ctx.createOscillator();
    lfo1.frequency.value = 1.1;
    const depth1 = this.ctx.createGain();
    depth1.gain.value = 0.006;
    lfo1.connect(depth1);
    depth1.connect(delay1.delayTime);
    lfo1.start();

    const delay2 = this.ctx.createDelay();
    delay2.delayTime.value = 0.028;
    const lfo2 = this.ctx.createOscillator();
    lfo2.frequency.value = 2.3;
    const depth2 = this.ctx.createGain();
    depth2.gain.value = 0.007;
    lfo2.connect(depth2);
    depth2.connect(delay2.delayTime);
    lfo2.start();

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

  getActiveVoiceCount(): number {
    let count = 0;
    for (const notes of this._playingNotes.values()) {
      count += notes.length;
    }
    return count;
  }

  // ──────────────────────────────────────────────────────────
  // Instrument Factory
  // ──────────────────────────────────────────────────────────

  private createInstrument(type: LayerType, onLoadProgress?: (p: LoadProgress) => void): Smplr {
    if (!this.ctx || !this.masterGain) throw new Error('Engine not initialized');

    const opts = {
      destination: this.masterGain,
      storage: this.storage,
      loadLoopData: true,
      onLoadProgress,
    };
    
    let instrument: Smplr;

    switch (type) {
      case 'splendid-grand-piano':
        instrument = SplendidGrandPiano(this.ctx, opts);
        break;
      case 'electric-piano-cp80':
        instrument = ElectricPiano(this.ctx, { ...opts, instrument: 'CP80' });
        break;
      case 'electric-piano-wurlitzer':
        instrument = ElectricPiano(this.ctx, { ...opts, instrument: 'WurlitzerEP200' });
        break;
      case 'ep-chorus':
        instrument = ElectricPiano(this.ctx, { ...opts, instrument: 'WurlitzerEP200' });
        const chorus = this.createChorusEffect();
        if (chorus) instrument.output.addInsert(chorus as any);
        break;
      case 'dx7-fm':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'electric_piano_2' } as any);
        const fmChorus = this.createChorusEffect();
        if (fmChorus) instrument.output.addInsert(fmChorus as any);
        break;
      case 'roland-mks20-ep':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'electric_piano_1' } as any);
        const mksChorus = this.createRolandChorusEffect();
        if (mksChorus) instrument.output.addInsert(mksChorus as any);
        break;
      case 'roland-rd1000-ep':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'electric_piano_2' } as any);
        const rdChorus = this.createRolandChorusEffect();
        if (rdChorus) instrument.output.addInsert(rdChorus as any);
        break;
      case 'casio-cz-ep':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'electric_piano_1' } as any);
        const czMod = this.createCasioModulationEffect();
        if (czMod) instrument.output.addInsert(czMod as any);
        break;
      case 'casio-celviano-ep':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'electric_piano_2' } as any);
        const celvianoMod = this.createCasioModulationEffect();
        if (celvianoMod) instrument.output.addInsert(celvianoMod as any);
        break;
      case 'roland-juno-ep':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'pad_3_polysynth' } as any);
        const junoChorus = this.createRolandChorusEffect();
        if (junoChorus) instrument.output.addInsert(junoChorus as any);
        break;
      case 'korg-m1-piano':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'acoustic_grand_piano' } as any);
        const m1Chorus = this.createKorgM1ChorusEffect();
        if (m1Chorus) instrument.output.addInsert(m1Chorus as any);
        break;
      case 'korg-triton-pad':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'pad_1_new_age' } as any);
        const tritonChorus = this.createRolandChorusEffect();
        if (tritonChorus) instrument.output.addInsert(tritonChorus as any);
        break;
      case 'korg-wavestation':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'pad_7_halo' } as any);
        const wsChorus = this.createChorusEffect();
        if (wsChorus) instrument.output.addInsert(wsChorus as any);
        break;
      case 'nexus-supersaw':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'lead_2_sawtooth' } as any);
        const nexusSawChorus = this.createNexusSupersawEffect();
        if (nexusSawChorus) instrument.output.addInsert(nexusSawChorus as any);
        break;
      case 'nexus-pluck':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'vibraphone' } as any);
        const pluckMod = this.createNexusPluckEffect();
        if (pluckMod) instrument.output.addInsert(pluckMod as any);
        break;
      case 'nexus-hollywood-brass':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'brass_section' } as any);
        const hwChorus = this.createRolandChorusEffect();
        if (hwChorus) instrument.output.addInsert(hwChorus as any);
        break;
      case 'strings-ensemble':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'string_ensemble_1' } as any);
        break;
      case 'pad-warm':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'pad_2_warm' } as any);
        break;
      case 'pad-lush':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'pad_1_new_age' } as any);
        const padChorus = this.createChorusEffect();
        if (padChorus) instrument.output.addInsert(padChorus as any);
        break;
      case 'pad-halo':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'pad_7_halo' } as any);
        break;
      case 'pad-polysynth':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'pad_3_polysynth' } as any);
        break;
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
      case 'pad-choir':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'choir_aahs' } as any);
        break;
      case 'pad-sweep':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'pad_1_new_age' } as any);
        break;
      case 'organ':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'drawbar_organ' } as any);
        break;
      case 'synth-brass':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'synth_brass_1' } as any);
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
      case 'synth-lead':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'lead_2_sawtooth' } as any);
        break;
      case 'vibraphone':
        instrument = Soundfont(this.ctx, { ...opts, instrument: 'vibraphone' } as any);
        break;
      default:
        instrument = SplendidGrandPiano(this.ctx, opts);
    }
    
    return instrument;
  }

  async loadMultiPatch(patch: MultiPatch): Promise<void> {
    if (!this.ctx || !this.reverb || !this.masterGain) return;

    // Stop all current notes
    for (const layer of this._layers) {
      if (layer.instrument) {
        layer.instrument.stop();
      }
    }

    // Initialize new layer states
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

    // Load all instruments concurrently
    const loadPromises = patch.layers.map(async (cfg, idx) => {
      // Check cache first
      const cacheKey = cfg.type;
      let instrument: Smplr;

      if (this.instrumentCache.has(cacheKey)) {
        instrument = this.instrumentCache.get(cacheKey)!;
      } else {
        instrument = this.createInstrument(cfg.type, (progress) => {
          this.onLoadProgressCb?.(idx, progress);
        });
        await instrument.ready;
        this.instrumentCache.set(cacheKey, instrument);
      }

      // Set per-layer volume and pan
      instrument.output.volume = cfg.defaultVolume;
      instrument.output.pan = cfg.pan;

      // Add reverb send
      if (this.reverb) {
        try {
          instrument.output.addEffect('reverb', this.reverb.input, cfg.defaultReverbSend);
        } catch {
          // Effect might already be added if instrument was cached
          instrument.output.setEffectMix('reverb', cfg.defaultReverbSend);
        }
      }

      this._layers[idx].instrument = instrument;
      this._layers[idx].loaded = true;
      this.notifyLayersChanged();
    });

    await Promise.all(loadPromises);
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

    // Check cache first
    const cacheKey = cfg.type;
    let instrument: Smplr;

    if (this.instrumentCache.has(cacheKey)) {
      instrument = this.instrumentCache.get(cacheKey)!;
    } else {
      instrument = this.createInstrument(cfg.type, (progress) => {
        this.onLoadProgressCb?.(newIdx, progress);
      });
      await instrument.ready;
      this.instrumentCache.set(cacheKey, instrument);
    }

    instrument.output.volume = cfg.defaultVolume;
    instrument.output.pan = cfg.pan;

    if (this.reverb) {
      try {
        instrument.output.addEffect('reverb', this.reverb.input, cfg.defaultReverbSend);
      } catch {
        instrument.output.setEffectMix('reverb', cfg.defaultReverbSend);
      }
    }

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

  // ─── Sustain Pedal ────────────────────────────────────────

  setSustain(on: boolean) {
    this._sustain = on;
    if (!on) {
      this.releaseSustainedNotes();
    }
  }

  toggleSustain(): boolean {
    this.setSustain(!this._sustain);
    return this._sustain;
  }

  private releaseSustainedNotes() {
    for (const note of this._sustainedNotes) {
      this.releaseNote(note);
    }
    this._sustainedNotes.clear();
  }

  private releaseNote(note: number) {
    const triggeredNotes = this._playingNotes.get(note);
    if (!triggeredNotes) return;

    // Stop each specific note that was triggered across all layers with voice-controlled ampRelease
    for (const layer of this._layers) {
      if (!layer.instrument || !layer.loaded) continue;
      for (const shiftedNote of triggeredNotes) {
        layer.instrument.stop(shiftedNote);
      }
    }
    this._playingNotes.delete(note);
  }

  // ─── Transpose ───────────────────────────────────────────

  setTranspose(semitones: number) {
    this._globalTranspose = Math.max(-24, Math.min(24, semitones));
    this.notifyLayersChanged();
  }

  private _muteAllSynthLayers = false;

  setMuteAllSynthLayers(mute: boolean) {
    this._muteAllSynthLayers = mute;
  }

  // ─── Note Events ─────────────────────────────────────────

  noteOn(note: number, velocity: number = 100) {
    // If Edirol Orchestral Rack expansion is active, trigger it in parallel (0 overhead when off)
    edirolRack.noteOn(note, velocity);

    if (this._muteAllSynthLayers) {
      return;
    }

    const hasSolo = this._layers.some((l) => l.solo);
    const triggered: number[] = [];
    
    // When sustain is on: allow full lush worship bloom (8.0s to 14.0s)
    // When sustain is off: use soft voice release time driven by DECAY knob (0.45s up to 4.5s)
    const voiceRelease = this._sustain
      ? Math.max(8.0, 5.0 + (this._decay / 127) * 9.0)
      : this.getVoiceReleaseTime();

    for (const layer of this._layers) {
      if (!layer.instrument || !layer.loaded) continue;
      if (layer.muted) continue;
      if (hasSolo && !layer.solo) continue;

      const shiftedNote = note + layer.octaveShift * 12 + this._globalTranspose;
      if (shiftedNote < 0 || shiftedNote > 127) continue;

      layer.instrument.start({
        note: shiftedNote,
        velocity,
        ampRelease: voiceRelease,
      });
      triggered.push(shiftedNote);
    }

    if (triggered.length > 0) {
      this._playingNotes.set(note, triggered);
    }
  }

  noteOff(note: number) {
    edirolRack.noteOff(note);

    if (this._sustain) {
      // Defer the release until sustain pedal is lifted
      if (this._playingNotes.has(note)) {
        this._sustainedNotes.add(note);
      }
      return;
    }
    this.releaseNote(note);
  }
}

export const engine = new SynthEngine();
