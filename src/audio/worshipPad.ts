// ─── Worship Layer Pad Engine ────────────────────────────────────────
// The pad layers inside piano / keys patches (WARM PAD, SWEEP, TRITON AIR).
// Voiced as a supporting bed: it gives the playing body without flooding the mix.
//  - Rounded waveforms (harmonics fall off faster than a saw), small detune
//  - No resonant "wah" on every chord: a gentle swell instead
//  - Steady level whatever the touch, so it doesn't jump with piano dynamics
//  - Register taper: quiet under left-hand bass notes, never bright on top
//  - Bus EQ leaves room for the band: low cut (bass / left hand), presence dip
//    (piano attack and vocals), and a wide stereo chorus that keeps the centre clear
// Low CPU for live use: 2 oscillators per voice, 0 ms loading.

export type WorshipPadMode = 'sweep' | 'lush' | 'warm' | 'triton';

export interface WorshipPadOptions {
  destination: AudioNode;
  mode?: WorshipPadMode;
  onLoadProgress?: (progress: { loaded: number; total: number; percent: number }) => void;
}

interface PadVoicing {
  /** Harmonic roll-off exponent: 1 = sawtooth, 2 ≈ very soft / flute-like */
  rolloff: number;
  detuneCents: number;
  /** Filter cutoff when the note starts, and where it settles (Hz, before tone scaling) */
  startCutoff: number;
  sustainCutoff: number;
  q: number;
  /** Default swell time (s); a patch's `attack` can lengthen it */
  attack: number;
  /** How much playing harder brightens / raises the pad (0 = not at all, 1 = fully) */
  velocityDepth: number;
  level: number;
}

const VOICINGS: Record<WorshipPadMode, PadVoicing> = {
  // Under piano / Rhodes: soft and round, sits low in the picture
  warm: { rolloff: 1.35, detuneCents: 4, startCutoff: 750, sustainCutoff: 2000, q: 0.5, attack: 0.6, velocityDepth: 0.2, level: 0.48 },
  // A bit more motion and air, still no resonant peak
  lush: { rolloff: 1.4, detuneCents: 7, startCutoff: 850, sustainCutoff: 2300, q: 0.6, attack: 0.5, velocityDepth: 0.25, level: 0.42 },
  // Slow filter opening is the point of this one, kept gentle
  sweep: { rolloff: 1.2, detuneCents: 8, startCutoff: 380, sustainCutoff: 2400, q: 0.9, attack: 1.4, velocityDepth: 0.3, level: 0.38 },
  // Glassy and bright, but shelved off where vocals sit
  triton: { rolloff: 1.15, detuneCents: 6, startCutoff: 1200, sustainCutoff: 3400, q: 0.6, attack: 0.4, velocityDepth: 0.3, level: 0.34 },
};

/**
 * Register taper: a pad under the left hand muddies the bass, and a pad on top of the melody
 * masks it. Full level through the middle of the keyboard (C3–C6), fading below and easing above.
 */
function registerGain(note: number): number {
  if (note < 48) return Math.max(0.18, 1 - (48 - note) * 0.06); // C3 → 1, C2 → 0.28
  if (note > 84) return Math.max(0.55, 1 - (note - 84) * 0.025);
  return 1;
}

interface ActivePadVoice {
  stopId: string;
  note: number;
  voiceGain: GainNode;
  filter: BiquadFilterNode;
  oscillators: OscillatorNode[];
  isReleased: boolean;
  stop: (timeOrFade?: number) => void;
}

export class WorshipPadChannel {
  readonly context: AudioContext;
  readonly input: GainNode;
  private readonly faderGain: GainNode;
  private readonly pannerNode: StereoPannerNode | null = null;
  private readonly destination: AudioNode;
  private readonly sendGains: Map<string, GainNode> = new Map();
  private _volume: number = 100;
  private _pan: number = 0;

  constructor(ctx: AudioContext, destination: AudioNode) {
    this.context = ctx;
    this.destination = destination;

    this.input = ctx.createGain();
    this.faderGain = ctx.createGain();
    this.faderGain.gain.setValueAtTime(this.calcGain(100), ctx.currentTime);

    if (typeof (ctx as any).createStereoPanner === 'function') {
      this.pannerNode = ctx.createStereoPanner();
      this.input.connect(this.faderGain);
      this.faderGain.connect(this.pannerNode);
      this.pannerNode.connect(this.destination);
    } else {
      this.input.connect(this.faderGain);
      this.faderGain.connect(this.destination);
    }
  }

