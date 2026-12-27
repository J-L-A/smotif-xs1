import { engine } from './engine';
export type DrumSound = 'kick' | 'snare' | 'hihatClosed' | 'hihatOpen' | 'clap' | 'tom' | 'shaker' | 'crash';
export type DrumKit = '808' | '909' | 'lm1' | 'worship' | 'gospel' | 'lofi' | 'electronic';

export interface DrumKitConfig {
  id: DrumKit;
  name: string;
}

export const DRUM_KITS: DrumKitConfig[] = [
  { id: '808', name: '808 Classic' },
  { id: '909', name: '909 Techno' },
  { id: 'lm1', name: 'LM-1 Pop' },
  { id: 'worship', name: 'Worship Soft' },
  { id: 'gospel', name: 'Gospel Pocket' },
  { id: 'lofi', name: 'Lo-Fi' },
  { id: 'electronic', name: 'Electronic' },
];

export type TimeSignature = '4/4' | '3/4' | '6/8' | '5/4';

export interface TimeSignatureConfig {
  id: TimeSignature;
  name: string;
  stepsPerBar: number;
  beatSubdivision: number; // e.g. 4 for 4/4 (every 4 steps is a beat), 3 for 6/8
  beatsPerBar: number;
}

export const TIME_SIGNATURES: Record<TimeSignature, TimeSignatureConfig> = {
  '4/4': { id: '4/4', name: '4/4', stepsPerBar: 16, beatSubdivision: 4, beatsPerBar: 4 },
  '3/4': { id: '3/4', name: '3/4 (Vals)', stepsPerBar: 12, beatSubdivision: 4, beatsPerBar: 3 },
  '6/8': { id: '6/8', name: '6/8 (Worship/Soul)', stepsPerBar: 12, beatSubdivision: 3, beatsPerBar: 4 },
  '5/4': { id: '5/4', name: '5/4 (Odd Meter)', stepsPerBar: 20, beatSubdivision: 4, beatsPerBar: 5 },
};

export interface DrumStep {
  active: boolean;
  velocity: number;
}

export type DrumPattern = Record<DrumSound, DrumStep[]>;

export interface DrumPreset {
  id: string;
  name: string;
  category?: string;
  pattern: DrumPattern;
  bpm?: number;
  swing?: number;
  kit?: DrumKit;
  timeSignature?: TimeSignature;
  bars?: number;
}

export interface DrumEngineState {
  isPlaying: boolean;
  bpm: number;
  swing: number;
  volume: number;
  currentKit: DrumKit;
  currentPreset: string;
  pattern: DrumPattern;
  muted: Partial<Record<DrumSound, boolean>>;
  timeSignature: TimeSignature;
  bars: number;
  stepsPerBar: number;
  totalSteps: number;
  currentBar: number;
}

type TrackInput = (number | [number, number])[];

const makeTrack = (activeSteps: TrackInput, length: number = 16): DrumStep[] => {
  const steps: DrumStep[] = Array.from({ length }, () => ({ active: false, velocity: 100 }));
  for (const item of activeSteps) {
    if (typeof item === 'number') {
      if (item >= 0 && item < length) {
        steps[item] = { active: true, velocity: 100 };
      }
    } else if (Array.isArray(item) && item.length === 2) {
      const [step, velocity] = item;
      if (step >= 0 && step < length) {
        steps[step] = { active: true, velocity: Math.max(1, Math.min(127, velocity)) };
      }
    }
  }
  return steps;
};

export const emptyPattern = (length: number = 16): DrumPattern => ({
  kick: makeTrack([], length),
  snare: makeTrack([], length),
  hihatClosed: makeTrack([], length),
  hihatOpen: makeTrack([], length),
  clap: makeTrack([], length),
  tom: makeTrack([], length),
  shaker: makeTrack([], length),
  crash: makeTrack([], length),
});

export const buildPattern = (
  config: Partial<Record<DrumSound, TrackInput>>,
  length: number = 16
): DrumPattern => ({
  kick: makeTrack(config.kick || [], length),
  snare: makeTrack(config.snare || [], length),
  hihatClosed: makeTrack(config.hihatClosed || [], length),
  hihatOpen: makeTrack(config.hihatOpen || [], length),
  clap: makeTrack(config.clap || [], length),
  tom: makeTrack(config.tom || [], length),
  shaker: makeTrack(config.shaker || [], length),
  crash: makeTrack(config.crash || [], length),
});

export const clonePattern = (pattern: DrumPattern): DrumPattern => {
  const cloned: Partial<DrumPattern> = {};
  for (const sound of Object.keys(pattern) as DrumSound[]) {
    cloned[sound] = (pattern[sound] || []).map(step => ({ ...step }));
  }
  return cloned as DrumPattern;
};

