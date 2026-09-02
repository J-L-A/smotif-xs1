import { engine } from './engine';
import { arpeggiator } from './arpeggiator';

export type VelocityCurve = 'linear' | 'soft' | 'hard' | 'fixed';

export interface MidiSettings {
  selectedDeviceId: string; // 'all' or specific device id
  velocityCurve: VelocityCurve;
  fixedVelocity: number;
  sustainCC: number;
  modCC: number;
  volumeCC: number;
  reverbCC: number;
  tuningFreq: number; // 440 or 432
}

const DEFAULT_SETTINGS: MidiSettings = {
  selectedDeviceId: 'all',
  velocityCurve: 'linear',
  fixedVelocity: 120,
  sustainCC: 64,
  modCC: 1,
  volumeCC: 7,
  reverbCC: 91,
  tuningFreq: 440,
};

export class MidiManager {
  private midiAccess: WebMidi.MIDIAccess | null = null;
  private onStateChangeCallback: ((connected: boolean, deviceName: string, devices: { id: string; name: string }[]) => void) | null = null;
  private onActivityCallback: (() => void) | null = null;
  private onSustainCallback: ((on: boolean) => void) | null = null;
  private onVolumeCallback: ((val: number) => void) | null = null;
  private onReverbCallback: ((val: number) => void) | null = null;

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
  }

  getSettings(): MidiSettings {
    return { ...this.settings };
  }

  updateSettings(newSettings: Partial<MidiSettings>) {
    this.settings = { ...this.settings, ...newSettings };
    localStorage.setItem('smotif-midi-settings', JSON.stringify(this.settings));
    this.updateInputs();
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
    let hasInput = devices.length > 0;
    let deviceName = '';

    for (const input of this.midiAccess.inputs.values()) {
      if (this.settings.selectedDeviceId === 'all' || this.settings.selectedDeviceId === input.id) {
        input.onmidimessage = this.handleMidiMessage.bind(this);
        if (!deviceName) deviceName = input.name || 'MIDI Device';
      } else {
        input.onmidimessage = null;
      }
    }

    if (this.settings.selectedDeviceId !== 'all') {
      const selected = devices.find((d) => d.id === this.settings.selectedDeviceId);
      if (selected) deviceName = selected.name;
    } else if (devices.length > 1) {
      deviceName = `All Inputs (${devices.length})`;
    }

    this.onStateChangeCallback?.(hasInput, deviceName || 'MIDI Device', devices);
  }

  private transformVelocity(rawVel: number): number {
    if (rawVel <= 0) return 0;
    const v = rawVel / 127; // 0 to 1

    switch (this.settings.velocityCurve) {
      case 'soft':
        // Soft curve: easier to reach louder velocities
        return Math.round(Math.min(127, Math.pow(v, 0.6) * 127));
      case 'hard':
        // Hard curve: requires firmer touch to reach loud velocities
        return Math.round(Math.min(127, Math.pow(v, 1.6) * 127));
      case 'fixed':
        return this.settings.fixedVelocity;
      case 'linear':
      default:
        return rawVel;
    }
  }

  private handleMidiMessage(event: WebMidi.MIDIMessageEvent) {
    const [command, data1, data2] = event.data;
    const cmd = command & 0xf0;

    this.onActivityCallback?.();

    // Note On
    if (cmd === 0x90 && data2 > 0) {
      const vel = this.transformVelocity(data2);
      const consumed = arpeggiator.handleNoteOn(data1, vel);
      if (!consumed) {
        engine.noteOn(data1, vel);
      }
    }
    // Note Off
    else if (cmd === 0x80 || (cmd === 0x90 && data2 === 0)) {
      const consumed = arpeggiator.handleNoteOff(data1);
      if (!consumed) {
        engine.noteOff(data1);
      }
    }
    // Control Change
    else if (cmd === 0xb0) {
      // Sustain Pedal
      if (data1 === this.settings.sustainCC) {
        const on = data2 >= 64;
        engine.setSustain(on);
        this.onSustainCallback?.(on);
      }
      // Master Volume CC
      else if (data1 === this.settings.volumeCC) {
        engine.setMasterVolume(data2);
        this.onVolumeCallback?.(data2);
      }
      // Reverb Send / Mix CC
      else if (data1 === this.settings.reverbCC) {
        this.onReverbCallback?.(data2);
      }
      // Modulation Wheel CC
      else if (data1 === this.settings.modCC) {
        // Apply mod wheel to reverb/filter bloom
        engine.setReverbMix(data2 / 127);
        this.onReverbCallback?.(data2);
      }
      // All Notes Off / Panic CC
      else if (data1 === 120 || data1 === 123) {
        this.panic();
      }
    }
  }

  panic() {
    engine.setSustain(false);
    for (let note = 0; note <= 127; note++) {
      engine.noteOff(note);
    }
  }
}

export const midiManager = new MidiManager();