  private calcGain(vol: number): number {
    const norm = Math.max(0, Math.min(127, vol)) / 127;
    return Math.pow(norm, 1.8) * 0.90;
  }

  get volume(): number {
    return this._volume;
  }

  set volume(val: number) {
    this._volume = val;
    const now = this.context.currentTime;
    const target = this.calcGain(val);
    this.faderGain.gain.cancelScheduledValues(now);
    this.faderGain.gain.setTargetAtTime(target, now, 0.02);
  }

  get pan(): number {
    return this._pan;
  }

  set pan(val: number) {
    this._pan = val;
    if (this.pannerNode) {
      const now = this.context.currentTime;
      const clamped = Math.max(-1, Math.min(1, val));
      this.pannerNode.pan.cancelScheduledValues(now);
      this.pannerNode.pan.setTargetAtTime(clamped, now, 0.02);
    }
  }

  addEffect(name: string, targetNode: AudioNode | { input: AudioNode }, mix: number) {
    const input = targetNode && typeof targetNode === 'object' && 'input' in targetNode 
      ? (targetNode as any).input 
      : targetNode;
      
    if (!input || !(input instanceof AudioNode)) return;

    let sendGain = this.sendGains.get(name);
    if (!sendGain) {
      sendGain = this.context.createGain();
      this.faderGain.connect(sendGain);
      sendGain.connect(input);
      this.sendGains.set(name, sendGain);
    }
    const now = this.context.currentTime;
    sendGain.gain.cancelScheduledValues(now);
    sendGain.gain.setTargetAtTime(Math.max(0, Math.min(1, mix)), now, 0.02);
  }

  setEffectMix(name: string, mix: number) {
    const sendGain = this.sendGains.get(name);
    if (sendGain) {
      const now = this.context.currentTime;
      sendGain.gain.cancelScheduledValues(now);
      sendGain.gain.setTargetAtTime(Math.max(0, Math.min(1, mix)), now, 0.02);
    }
  }

  addInsert(effect: AudioNode | { input: AudioNode; output: AudioNode }) {
    try {
      this.input.disconnect(this.faderGain);
      if (effect && typeof effect === 'object' && 'input' in effect && 'output' in effect) {
        this.input.connect(effect.input);
        effect.output.connect(this.faderGain);
      } else if (effect instanceof AudioNode) {
        this.input.connect(effect);
        effect.connect(this.faderGain);
      }
    } catch {}
  }

  disconnect() {
    try {
      this.input.disconnect();
      this.faderGain.disconnect();
      if (this.pannerNode) this.pannerNode.disconnect();
      for (const sg of this.sendGains.values()) {
        sg.disconnect();
      }
      this.sendGains.clear();
    } catch {}
  }
}

export class WorshipPadSynth {
  readonly ctx: AudioContext;
  readonly output: WorshipPadChannel;
  readonly mode: WorshipPadMode;
  readonly ready: Promise<void>;
  readonly loaded: boolean = true;
  readonly loadProgress = { loaded: 1, total: 1, percent: 100 };

  private activeVoices: Map<string, ActivePadVoice> = new Map();
  private voiceSeq = 0;
  private modWheelAmount = 0; // 0 to 1
  private globalDetuneCents = 0;

  // Master bus for this pad layer
  private padBus: GainNode;
  private busFilter: BiquadFilterNode;
  private busLfo: OscillatorNode;
  private busLfoGain: GainNode;
  private chorusLfo: OscillatorNode;
  private chorusLfoR: OscillatorNode;
  private readonly voicing: PadVoicing;
  private wave: PeriodicWave | null = null;

