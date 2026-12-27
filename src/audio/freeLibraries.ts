// Free, openly licensed sample libraries loaded through smplr's generic Sampler.
// Each builder returns a smplr preset (regions + sample URLs); nothing is bundled,
// samples stream from the library's own CORS-enabled host and are then kept in the
// browser's sample cache like every other instrument.
//
// Libraries and licences (credited in Settings → About):
//  - jRhodes3d, 1977 Rhodes Mark I Stage 73, by Jeff Learman. CC BY-SA, with the
//    author's note "free to use in your music without share-alike or attribution".
//    https://github.com/sfzinstruments/jlearman.jRhodes3d
//  - Salamander Grand Piano (Yamaha C5) by Alexander Holm. CC BY 3.0.
//    Hosted by the Tone.js project: https://tonejs.github.io/audio/salamander/
//  - FreePats "Honky-tonk Piano" (Francis Bacon player piano), recorded by Piotr Barcz.
//    CC0 1.0. https://freepats.zenvoid.org/Piano/honky-tonk-piano.html
//  - D. Smolken 1958 Otto Rubner double bass (loaded with smplr's Smolken loader).
//    Royalty-free for commercial and non-commercial use.

import type { SmplrPreset, SmplrRegion } from 'smplr';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const noteName = (midi: number) => `${NOTE_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;

/** Region per sampled key, each covering the keys halfway to its neighbours. */
function spreadRegions(
  sampled: number[],
  sampleFor: (midi: number) => string,
  extra: Partial<SmplrRegion> = {}
): SmplrRegion[] {
  return sampled.map((pitch, i) => {
    const lo = i === 0 ? 21 : Math.floor((sampled[i - 1] + pitch) / 2) + 1;
    const hi = i === sampled.length - 1 ? 108 : Math.floor((pitch + sampled[i + 1]) / 2);
    return { sample: sampleFor(pitch), pitch, keyRange: [lo, hi], ...extra };
  });
}

// ─── Rhodes Mark I (jRhodes3d, stereo) ───────────────────────────
// 15 sampled keys x 5 strike layers. Layer _5 is the softest, _1 the hardest (bark).
// Three layers are used (5, 3, 1) to keep the download around 12 MB.
// Note: these files have no loop points; notes ring out for up to ~25 s like the real thing.
const RHODES_BASE = 'https://smpldsnds.github.io/sfzinstruments-jlearman-jrhodes3d/jRhodes3d-st';
const RHODES_KEYS = [29, 35, 40, 45, 50, 55, 59, 62, 65, 71, 76, 81, 86, 91, 96];
const RHODES_LAYERS: { layer: number; velRange: [number, number] }[] = [
  { layer: 5, velRange: [1, 54] },
  { layer: 3, velRange: [55, 99] },
  { layer: 1, velRange: [100, 127] },
];

// Strike layers that exist for each sampled key (the top keys were not sampled at every layer)
const RHODES_AVAILABLE: Record<number, number[]> = {
  71: [1, 2, 4, 5], 76: [1, 2, 4, 5], 81: [2, 4, 5], 86: [2, 4, 5], 91: [2, 4, 5], 96: [2, 4, 5],
};

export function rhodesMk1Preset(): SmplrPreset {
  const fileName = (midi: number, wanted: number) => {
    const have = RHODES_AVAILABLE[midi] ?? [1, 2, 3, 4, 5];
    // Nearest existing layer; on a tie take the softer one (higher number)
    const layer = have.reduce((best, l) =>
      Math.abs(l - wanted) < Math.abs(best - wanted) || (Math.abs(l - wanted) === Math.abs(best - wanted) && l > best) ? l : best
    );
    return `A_${String(midi).padStart(3, '0')}__${noteName(midi).replace('#', 's')}_${layer}-ST`;
  };
  return {
    meta: { name: 'Rhodes Mark I Stage 73 (jRhodes3d)', license: 'CC BY-SA (free use, see source)', source: 'https://github.com/sfzinstruments/jlearman.jRhodes3d' },
    samples: { baseUrl: RHODES_BASE, formats: ['ogg', 'm4a'] },
    // +6 dB: level-matched to the Splendid Grand (measured peak at full velocity)
    defaults: { ampRelease: 0.35, volume: 6 },
    groups: RHODES_LAYERS.map(({ layer, velRange }) => ({
      velRange,
      regions: spreadRegions(RHODES_KEYS, (m) => fileName(m, layer)),
    })),
  };
}

// ─── Salamander Grand (Yamaha C5) ────────────────────────────────
// Sampled every minor third from A0 to C8 (A, C, D#, F#), one velocity layer.
const SALAMANDER_BASE = 'https://tonejs.github.io/audio/salamander';

export function salamanderGrandPreset(): SmplrPreset {
  const keys: number[] = [];
  for (let m = 21; m <= 108; m += 3) keys.push(m);
  return {
    meta: { name: 'Salamander Grand Piano (Yamaha C5)', license: 'CC BY 3.0, Alexander Holm', source: 'https://tonejs.github.io/audio/salamander/' },
    samples: { baseUrl: SALAMANDER_BASE, formats: ['mp3'] },
    // +11 dB: these mp3s are normalised much lower than the other pianos
    defaults: { ampRelease: 0.6, volume: 11 },
    groups: [{ regions: spreadRegions(keys, (m) => noteName(m).replace('#', 's')) }],
  };
}

// ─── FreePats Honky-tonk Piano ───────────────────────────────────
// The full set has every key; roughly every third key is loaded (the set has a few
// gaps, so the list below was picked from the files that exist).
const HONKY_BASE = 'https://smpldsnds.github.io/freepats-old-piano-fb/samples';
const HONKY_KEYS = [20, 23, 27, 30, 33, 36, 39, 41, 44, 47, 50, 53, 56, 59, 62, 65, 68, 71, 74, 77, 80, 83, 86, 89, 92, 95, 98, 101, 104, 107];

export function honkyTonkPreset(): SmplrPreset {
  const map: Record<string, string> = {};
  const regions = spreadRegions(HONKY_KEYS, (m) => {
    const name = noteName(m);
    map[name] = encodeURIComponent(name); // '#' must be escaped in the URL
    return name;
  });
  return {
    meta: { name: 'Honky-tonk Piano (FreePats)', license: 'CC0 1.0', source: 'https://freepats.zenvoid.org/Piano/honky-tonk-piano.html' },
    samples: { baseUrl: HONKY_BASE, formats: ['ogg', 'm4a'], map },
    defaults: { ampRelease: 0.5 },
    groups: [{ regions }],
  };
}