export const ensurePatternLength = (
  pattern: DrumPattern,
  targetLength: number,
  copyFromLength: number = 16
): DrumPattern => {
  const result: Partial<DrumPattern> = {};
  for (const sound of Object.keys(pattern) as DrumSound[]) {
    const existing = pattern[sound] || [];
    if (existing.length >= targetLength) {
      result[sound] = existing.slice(0, targetLength).map(step => ({ ...step }));
    } else {
      const expanded: DrumStep[] = existing.map(step => ({ ...step }));
      let srcIdx = 0;
      const srcLimit = Math.max(1, Math.min(existing.length, copyFromLength));
      while (expanded.length < targetLength) {
        const sourceStep = existing[srcIdx % srcLimit] || { active: false, velocity: 100 };
        expanded.push({ ...sourceStep });
        srcIdx++;
      }
      result[sound] = expanded;
    }
  }
  return result as DrumPattern;
};

export const DRUM_PRESETS: DrumPreset[] = [
  // ─── HIP-HOP & RAP ───
  {
    id: 'hiphop-boombap',
    name: 'Boom Bap 90s',
    category: 'Hip-Hop & Rap',
    bpm: 90,
    swing: 0.22,
    kit: '808',
    pattern: buildPattern({
      kick: [0, 8, 10, [11, 75]],
      snare: [4, 12, [15, 60]],
      hihatClosed: [0, [1, 70], 2, [3, 70], 4, [5, 70], 6, [7, 70], 8, [9, 70], 10, [11, 70], 12, [13, 70], 14],
      hihatOpen: [14],
      shaker: [2, 6, 10, 14],
      crash: [0],
    }),
  },
  {
    id: 'hiphop-trap',
    name: 'Trap Heavy 808',
    category: 'Hip-Hop & Rap',
    bpm: 140,
    swing: 0.04,
    kit: '808',
    pattern: buildPattern({
      kick: [0, 7, 10, 13],
      snare: [12, [14, 85], [15, 95]],
      clap: [4, 12],
      hihatClosed: [0, 1, 2, [3, 75], 4, 5, 6, [7, 75], 8, 9, 10, [11, 75], 12, 13, 14, 15],
      hihatOpen: [2, 6, 10, 14],
      shaker: [8, 11, 14],
    }),
  },
  {
    id: 'hiphop-lofi',
    name: 'Lo-Fi Chillhop',
    category: 'Hip-Hop & Rap',
    bpm: 82,
    swing: 0.35,
    kit: 'lofi',
    pattern: buildPattern({
      kick: [0, 6, 10],
      snare: [4, 12],
      hihatClosed: [0, 2, 4, 6, 8, 10, 12],
      hihatOpen: [14],
      shaker: [1, 3, 5, 7, 9, 11, 13, 15],
      tom: [[15, 75]],
    }),
  },
  {
    id: 'hiphop-drill',
    name: 'UK / NY Drill',
    category: 'Hip-Hop & Rap',
    bpm: 142,
    swing: 0.08,
    kit: '808',
    pattern: buildPattern({
      kick: [0, 6, 11],
      snare: [6, 13],
      clap: [6, 13],
      hihatClosed: [0, 2, 3, 5, 6, 8, 10, 11, 13, 14],
      hihatOpen: [8],
      crash: [0],
    }),
  },
  {
    id: 'hiphop-gfunk',
    name: 'West Coast G-Funk',
    category: 'Hip-Hop & Rap',
    bpm: 94,
    swing: 0.20,
    kit: '808',
    pattern: buildPattern({
      kick: [0, 3, 8, 10, 14],
      snare: [4, 12],
      clap: [4, 12],
      hihatClosed: [0, 2, 4, 6, 8, 10, 12, 14],
      hihatOpen: [6, 14],
      shaker: [2, 6, 10, 14],
      crash: [0],
    }),
  },

  // ─── R&B, SOUL & FUNK ───
  {
    id: 'rnb-neosoul',
    name: 'Neo-Soul Pocket',
    category: 'R&B & Soul',
    bpm: 86,
    swing: 0.38,
    kit: 'lofi',
    pattern: buildPattern({
      kick: [0, [3, 85], 8, [11, 90]],
      snare: [4, 12, [7, 50], [15, 65]],
      hihatClosed: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
      hihatOpen: [10],
      shaker: [2, 6, 10, 14],
    }),
  },
  {
    id: 'funk-pocket',
    name: 'Funk & Motown',
    category: 'R&B & Soul',
    bpm: 105,
    swing: 0.22,
    kit: 'lm1',
    pattern: buildPattern({
      kick: [0, 6, 8, 11, 14],
      snare: [4, 12, [7, 55], [15, 65]],
      hihatClosed: [0, 2, 4, 6, 8, 10, 12, 14],
      hihatOpen: [2, 10],
      shaker: [1, 3, 5, 7, 9, 11, 13, 15],
      crash: [0],
    }),
  },
  {
    id: 'jazz-swing',
    name: 'Jazz Swing Ride',
    category: 'R&B & Soul',
    bpm: 116,
    swing: 0.48,
    kit: 'lofi',
    pattern: buildPattern({
      kick: [[0, 65], [4, 50], [8, 65], [12, 50]],
      snare: [[4, 75], [12, 90], [14, 50]],
      hihatClosed: [0, 4, 6, 8, 12, 14],
      hihatOpen: [4, 12],
      shaker: [2, 6, 10, 14],
    }),
  },

  // ─── AFRO & LATIN ───
  {
    id: 'afro-amapiano',
    name: 'Afrobeats / Amapiano',
    category: 'Afro & Latin',
    bpm: 112,
    swing: 0.14,
    kit: 'electronic',
    pattern: buildPattern({
      kick: [0, 4, 8, 12],
      snare: [3, 7, 10, 14],
      tom: [2, 5, 8, 11, 13],
      shaker: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
      hihatOpen: [6, 14],
      crash: [0],
    }),
  },
  {
    id: 'latin-reggaeton',
    name: 'Reggaeton / Dembow',
    category: 'Afro & Latin',
    bpm: 96,
    swing: 0.05,
    kit: 'electronic',
    pattern: buildPattern({
      kick: [0, 4, 8, 12],
      snare: [3, 6, 11, 14],
      clap: [6, 14],
      hihatClosed: [0, 2, 4, 6, 8, 10, 12, 14],
      hihatOpen: [14],
      crash: [0],
    }),
  },
  {
    id: 'latin-bossa',
    name: 'Bossa Nova Pocket',
    category: 'Afro & Latin',
    bpm: 128,
    swing: 0.10,
    kit: 'worship',
    pattern: buildPattern({
      kick: [0, 3, 6, 8, 11, 14],
      snare: [0, 3, 6, 9, 12, 15],
      hihatClosed: [0, 2, 4, 6, 8, 10, 12, 14],
      shaker: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    }),
  },

  // ─── ELECTRONIC & DANCE ───
  {
    id: 'house-classic',
    name: 'Classic House 909',
    category: 'Electronic & Dance',
    bpm: 124,
    swing: 0.10,
    kit: '909',
    pattern: buildPattern({
      kick: [0, 4, 8, 12],
      clap: [4, 12],
      hihatClosed: [0, 4, 8, 12],
      hihatOpen: [2, 6, 10, 14],
      shaker: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
      crash: [0],
    }),
  },
  {
    id: 'techno-drive',
    name: 'Techno Driving Peak',
    category: 'Electronic & Dance',
    bpm: 130,
    swing: 0.0,
    kit: '909',
    pattern: buildPattern({
      kick: [0, 4, 8, 12],
      clap: [12],
      hihatClosed: [1, 3, 5, 7, 9, 11, 13, 15],
      hihatOpen: [2, 6, 10, 14],
      tom: [6, 14],
      shaker: [0, 2, 4, 6, 8, 10, 12, 14],
    }),
  },
  {
    id: 'synthwave-80s',
    name: 'Synthwave 80s',
    category: 'Electronic & Dance',
    bpm: 118,
    swing: 0.0,
    kit: 'lm1',
    pattern: buildPattern({
      kick: [0, 6, 8, 10],
      snare: [4, 12],
      clap: [12],
      hihatClosed: [0, 2, 4, 6, 8, 10, 12, 14],
      hihatOpen: [14],
      tom: [14, 15],
      crash: [0],
    }),
  },
  {
    id: 'dnb-halftime',
    name: 'Drum & Bass Half-Time',
    category: 'Electronic & Dance',
    bpm: 174,
    swing: 0.0,
    kit: 'electronic',
    pattern: buildPattern({
      kick: [0, 10],
      snare: [4, 12],
      hihatClosed: [0, 2, 4, 6, 7, 8, 10, 12, 14, 15],
      hihatOpen: [6, 14],
      shaker: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
      crash: [0],
    }),
  },

  // ─── WORSHIP & GOSPEL ───
  {
    id: 'worship',
    name: 'Worship 4-on-Floor',
    category: 'Worship & Gospel',
    bpm: 120,
    swing: 0.0,
    kit: 'worship',
    pattern: buildPattern({
      kick: [0, 4, 8, 12],
      snare: [4, 12],
      hihatClosed: [0, 2, 4, 6, 8, 10, 12, 14],
    }),
  },
  {
    id: 'worship-ballad',
    name: 'Worship Slow Ballad',
    category: 'Worship & Gospel',
    bpm: 72,
    swing: 0.0,
    kit: 'worship',
    pattern: buildPattern({
      kick: [0, 8, 10],
      snare: [4, 12],
      hihatClosed: [0, 2, 4, 6, 8, 10, 12, 14],
      shaker: [1, 3, 5, 7, 9, 11, 13, 15],
      crash: [0],
    }),
  },
  {
    id: 'worship-anthem',
    name: 'Worship Anthem Build',
    category: 'Worship & Gospel',
    bpm: 76,
    swing: 0.0,
    kit: 'worship',
    pattern: buildPattern({
      kick: [0, 4, 8, 12],
      tom: [0, 2, 4, 6, 8, 10, 12, 14],
      snare: [12],
      shaker: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
      crash: [0, 8],
    }),
  },
  {
    id: 'gospel-praise',
    name: 'Gospel Praise Break',
    category: 'Worship & Gospel',
    bpm: 132,
    swing: 0.28,
    kit: 'gospel',
    pattern: buildPattern({
      kick: [0, 4, 7, 8, 10, 12, 14],
      snare: [4, 12, [15, 85]],
      clap: [2, 6, 10, 14],
      hihatClosed: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
      crash: [0, 8],
      tom: [14, 15],
    }),
  },

  // ─── ROCK & POP ───
  {
    id: 'rock-standard',
    name: 'Rock Backbeat',
    category: 'Rock & Pop',
    bpm: 120,
    swing: 0.0,
    kit: 'lm1',
    pattern: buildPattern({
      kick: [0, 2, 8, 10],
      snare: [4, 12],
      hihatClosed: [0, 2, 4, 6, 8, 10, 12, 14],
      hihatOpen: [6, 14],
      crash: [0],
    }),
  },
  {
    id: 'pop-disco',
    name: 'Pop Radio Disco',
    category: 'Rock & Pop',
    bpm: 116,
    swing: 0.06,
    kit: 'lm1',
    pattern: buildPattern({
      kick: [0, 4, 8, 12],
      snare: [4, 12],
      clap: [4, 12],
      hihatClosed: [0, 4, 8, 12],
      hihatOpen: [2, 6, 10, 14],
      shaker: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
      crash: [0],
    }),
  },

  // ─── COMPÁS 6/8 & 3/4 ───
  {
    id: 'worship-68',
    name: 'Worship Ballad 6/8',
    category: 'Compás 6/8 & 3/4',
    timeSignature: '6/8',
    bars: 1,
    bpm: 68,
    swing: 0.0,
    kit: 'worship',
    pattern: buildPattern({
      kick: [0, 4, [5, 75], 8],
      snare: [6],
      hihatClosed: [0, 2, 4, 6, 8, 10],
      hihatOpen: [10],
      shaker: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
      crash: [0],
    }, 12),
  },
  {
    id: 'gospel-68',
    name: 'Gospel Soul 6/8',
    category: 'Compás 6/8 & 3/4',
    timeSignature: '6/8',
    bars: 1,
    bpm: 78,
    swing: 0.15,
    kit: 'gospel',
    pattern: buildPattern({
      kick: [0, 4, [5, 80], 8, 10],
      snare: [6, [11, 70]],
      clap: [6],
      hihatClosed: [0, 2, 4, 6, 8, 10],
      tom: [11],
      crash: [0],
    }, 12),
  },
  {
    id: 'rock-68',
    name: 'Rock Blues 6/8',
    category: 'Compás 6/8 & 3/4',
    timeSignature: '6/8',
    bars: 1,
    bpm: 84,
    swing: 0.0,
    kit: 'lm1',
    pattern: buildPattern({
      kick: [0, 4, 8],
      snare: [6],
      hihatClosed: [0, 2, 4, 6, 8, 10],
      hihatOpen: [10],
      crash: [0],
    }, 12),
  },
  {
    id: 'worship-34',
    name: 'Worship Pop 3/4',
    category: 'Compás 6/8 & 3/4',
    timeSignature: '3/4',
    bars: 1,
    bpm: 90,
    swing: 0.0,
    kit: 'worship',
    pattern: buildPattern({
      kick: [0, 8],
      snare: [4],
      hihatClosed: [0, 2, 4, 6, 8, 10],
      shaker: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
      crash: [0],
    }, 12),
  },
  {
    id: 'jazz-waltz-34',
    name: 'Jazz Waltz 3/4',
    category: 'Compás 6/8 & 3/4',
    timeSignature: '3/4',
    bars: 1,
    bpm: 126,
    swing: 0.35,
    kit: 'lofi',
    pattern: buildPattern({
      kick: [[0, 75]],
      snare: [[4, 80], [8, 85]],
      hihatClosed: [0, 4, 6, 8, 10],
      hihatOpen: [4, 8],
      shaker: [2, 6, 10],
    }, 12),
  },
  {
    id: 'groove-54',
    name: 'Odd Meter 5/4',
    category: 'Compás 6/8 & 3/4',
    timeSignature: '5/4',
    bars: 1,
    bpm: 110,
    swing: 0.0,
    kit: 'lm1',
    pattern: buildPattern({
      kick: [0, 6, 12],
      snare: [4, 16],
      hihatClosed: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18],
      crash: [0],
    }, 20),
  },

  // ─── 2 COMPASES (LOOPS) ───
  {
    id: 'hiphop-boombap-2bar',
    name: 'Boom Bap 90s (2 Compases)',
    category: '2 Compases (Loops)',
    timeSignature: '4/4',
    bars: 2,
    bpm: 90,
    swing: 0.22,
    kit: '808',
    pattern: buildPattern({
      kick: [0, 8, 10, [11, 75], 16, 22, 24, [26, 70], 27],
      snare: [4, 12, [15, 60], 20, 28, [29, 70], [30, 85], [31, 95]],
      hihatClosed: [0, [1, 70], 2, [3, 70], 4, [5, 70], 6, [7, 70], 8, [9, 70], 10, [11, 70], 12, [13, 70], 14, 16, [17, 70], 18, [19, 70], 20, [21, 70], 22, [23, 70], 24, [25, 70], 26, [27, 70], 28],
      hihatOpen: [14, 30],
      shaker: [2, 6, 10, 14, 18, 22, 26],
      tom: [[30, 90], [31, 100]],
      crash: [0, 16],
    }, 32),
  },
  {
    id: 'hiphop-trap-2bar',
    name: 'Trap Heavy 808 (2 Compases)',
    category: '2 Compases (Loops)',
    timeSignature: '4/4',
    bars: 2,
    bpm: 140,
    swing: 0.04,
    kit: '808',
    pattern: buildPattern({
      kick: [0, 7, 10, 13, 16, 20, 23, 26, 29],
      clap: [4, 12, 20, 28],
      snare: [12, [14, 85], [15, 95], 28, [29, 85], [30, 95], [31, 110]],
      hihatClosed: Array.from({ length: 32 }, (_, i) => i),
      hihatOpen: [2, 6, 10, 14, 18, 22, 26, 30],
      shaker: [8, 11, 14, 24, 27],
      tom: [[30, 90], [31, 105]],
    }, 32),
  },
  {
    id: 'gospel-praise-2bar',
    name: 'Gospel Praise (2 Compases)',
    category: '2 Compases (Loops)',
    timeSignature: '4/4',
    bars: 2,
    bpm: 132,
    swing: 0.28,
    kit: 'gospel',
    pattern: buildPattern({
      kick: [0, 4, 7, 8, 10, 12, 14, 16, 19, 20, 22, 24, 26, 28, 30],
      snare: [4, 12, [15, 85], 20, 28, [29, 85], [30, 95], [31, 110]],
      clap: [2, 6, 10, 14, 18, 22, 26, 30],
      hihatClosed: Array.from({ length: 32 }, (_, i) => i),
      crash: [0, 8, 16, 24],
      tom: [14, 15, 30, 31],
    }, 32),
  },

  // ─── BASIC ───
  {
    id: 'empty',
    name: 'Empty (Clear)',
    category: 'Basic',
    pattern: emptyPattern(),
  },
];