  constructor(ctx: AudioContext, options: WorshipPadOptions) {
    this.ctx = ctx;
    this.mode = options.mode ?? 'sweep';
    this.voicing = VOICINGS[this.mode] ?? VOICINGS.warm;
    this.output = new WorshipPadChannel(ctx, options.destination);
    this.ready = Promise.resolve();

    if (options.onLoadProgress) {
      setTimeout(() => {
        options.onLoadProgress?.({ loaded: 1, total: 1, percent: 100 });
      }, 0);
    }

    const now = ctx.currentTime;

    // Submix bus for all pad voices
    this.padBus = ctx.createGain();
    this.padBus.gain.setValueAtTime(0.68, now);

    // Shared bus breathing filter (subtle overall motion)
    this.busFilter = ctx.createBiquadFilter();
    this.busFilter.type = 'lowpass';
    this.busFilter.frequency.setValueAtTime(7000, now);
    this.busFilter.Q.value = 0.707;

    this.busLfo = ctx.createOscillator();
    this.busLfo.type = 'sine';
    this.busLfo.frequency.setValueAtTime(0.075, now); // ~13.3s breathing cycle
    this.busLfoGain = ctx.createGain();
    this.busLfoGain.gain.setValueAtTime(250, now);
    this.busLfo.connect(this.busLfoGain);
    this.busLfoGain.connect(this.busFilter.frequency);
    this.busLfo.start(now);

    // Analog saturation curve (odd length = 513 samples for exact zero DC offset)
    const shaper = ctx.createWaveShaper();
    shaper.curve = this.createWarmSaturationCurve(513) as any;

    // Stereo Dimension D chorus
    const { input: chorusIn, output: chorusOut, lfoL, lfoR } = this.createDimensionalChorus();
    this.chorusLfo = lfoL;
    this.chorusLfoR = lfoR;

    // Leave the low end to the bass / left hand
    const lowCut = ctx.createBiquadFilter();
    lowCut.type = 'highpass';
    lowCut.frequency.value = 115;
    lowCut.Q.value = 0.6;
    // Leave the presence range to piano attack and vocals
    const presenceDip = ctx.createBiquadFilter();
    presenceDip.type = 'peaking';
    presenceDip.frequency.value = 2600;
    presenceDip.Q.value = 0.8;
    presenceDip.gain.value = -4;

    this.padBus.connect(lowCut);
    lowCut.connect(this.busFilter);
    this.busFilter.connect(shaper);
    // Voices are kept low into the shaper (gentle warmth, no distortion); make the level up after
    const makeup = ctx.createGain();
    makeup.gain.value = 1.3;
    shaper.connect(presenceDip);
    presenceDip.connect(makeup);
    makeup.connect(chorusIn);
    chorusOut.connect(this.output.input);
  }

  /** Band-limited waveform whose harmonics fall off as 1/n^rolloff (1 = sawtooth). */
  private getWave(): PeriodicWave {
    if (!this.wave) {
      const n = 40;
      const real = new Float32Array(n + 1);
      const imag = new Float32Array(n + 1);
      // Fundamental at a sawtooth's level (2/π); no auto-normalisation, which would scale a
      // rounded wave far hotter than a saw and drive the saturation stage into distortion.
      for (let h = 1; h <= n; h++) imag[h] = (2 / Math.PI) / Math.pow(h, this.voicing.rolloff);
      this.wave = this.ctx.createPeriodicWave(real, imag, { disableNormalization: true });
    }
    return this.wave;
  }

  private createWarmSaturationCurve(samples: number): Float32Array {
    const curve = new Float32Array(samples);
    const half = (samples - 1) / 2;
    for (let i = 0; i < samples; ++i) {
      const x = (i - half) / half;
      curve[i] = Math.tanh(x * 1.25) * 0.90;
    }
    return curve;
  }

  // Lightweight single-LFO chorus: one delay + one oscillator instead of
  // the original 4-oscillator stereo Dimension-D splitter. Saves ~4 audio
  // graph nodes per pad instance while keeping the characteristic shimmer.
  private createDimensionalChorus(): { input: AudioNode; output: AudioNode; lfoL: OscillatorNode; lfoR: OscillatorNode } {
    const input = this.ctx.createGain();
    const output = this.ctx.createGain();

    const dry = this.ctx.createGain();
    dry.gain.value = 0.55;
    input.connect(dry);
    dry.connect(output);

    // Two delay taps driven by one LFO in opposite phase, one per side: the pad spreads wide
    // and the centre (where piano and vocals sit) stays clearer.
    const delayL = this.ctx.createDelay(0.06);
    delayL.delayTime.value = 0.019;
    const delayR = this.ctx.createDelay(0.06);
    delayR.delayTime.value = 0.025;

    const lfoL = this.ctx.createOscillator();
    lfoL.type = 'sine';
    lfoL.frequency.value = 0.42;

    const depthL = this.ctx.createGain();
    depthL.gain.value = 0.0026;
    const depthR = this.ctx.createGain();
    depthR.gain.value = -0.0026;
    lfoL.connect(depthL);
    lfoL.connect(depthR);
    depthL.connect(delayL.delayTime);
    depthR.connect(delayR.delayTime);

    const now = this.ctx.currentTime;
    lfoL.start(now);
    const lfoR = lfoL;

    input.connect(delayL);
    input.connect(delayR);

    const merger = this.ctx.createChannelMerger(2);
    const wetL = this.ctx.createGain();
    const wetR = this.ctx.createGain();
    wetL.gain.value = 0.6;
    wetR.gain.value = 0.6;
    delayL.connect(wetL);
    delayR.connect(wetR);
    wetL.connect(merger, 0, 0);
    wetR.connect(merger, 0, 1);
    merger.connect(output);

    return { input, output, lfoL, lfoR };
  }

