import { engine } from './engine';
import { arpeggiator } from './arpeggiator';

export type VelocityCurve = 'linear' | 'soft' | 'hard' | 'fixed';
export type SustainPolarity = 'normal' | 'inverted' | 'disabled';

export interface MidiLogEntry {
  id: string;
  time: string;
  type: 'note-on' | 'note-off' | 'sustain' | 'cc' | 'pitchbend' | 'other';
  device: string;
  channel: number;
  note?: number;
  noteName?: string;
  velocity?: number;
  cc?: number;
  value?: number;
  summary: string;
}

export interface MidiSettings {
  selectedDeviceId: string; // 'all' or specific device id
  velocityCurve: VelocityCurve;
  fixedVelocity: number;
  sustainCC: number;
  sustainPolarity: SustainPolarity;
  modCC: number;
  volumeCC: number;
  reverbCC: number;
  tuningFreq: number; // 440 or 432
  audioOutputMode: 'stereo' | 'mono';
  damperNoise: boolean;
  damperNoiseVolume: number; // 0-100
  limiter: boolean;
}

const DEFAULT_SETTINGS: MidiSettings = {
  selectedDeviceId: 'all',
  velocityCurve: 'linear',
  fixedVelocity: 120,
  sustainCC: 64,
  sustainPolarity: 'normal',
  modCC: 1,
  volumeCC: 7,
  reverbCC: 91,
  tuningFreq: 440,
  audioOutputMode: 'stereo',
  damperNoise: true,
  damperNoiseVolume: 60,
  limiter: true,
};

export class MidiManager {
  private midiAccess: WebMidi.MIDIAccess | null = null;
  private onStateChangeCallback: ((connected: boolean, deviceName: string, devices: { id: string; name: string }[]) => void) | null = null;
  private onActivityCallback: (() => void) | null = null;
  private onSustainCallback: ((on: boolean) => void) | null = null;
  private onVolumeCallback: ((val: number) => void) | null = null;
  private onReverbCallback: ((val: number) => void) | null = null;
  private onFirstNoteCallback: (() => void) | null = null;

  private settings: MidiSettings = { ...DEFAULT_SETTINGS };

  constructor() {
    const saved = localStorage.getItem('smotif-midi-settings');
    if (saved) {
      try {
        this.settings = { ...DEFAULT_SETTINGS, ...JSON.parse(saved) };
      } catch {
        this.settings = { ...DEFAULT_SETTINGS };
      }
    }
    if (this.settings.damperNoise !== undefined) {
      engine.setDamperNoiseEnabled(this.settings.damperNoise);
    }
    if (this.settings.damperNoiseVolume !== undefined) {
      engine.setDamperNoiseVolume(this.settings.damperNoiseVolume / 100);
    }
    if (this.settings.limiter !== undefined) {
      engine.setLimiterEnabled(this.settings.limiter);
    }
  }

  setOnFirstNote(cb: () => void) {
    this.onFirstNoteCallback = cb;
  }

  getSettings(): MidiSettings {
    return { ...this.settings };
  }

  updateSettings(newSettings: Partial<MidiSettings>) {
    this.settings = { ...this.settings, ...newSettings };
    localStorage.setItem('smotif-midi-settings', JSON.stringify(this.settings));
    this.updateInputs();
    
    if (newSettings.audioOutputMode) {
      engine.setAudioOutputMode(newSettings.audioOutputMode);
    }
    if (newSettings.damperNoise !== undefined) {
      engine.setDamperNoiseEnabled(newSettings.damperNoise);
    }
    if (newSettings.damperNoiseVolume !== undefined) {
      engine.setDamperNoiseVolume(newSettings.damperNoiseVolume / 100);
    }
    if (newSettings.limiter !== undefined) {
      engine.setLimiterEnabled(newSettings.limiter);
    }
  }