class DrumEngine {
  private ctx: AudioContext | null = null;
  private masterOutput: GainNode | null = null;
  private drumGain: GainNode | null = null;
  
  private _isPlaying = false;
  private _bpm = DRUM_PRESETS[0].bpm || 90;
  private _swing = DRUM_PRESETS[0].swing ?? 0.22;
  private _volume = 80;
  private _currentKit: DrumKit = DRUM_PRESETS[0].kit || '808';
  private _currentPreset = DRUM_PRESETS[0].id;
  private _timeSignature: TimeSignature = DRUM_PRESETS[0].timeSignature || '4/4';
  private _bars = DRUM_PRESETS[0].bars || 1;
  private _pattern: DrumPattern = clonePattern(DRUM_PRESETS[0].pattern);
  private _muted: Partial<Record<DrumSound, boolean>> = {};
  
  private currentStep = 0;
  private nextNoteTime = 0.0;
  private timerID: number | null = null;
  private lookahead = 25.0; 
  private scheduleAheadTime = 0.1;
  
  private onStateChangeCb?: (state: DrumEngineState) => void;
  private onStepCb?: (step: number, currentBar: number, stepInBar: number) => void;

  get isPlaying() { return this._isPlaying; }
  get bpm() { return this._bpm; }
  get swing() { return this._swing; }
  get volume() { return this._volume; }
  get currentKit() { return this._currentKit; }
  get currentPreset() { return this._currentPreset; }
  get pattern() { return this._pattern; }
  get muted() { return this._muted; }
  get timeSignature() { return this._timeSignature; }
  get bars() { return this._bars; }
  get stepsPerBar(): number {
    return TIME_SIGNATURES[this._timeSignature]?.stepsPerBar || 16;
  }
  get totalSteps(): number {
    return this.stepsPerBar * this._bars;
  }
  get currentBar(): number {
    return Math.floor(this.currentStep / this.stepsPerBar);
  }
  get stepInBar(): number {
    return this.currentStep % this.stepsPerBar;
  }