  start(options: {
    note: number;
    velocity?: number;
    ampRelease?: number;
    lpfCutoffHz?: number;
    detune?: number;
    stopId?: string;
    onEnded?: () => void;
    /** Patch voicing: swell time (s) */
    attack?: number;
    /** Patch voicing: 0–1 brightness (1 = as designed) */
    tone?: number;
  }): () => void {
    const { note, velocity = 100, ampRelease = 3.8, detune = 0, stopId, onEnded, attack = 0, tone = 1 } = options;
    const now = this.ctx.currentTime;
    const id = stopId ?? `pad_v_${++this.voiceSeq}`;

    // Polyphony management: limit to 10 concurrent voices (was 16)
    // — 10 voices × 2 oscs = 20 OscillatorNodes max, well within budget.
    if (this.activeVoices.size >= 10) {
      let victimKey: string | undefined;
      for (const [k, v] of this.activeVoices.entries()) {
        if (v.isReleased) {
          victimKey = k;
          break;
        }
      }
      if (!victimKey) {
        victimKey = this.activeVoices.keys().next().value;
      }
      if (victimKey) {
        const victim = this.activeVoices.get(victimKey);
        if (victim) {
          try {
            victim.stop(0.02);
          } catch {}
        }
        this.activeVoices.delete(victimKey);
      }
    }

    const freq = 440 * Math.pow(2, (note - 69) / 12);
    const vNorm = Math.max(1, Math.min(127, velocity)) / 127;
    const totalDetune = detune + this.globalDetuneCents;
    const v = this.voicing;
    // Playing harder only nudges the pad: it stays a steady bed under the piano's dynamics
    const touch = 1 - v.velocityDepth + v.velocityDepth * vNorm;
    // Patch tone (0–1, darker below 1) and the mod wheel open / close the filter
    const toneScale = 0.45 + 0.55 * Math.max(0, Math.min(1, tone));
    const wheel = 1 + this.modWheelAmount * 1.6;
    // Keep upper notes from getting brighter than the rest (limit filter key-tracking)
    const keyTrack = Math.min(1.25, Math.max(0.85, Math.pow(2, (note - 60) / 48)));
    const startCutoff = v.startCutoff * toneScale * keyTrack * (0.85 + 0.15 * touch);
    const sustainCutoff = Math.min(9000, v.sustainCutoff * toneScale * keyTrack * touch * wheel);
    const swell = Math.max(v.attack, attack);

    // Per-voice gain envelope
    const voiceGain = this.ctx.createGain();
    voiceGain.gain.setValueAtTime(0.0001, now);

    // Gentle low-pass: opens slowly while the note swells in (no resonant sweep peak)
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(v.q, now);
    filter.frequency.setValueAtTime(startCutoff, now);
    filter.frequency.setTargetAtTime(sustainCutoff, now, Math.max(0.15, swell * 0.8));

    filter.connect(voiceGain);
    voiceGain.connect(this.padBus);

    // ── 2-oscillator voice: two slightly detuned copies of a rounded waveform ──
    const oscillators: OscillatorNode[] = [];
    const wave = this.getWave();
    for (const cents of [-v.detuneCents, v.detuneCents]) {
      const osc = this.ctx.createOscillator();
      osc.setPeriodicWave(wave);
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime(cents + totalDetune, now);
      osc.connect(filter);
      osc.start(now);
      oscillators.push(osc);
    }

    // Amplitude: smooth swell to a steady level, scaled by register
    // Up to ~3 dB louder when played harder: some life, but no jumps
    const targetPeak = 0.42 * v.level * (0.7 + 0.3 * vNorm) * registerGain(note);
    voiceGain.gain.linearRampToValueAtTime(targetPeak, now + swell);

    const activeVoice: ActivePadVoice = {
      stopId: id,
      note,
      voiceGain,
      filter,
      oscillators,
      isReleased: false,
      stop: () => {},
    };

    const stopFn = (timeOrFade?: number) => {
      // Accept either an absolute AudioContext timestamp (like smplr) or a
      // plain duration in seconds. If the value is > 2 it is almost certainly
      // an absolute timestamp (ctx.currentTime grows continuously from page
      // load), so convert it to a duration. Values ≤ 2 are treated as a
      // duration directly (forced-cutoff fades like 0.02s or natural 1-2s).
      const releaseNow = this.ctx.currentTime;
      let fadeSec: number | undefined;
      if (timeOrFade !== undefined) {
        fadeSec = timeOrFade > 2 ? Math.max(0, timeOrFade - releaseNow) : timeOrFade;
      }
      const isForcedCutoff = fadeSec !== undefined && fadeSec < 0.5;
      if (activeVoice.isReleased && !isForcedCutoff) return;
      activeVoice.isReleased = true;
      const releaseDuration = fadeSec ?? Math.max(1.5, Math.min(4.8, ampRelease));

      try {
        voiceGain.gain.cancelScheduledValues(releaseNow);
        voiceGain.gain.setValueAtTime(voiceGain.gain.value, releaseNow);
        if (isForcedCutoff) {
          voiceGain.gain.linearRampToValueAtTime(0.00001, releaseNow + Math.max(0.008, fadeSec!));
        } else {
          const tau = Math.max(0.06, releaseDuration / 3.4);
          voiceGain.gain.setTargetAtTime(0.00001, releaseNow, tau);
        }

        filter.frequency.cancelScheduledValues(releaseNow);
        filter.frequency.setValueAtTime(filter.frequency.value, releaseNow);
        filter.frequency.setTargetAtTime(160, releaseNow, Math.max(0.02, releaseDuration / 3));
      } catch {}

      if (isForcedCutoff) {
        const stopTime = releaseNow + Math.max(0.01, fadeSec!);
        for (const osc of oscillators) {
          try {
            osc.stop(stopTime);
          } catch {}
        }
        const killDelayMs = Math.max(15, Math.round((fadeSec! + 0.02) * 1000));
        setTimeout(() => {
          try {
            for (const osc of oscillators) {
              try { osc.stop(); } catch {}
              try { osc.disconnect(); } catch {}
            }
            filter.disconnect();
            voiceGain.disconnect();
          } catch {}
          this.activeVoices.delete(id);
          onEnded?.();
        }, killDelayMs);
      } else {
        const stopTime = releaseNow + releaseDuration + 0.05;
        for (const osc of oscillators) {
          try {
            osc.stop(stopTime);
          } catch {}
        }

        oscillators[0].onended = () => {
          try {
            for (const osc of oscillators) {
              try { osc.disconnect(); } catch {}
            }
            filter.disconnect();
            voiceGain.disconnect();
          } catch {}
          this.activeVoices.delete(id);
          onEnded?.();
        };
      }
    };

    activeVoice.stop = stopFn;
    this.activeVoices.set(id, activeVoice);

    return (timeOrFade?: number) => stopFn(timeOrFade);
  }