  async init(
    onStateChange?: (connected: boolean, deviceName: string, devices: { id: string; name: string }[]) => void,
    onActivity?: () => void,
    onSustain?: (on: boolean) => void,
    onVolume?: (val: number) => void,
    onReverb?: (val: number) => void
  ) {
    if (onStateChange) this.onStateChangeCallback = onStateChange;
    if (onActivity) this.onActivityCallback = onActivity;
    if (onSustain) this.onSustainCallback = onSustain;
    if (onVolume) this.onVolumeCallback = onVolume;
    if (onReverb) this.onReverbCallback = onReverb;

    engine.setAudioOutputMode(this.settings.audioOutputMode);

    try {
      if (navigator.requestMIDIAccess) {
        this.midiAccess = (await navigator.requestMIDIAccess({ sysex: false })) as any;
        if (this.midiAccess) {
          this.midiAccess.onstatechange = () => this.updateInputs();
          this.updateInputs();
        }
      } else {
        console.warn('Web MIDI API not supported in this browser.');
      }
    } catch (err) {
      console.error('Failed to get MIDI access', err);
    }
  }

  getAvailableDevices(): { id: string; name: string }[] {
    if (!this.midiAccess) return [];
    const devices: { id: string; name: string }[] = [];
    for (const input of this.midiAccess.inputs.values()) {
      devices.push({
        id: input.id,
        name: input.name || `MIDI Device ${input.id}`,
      });
    }
    return devices;
  }

  private updateInputs() {
    if (!this.midiAccess) return;

    const devices = this.getAvailableDevices();
    const hasInput = devices.length > 0;
    let deviceName = '';

    // If selectedDeviceId is not 'all' and does not match any connected device, automatically fall back to 'all'
    if (this.settings.selectedDeviceId !== 'all' && !devices.some((d) => d.id === this.settings.selectedDeviceId)) {
      this.settings.selectedDeviceId = 'all';
      try {
        localStorage.setItem('smotif-midi-settings', JSON.stringify(this.settings));
      } catch {}
    }

    for (const input of this.midiAccess.inputs.values()) {
      if (this.settings.selectedDeviceId === 'all' || this.settings.selectedDeviceId === input.id) {
        input.onmidimessage = (e: WebMidi.MIDIMessageEvent) => this.handleMidiMessage(e);
        if (!deviceName) deviceName = input.name || 'MIDI Device';
      } else {
        input.onmidimessage = null;
      }
    }

    if (this.settings.selectedDeviceId !== 'all') {
      const selected = devices.find((d) => d.id === this.settings.selectedDeviceId);
      if (selected) deviceName = selected.name;
    } else if (devices.length > 0) {
      deviceName = devices[0].name || `All Inputs (${devices.length})`;
    }

    this.onStateChangeCallback?.(hasInput, deviceName || 'MIDI Device', devices);
  }

  private transformVelocity(rawVel: number): number {
    if (rawVel <= 0) return 0;
    const v = rawVel / 127; // 0 to 1

    switch (this.settings.velocityCurve) {
      case 'soft':
        return Math.round(Math.min(127, Math.pow(v, 0.6) * 127));
      case 'hard':
        return Math.round(Math.min(127, Math.pow(v, 1.6) * 127));
      case 'fixed':
        return this.settings.fixedVelocity;
      case 'linear':
      default:
        return rawVel;
    }
  }

  private runningStatusMap: Map<string, number> = new Map();
  private midiLog: MidiLogEntry[] = [];
  private logListeners: Set<(entries: MidiLogEntry[]) => void> = new Set();
  private noteNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

  private getNoteName(note: number): string {
    const oct = Math.floor(note / 12) - 1;
    const name = this.noteNames[note % 12];
    return `${name}${oct}`;
  }

  getMidiLog(): MidiLogEntry[] {
    return [...this.midiLog];
  }

  clearMidiLog() {
    this.midiLog = [];
    this.notifyLogListeners();
  }

  subscribeLog(cb: (entries: MidiLogEntry[]) => void): () => void {
    this.logListeners.add(cb);
    cb([...this.midiLog]);
    return () => {
      this.logListeners.delete(cb);
    };
  }

  private notifyLogListeners() {
    const copy = [...this.midiLog];
    this.logListeners.forEach((cb) => cb(copy));
  }