  // White noise is generated once per length and reused: filling a fresh buffer on
  // every hit (88k random samples for a crash) ran inside the scheduler and could
  // make the groove drift. Repeating the same noise is inaudible.
  private noiseBuffers = new Map<number, AudioBuffer>();
  private noiseBuffer(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    let buffer = this.noiseBuffers.get(seconds);
    if (!buffer) {
      buffer = ctx.createBuffer(1, Math.round(ctx.sampleRate * seconds), ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffers.set(seconds, buffer);
    }
    return buffer;
  }

  /** Connects to the main engine the first time the drum machine is opened.
   *  Returns false while the audio engine is not started yet. */
  attachToEngine(): boolean {
    if (this.ctx) return true;
    const ctx = engine.audioContext;
    const out = engine.masterOutputNode;
    if (!ctx || !out) return false;
    this.init(ctx, out);
    engine.registerPanicHandler(() => this.stop());
    return true;
  }

  init(ctx: AudioContext, destination: GainNode) {
    this.ctx = ctx;
    this.masterOutput = destination;
    this.drumGain = this.ctx.createGain();
    this.drumGain.gain.value = this.calcGain(this._volume);
    this.drumGain.connect(this.masterOutput);
  }

  setOnStateChange(cb: (state: DrumEngineState) => void) {
    this.onStateChangeCb = cb;
    this.notify();
  }
  
  setOnStep(cb: (step: number, currentBar: number, stepInBar: number) => void) {
    this.onStepCb = cb;
  }

  private notify() {
    this.onStateChangeCb?.({
      isPlaying: this._isPlaying,
      bpm: this._bpm,
      swing: this._swing,
      volume: this._volume,
      currentKit: this._currentKit,
      currentPreset: this._currentPreset,
      pattern: this._pattern,
      muted: this._muted,
      timeSignature: this._timeSignature,
      bars: this._bars,
      stepsPerBar: this.stepsPerBar,
      totalSteps: this.totalSteps,
      currentBar: this.currentBar,
    });
  }

  private calcGain(vol: number): number {
    const norm = Math.max(0, Math.min(127, vol)) / 127;
    return norm * norm * 0.8;
  }

  setVolume(vol: number) {
    this._volume = vol;
    if (this.ctx && this.drumGain) {
      this.drumGain.gain.setTargetAtTime(this.calcGain(vol), this.ctx.currentTime, 0.05);
    }
    this.notify();
  }
  
  setBpm(bpm: number) {
    this._bpm = Math.max(40, Math.min(240, bpm));
    this.notify();
  }
  
  setSwing(swing: number) {
    this._swing = Math.max(0, Math.min(1, swing));
    this.notify();
  }
  
  setKit(kit: DrumKit) {
    this._currentKit = kit;
    this.notify();
  }

  setTimeSignature(ts: TimeSignature) {
    if (!TIME_SIGNATURES[ts]) return;
    this._timeSignature = ts;
    const targetLength = this.totalSteps;
    this._pattern = ensurePatternLength(this._pattern, targetLength, this.stepsPerBar);
    if (this.currentStep >= targetLength) this.currentStep = 0;
    this.notify();
  }

  setBars(bars: number) {
    const val = Math.max(1, Math.min(2, bars));
    this._bars = val;
    const targetLength = this.totalSteps;
    this._pattern = ensurePatternLength(this._pattern, targetLength, this.stepsPerBar);
    if (this.currentStep >= targetLength) this.currentStep = 0;
    this.notify();
  }

  copyBar1ToBar2() {
    if (this._bars < 2) return;
    const spb = this.stepsPerBar;
    for (const sound of Object.keys(this._pattern) as DrumSound[]) {
      for (let i = 0; i < spb; i++) {
        const src = this._pattern[sound]?.[i];
        if (src && this._pattern[sound]?.[spb + i] !== undefined) {
          this._pattern[sound][spb + i] = { ...src };
        }
      }
    }
    this.notify();
  }

  clearBar(barIndex: number) {
    const spb = this.stepsPerBar;
    const start = barIndex * spb;
    const end = start + spb;
    for (const sound of Object.keys(this._pattern) as DrumSound[]) {
      for (let i = start; i < end && i < (this._pattern[sound]?.length || 0); i++) {
        this._pattern[sound][i] = { active: false, velocity: 100 };
      }
    }
    this.notify();
  }

  loadPreset(preset: DrumPreset) {
    this._timeSignature = preset.timeSignature || '4/4';
    this._bars = preset.bars || 1;
    this._pattern = ensurePatternLength(preset.pattern, this.totalSteps, this.stepsPerBar);
    this._currentPreset = preset.id;
    if (preset.bpm) this._bpm = preset.bpm;
    if (preset.swing !== undefined) this._swing = preset.swing;
    if (preset.kit) this._currentKit = preset.kit;
    this.currentStep = 0;
    this.notify();
  }
  
  setPattern(pattern: DrumPattern) {
    this._pattern = ensurePatternLength(pattern, this.totalSteps, this.stepsPerBar);
    this.notify();
  }

  getPreset(id: string): DrumPreset | undefined {
    return DRUM_PRESETS.find(p => p.id === id);
  }

  toggleStep(sound: DrumSound, step: number) {
    if (!this._pattern[sound] || step < 0 || step >= this.totalSteps) return;
    const current = this._pattern[sound][step] || { active: false, velocity: 100 };
    this._pattern[sound][step] = { ...current, active: !current.active };
    this.notify();
  }

  toggleMute(sound: DrumSound) {
    this._muted[sound] = !this._muted[sound];
    this.notify();
  }

  playSound(sound: DrumSound, time: number = 0, velocity: number = 100) {
    if (!this.ctx || !this.drumGain) return;
    const t = time === 0 ? this.ctx.currentTime : time;
    const vel = velocity / 127;

    switch (sound) {
      case 'kick':
        this.synthKick(t, vel);
        break;
      case 'snare':
        this.synthSnare(t, vel);
        break;
      case 'hihatClosed':
        this.synthHiHat(t, vel, false);
        break;
      case 'hihatOpen':
        this.synthHiHat(t, vel, true);
        break;
      case 'clap':
        this.synthClap(t, vel);
        break;
      case 'tom':
        this.synthTom(t, vel);
        break;
      case 'shaker':
        this.synthShaker(t, vel);
        break;
      case 'crash':
        this.synthCrash(t, vel);
        break;
    }
  }

  // --- Synthesis ---
  
  private synthKick(t: number, vel: number) {
    if(!this.ctx || !this.drumGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.drumGain);
    
    let startFreq = 150;
    let endFreq = 40;
    let decay = 0.5;
    
    if (this._currentKit === '808') {
        startFreq = 120;
        endFreq = 45;
        decay = 1.0;
    } else if (this._currentKit === '909') {
        startFreq = 160;
        endFreq = 48;
        decay = 0.45;
    } else if (this._currentKit === 'lm1') {
        startFreq = 140;
        endFreq = 52;
        decay = 0.35;
    } else if (this._currentKit === 'worship' || this._currentKit === 'gospel') {
        startFreq = 180;
        endFreq = 50;
        decay = 0.4;
    } else if (this._currentKit === 'lofi') {
        startFreq = 100;
        endFreq = 40;
        decay = 0.3;
    } else if (this._currentKit === 'electronic') {
        startFreq = 220;
        endFreq = 60;
        decay = 0.35;
        osc.type = 'triangle';
    }
    
    // Pitch envelope
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + 0.1);
    
    // Amp envelope
    gain.gain.setValueAtTime(vel, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + decay);
    
    osc.start(t);
    osc.stop(t + decay);
  }