  setCC(cc: number, value: number) {
    if (cc === 1) {
      this.modWheelAmount = Math.max(0, Math.min(127, value)) / 127;
      const now = this.ctx.currentTime;
      const target = Math.min(9000, this.voicing.sustainCutoff * (1 + this.modWheelAmount * 1.6));
      for (const voice of this.activeVoices.values()) {
        if (!voice.isReleased) {
          try {
            voice.filter.frequency.setTargetAtTime(target, now, 0.08);
          } catch {}
        }
      }
    }
  }

  getCC(cc: number): number {
    if (cc === 1) return Math.round(this.modWheelAmount * 127);
    return 0;
  }

  setDetune(cents: number) {
    this.globalDetuneCents = cents;
    const now = this.ctx.currentTime;
    for (const voice of this.activeVoices.values()) {
      for (const osc of voice.oscillators) {
        try {
          osc.detune.setTargetAtTime(osc.detune.value + cents, now, 0.02);
        } catch {}
      }
    }
  }

  stop() {
    for (const voice of Array.from(this.activeVoices.values())) {
      try {
        voice.stop(0.02);
      } catch {}
    }
    // Hard safeguard: also directly stop and disconnect any active oscillators
    for (const voice of Array.from(this.activeVoices.values())) {
      try {
        voice.voiceGain.gain.setValueAtTime(0, this.ctx.currentTime);
        for (const osc of voice.oscillators) {
          try { osc.stop(); } catch {}
          try { osc.disconnect(); } catch {}
        }
        voice.filter.disconnect();
        voice.voiceGain.disconnect();
      } catch {}
    }
    this.activeVoices.clear();
  }

  dispose() {
    this.stop();
    try {
      this.busLfo.stop();
      this.busLfo.disconnect();
      this.chorusLfo.stop();
      this.chorusLfo.disconnect();
      this.chorusLfoR.stop();
      this.chorusLfoR.disconnect();
      this.padBus.disconnect();
      this.output.disconnect();
    } catch {}
  }
}