  private addLogEntry(entry: Omit<MidiLogEntry, 'id' | 'time'>) {
    const now = new Date();
    const timeStr = `${now.toTimeString().split(' ')[0]}.${String(now.getMilliseconds()).padStart(3, '0')}`;
    const newEntry: MidiLogEntry = {
      ...entry,
      id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      time: timeStr,
    };
    this.midiLog.unshift(newEntry);
    if (this.midiLog.length > 30) {
      this.midiLog.pop();
    }
    this.notifyLogListeners();
  }

  private handleMidiMessage(event: WebMidi.MIDIMessageEvent) {
    const data = event.data;
    if (!data || data.length === 0) return;

    const deviceName = (event.target as any)?.name || 'MIDI';
    const deviceId = (event.target as any)?.id || 'default';
    let runningStatus = this.runningStatusMap.get(deviceId) || 0;

    let i = 0;
    while (i < data.length) {
      let status = data[i];

      // 1. System Real-Time messages (1-byte: 0xF8 - 0xFF)
      // Keyboards like Alesis Recital send Active Sensing (0xFE) every ~300ms.
      // Real-time bytes NEVER reset running status and must be skipped without altering state.
      if (status >= 0xf8) {
        i++;
        continue;
      }

      // 2. System Common / SysEx messages (0xF0 - 0xF7)
      // SysEx messages reset running status for this device.
      if (status >= 0xf0) {
        runningStatus = 0;
        this.runningStatusMap.set(deviceId, 0);
        i++;
        while (i < data.length && data[i] < 0x80) {
          i++;
        }
        continue;
      }

      let data1: number | undefined;
      let data2: number | undefined;

      // 3. Status Byte vs Running Status
      if (status >= 0x80) {
        // Explicit status byte received: update running status and advance past it
        runningStatus = status;
        this.runningStatusMap.set(deviceId, status);
        data1 = data[i + 1];
        data2 = data[i + 2];
        i++; // advance past status byte
      } else {
        // Data byte received under Running Status!
        if (runningStatus === 0) {
          // Stray data byte with no active running status, skip safely
          i++;
          continue;
        }
        status = runningStatus;
        data1 = data[i];
        data2 = data[i + 1];
        // Note: do not advance past a status byte here because none was transmitted
      }

      const cmd = status & 0xf0;
      const channel = (status & 0x0f) + 1;

      // Note On: 0x90 (note, velocity)
      if (cmd === 0x90) {
        if (data1 !== undefined) {
          const rawVel = data2 !== undefined ? data2 : 0;
          if (rawVel > 0) {
            const vel = this.transformVelocity(rawVel);
            const consumed = arpeggiator.handleNoteOn(data1, vel);
            if (!consumed) {
              engine.noteOn(data1, vel);
            }
            this.onFirstNoteCallback?.();
            this.onActivityCallback?.();
            this.addLogEntry({
              type: 'note-on',
              device: deviceName,
              channel,
              note: data1,
              noteName: this.getNoteName(data1),
              velocity: rawVel,
              summary: `Note On: ${this.getNoteName(data1)} (${data1}) · Vel ${rawVel}`,
            });
          } else {
            // Note On with velocity 0 is Note Off (standard for Alesis Recital & many digital pianos)
            const consumed = arpeggiator.handleNoteOff(data1);
            if (!consumed) {
              engine.noteOff(data1);
            }
            this.onActivityCallback?.();
            this.addLogEntry({
              type: 'note-off',
              device: deviceName,
              channel,
              note: data1,
              noteName: this.getNoteName(data1),
              velocity: 0,
              summary: `Note Off: ${this.getNoteName(data1)} (${data1}) · [Vel 0]`,
            });
          }
        }
        i += data2 !== undefined ? 2 : 1;
      }
      // Note Off: 0x80 (note, release velocity)
      else if (cmd === 0x80) {
        if (data1 !== undefined) {
          const consumed = arpeggiator.handleNoteOff(data1);
          if (!consumed) {
            engine.noteOff(data1);
          }
          this.onActivityCallback?.();
          this.addLogEntry({
            type: 'note-off',
            device: deviceName,
            channel,
            note: data1,
            noteName: this.getNoteName(data1),
            velocity: data2 ?? 0,
            summary: `Note Off: ${this.getNoteName(data1)} (${data1}) · Rel ${data2 ?? 0}`,
          });
        }
        i += data2 !== undefined ? 2 : 1;
      }
      // Control Change: 0xB0 (CC#, value)
      else if (cmd === 0xb0) {
        if (data1 !== undefined && data2 !== undefined) {
          this.onActivityCallback?.();
          // Sustain Pedal (supports continuous 0-127 half-pedaling and standard on/off)
          if (data1 === this.settings.sustainCC) {
            let pedalVal = data2;
            if (this.settings.sustainPolarity === 'inverted') {
              pedalVal = 127 - pedalVal;
            }
            if (this.settings.sustainPolarity !== 'disabled') {
              engine.setSustain(pedalVal);
              this.onSustainCallback?.(pedalVal >= 28);
            }
            this.addLogEntry({
              type: 'sustain',
              device: deviceName,
              channel,
              cc: data1,
              value: data2,
              summary: `Sustain CC ${data1}: val=${data2}${this.settings.sustainPolarity === 'inverted' ? ` (inverted -> ${pedalVal})` : ''} · ${pedalVal >= 28 ? 'ENGAGED' : 'RELEASED'}`,
            });
          }
          // Master Volume CC
          else if (data1 === this.settings.volumeCC) {
            engine.setMasterVolume(data2);
            this.onVolumeCallback?.(data2);
            this.addLogEntry({
              type: 'cc',
              device: deviceName,
              channel,
              cc: data1,
              value: data2,
              summary: `Master Volume CC ${data1}: ${data2}`,
            });
          }
          // Reverb Send / Mix CC
          else if (data1 === this.settings.reverbCC) {
            this.onReverbCallback?.(data2);
            this.addLogEntry({
              type: 'cc',
              device: deviceName,
              channel,
              cc: data1,
              value: data2,
              summary: `Reverb Mix CC ${data1}: ${data2}`,
            });
          }
          // Modulation Wheel CC
          else if (data1 === this.settings.modCC) {
            engine.setModulation(data2 / 127);
            engine.setReverbMix(data2 / 127);
            this.onReverbCallback?.(data2);
            this.addLogEntry({
              type: 'cc',
              device: deviceName,
              channel,
              cc: data1,
              value: data2,
              summary: `Mod Wheel CC ${data1}: ${data2}`,
            });
          }
          // All Notes Off / Panic CC
          else if (data1 === 120 || data1 === 123) {
            this.panic();
          } else {
            this.addLogEntry({
              type: 'cc',
              device: deviceName,
              channel,
              cc: data1,
              value: data2,
              summary: `CC ${data1}: ${data2}`,
            });
          }
        }
        i += 2;
      }
      // Pitch Bend: 0xE0 (14-bit: data1 = LSB, data2 = MSB)
      else if (cmd === 0xe0) {
        if (data1 !== undefined && data2 !== undefined) {
          this.onActivityCallback?.();
          const bend = ((data2 << 7) | data1); // 0 to 16383, 8192 is center detent
          const normalized = (bend - 8192) / 8192; // -1.0 to 1.0
          engine.setPitchBend(normalized);
          this.addLogEntry({
            type: 'pitchbend',
            device: deviceName,
            channel,
            value: bend,
            summary: `Pitch Bend: ${bend} (${(normalized * 100).toFixed(0)}%)`,
          });
        }
        i += 2;
      }
      // Program Change: 0xC0 (1 data byte)
      else if (cmd === 0xc0) {
        i += 1;
      }
      // Channel Pressure / Aftertouch: 0xD0 (1 data byte)
      else if (cmd === 0xd0) {
        i += 1;
      }
      // Polyphonic Aftertouch: 0xA0 (2 data bytes)
      else if (cmd === 0xa0) {
        i += 2;
      } else {
        // Unknown, advance by 1
        i++;
      }
    }
  }

  panic() {
    this.runningStatusMap.clear();
    engine.setSustain(false);
    this.onSustainCallback?.(false);
    for (let note = 0; note <= 127; note++) {
      engine.noteOff(note);
    }
    engine.panic();
    this.addLogEntry({
      type: 'other',
      device: 'System',
      channel: 1,
      summary: 'PANIC: All notes killed & sustain released',
    });
  }
}

export const midiManager = new MidiManager();