  private synthSnare(t: number, vel: number) {
    if(!this.ctx || !this.drumGain) return;
    
    // Noise body
    const noise = this.ctx.createBufferSource();
    const buffer = this.noiseBuffer(0.4);
    noise.buffer = buffer;

    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = 'highpass';
    
    let noiseFreq = 1000;
    let noiseDecay = 0.2;
    let toneFreq = 250;
    let toneDecay = 0.1;
    
    if (this._currentKit === '808') {
        noiseFreq = 1500;
        noiseDecay = 0.3;
        toneFreq = 200;
    } else if (this._currentKit === '909') {
        noiseFreq = 1800;
        noiseDecay = 0.22;
        toneFreq = 220;
    } else if (this._currentKit === 'lm1') {
        noiseFreq = 1200;
        noiseDecay = 0.28;
        toneFreq = 240;
    } else if (this._currentKit === 'lofi') {
        noiseFreq = 500;
        noiseDecay = 0.15;
        toneFreq = 180;
        noiseFilter.type = 'bandpass';
    } else if (this._currentKit === 'gospel') {
        noiseFreq = 1600;
        noiseDecay = 0.22;
        toneFreq = 260;
    } else if (this._currentKit === 'electronic') {
        noiseFreq = 2000;
        noiseDecay = 0.25;
        toneFreq = 300;
    }
    
    noiseFilter.frequency.value = noiseFreq;
    
    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(vel * 0.5, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.01, t + noiseDecay);

    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.drumGain);
    
    // Tone body
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    const oscGain = this.ctx.createGain();
    
    osc.frequency.setValueAtTime(toneFreq, t);
    oscGain.gain.setValueAtTime(vel * 0.5, t);
    oscGain.gain.exponentialRampToValueAtTime(0.01, t + toneDecay);
    
    osc.connect(oscGain);
    oscGain.connect(this.drumGain);
    
    noise.start(t);
    osc.start(t);
    noise.stop(t + noiseDecay);
    osc.stop(t + toneDecay);
  }

  private synthHiHat(t: number, vel: number, open: boolean) {
    if(!this.ctx || !this.drumGain) return;
    
    let duration = open ? 0.3 : 0.05;
    let filterFreq = 7000;
    
    if (this._currentKit === '808') {
        duration = open ? 0.4 : 0.08;
        filterFreq = 8000;
    } else if (this._currentKit === '909') {
        duration = open ? 0.35 : 0.06;
        filterFreq = 8500;
    } else if (this._currentKit === 'lm1') {
        duration = open ? 0.3 : 0.05;
        filterFreq = 7500;
    } else if (this._currentKit === 'lofi') {
        duration = open ? 0.25 : 0.06;
        filterFreq = 4000;
    } else if (this._currentKit === 'electronic') {
        filterFreq = 9000;
    }
    
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'square';
    osc1.frequency.value = 800;
    
    const osc2 = this.ctx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.value = 1200;
    
    const osc3 = this.ctx.createOscillator();
    osc3.type = 'square';
    osc3.frequency.value = 1400;

    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = filterFreq;

    osc1.connect(filter);
    osc2.connect(filter);
    osc3.connect(filter);
    filter.connect(gain);
    gain.connect(this.drumGain);
    
    gain.gain.setValueAtTime(vel * 0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + duration);
    
    osc1.start(t);
    osc2.start(t);
    osc3.start(t);
    osc1.stop(t + duration);
    osc2.stop(t + duration);
    osc3.stop(t + duration);
  }

  private synthClap(t: number, vel: number) {
      if(!this.ctx || !this.drumGain) return;
      const noise = this.ctx.createBufferSource();
      const buffer = this.noiseBuffer(0.3);
      noise.buffer = buffer;
  
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1500;
      filter.Q.value = 1.5;
  
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      // Multiple rapid attacks to simulate clap
      gain.gain.linearRampToValueAtTime(vel * 0.4, t + 0.01);
      gain.gain.linearRampToValueAtTime(0, t + 0.02);
      gain.gain.linearRampToValueAtTime(vel * 0.6, t + 0.03);
      gain.gain.linearRampToValueAtTime(0, t + 0.04);
      gain.gain.linearRampToValueAtTime(vel * 0.8, t + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.2);
  
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.drumGain);
      
      noise.start(t);
      noise.stop(t + 0.3);
  }

  private synthTom(t: number, vel: number) {
      if(!this.ctx || !this.drumGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.connect(gain);
      gain.connect(this.drumGain);
      
      osc.frequency.setValueAtTime(180, t); // Mid tom
      osc.frequency.exponentialRampToValueAtTime(70, t + 0.2);
      
      gain.gain.setValueAtTime(vel * 0.8, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.4);
      
      osc.start(t);
      osc.stop(t + 0.4);
  }

  private synthShaker(t: number, vel: number) {
      if(!this.ctx || !this.drumGain) return;
      const noise = this.ctx.createBufferSource();
      const buffer = this.noiseBuffer(0.1);
      noise.buffer = buffer;
  
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 5000;
  
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(vel * 0.3, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.1);
  
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.drumGain);
      
      noise.start(t);
      noise.stop(t + 0.1);
  }

  private synthCrash(t: number, vel: number) {
      if(!this.ctx || !this.drumGain) return;
      const noise = this.ctx.createBufferSource();
      const buffer = this.noiseBuffer(2.0);
      noise.buffer = buffer;
  
      const filter1 = this.ctx.createBiquadFilter();
      filter1.type = 'highpass';
      filter1.frequency.value = 400;
      
      const filter2 = this.ctx.createBiquadFilter();
      filter2.type = 'lowpass';
      filter2.frequency.value = 8000;
  
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vel * 0.5, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 1.8);
  
      noise.connect(filter1);
      filter1.connect(filter2);
      filter2.connect(gain);
      gain.connect(this.drumGain);
      
      noise.start(t);
      noise.stop(t + 2.0);
  }

  // --- Sequencer ---
  
  toggle() {
      this._isPlaying = !this._isPlaying;
      if (this._isPlaying) {
          if (!this.ctx) return;
          this.currentStep = 0;
          this.nextNoteTime = this.ctx.currentTime + 0.05;
          this.scheduler();
      } else {
          if (this.timerID !== null) clearTimeout(this.timerID);
      }
      this.notify();
  }

  stop() {
      if (this._isPlaying) {
          this._isPlaying = false;
          if (this.timerID !== null) {
              clearTimeout(this.timerID);
              this.timerID = null;
          }
          this.currentStep = 0;
          this.notify();
      }
  }

  private nextNote() {
      const secondsPerBeat = 60.0 / this._bpm;
      let stepFactor = 0.5; // standard 16th notes: 0.5 * swingRatio * secondsPerBeat * 0.5
      if (this._timeSignature === '6/8') {
          // In 6/8: dotted quarter pulse = secondsPerBeat, 6 sixteenth notes per beat
          stepFactor = 1.0 / 3.0; // 0.5 * (1/3) = 1/6 of secondsPerBeat
      }
      const swingRatio = (this.currentStep % 2 === 0) ? (0.5 + (this._swing * 0.16)) : (0.5 - (this._swing * 0.16));
      this.nextNoteTime += swingRatio * secondsPerBeat * stepFactor;
      this.currentStep = (this.currentStep + 1) % this.totalSteps;
  }

  private scheduleNote(stepNumber: number, time: number) {
      // Schedule visual update
      if (this.onStepCb) {
          const spb = this.stepsPerBar;
          const barNum = Math.floor(stepNumber / spb);
          const stepInBar = stepNumber % spb;
          setTimeout(() => {
              if (this.onStepCb) this.onStepCb(stepNumber, barNum, stepInBar);
          }, Math.max(0, (time - (this.ctx?.currentTime || 0)) * 1000 - 10));
      }

      // Play sounds for this step
      for (const s of Object.keys(this._pattern) as DrumSound[]) {
          const step = this._pattern[s]?.[stepNumber];
          if (step && step.active && !this._muted[s]) {
              this.playSound(s, time, step.velocity);
          }
      }
  }

  private scheduler() {
      if (!this._isPlaying || !this.ctx) return;
      
      while (this.nextNoteTime < this.ctx.currentTime + this.scheduleAheadTime) {
          this.scheduleNote(this.currentStep, this.nextNoteTime);
          this.nextNote();
      }
      this.timerID = window.setTimeout(() => this.scheduler(), this.lookahead);
  }
}

export const drumEngine = new DrumEngine();
