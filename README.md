# SMOTIF XS1 — Multi-Timbral Stage Workstation

> **Live Web Application**: [https://smotif.web.app](https://smotif.web.app)

A high-performance, browser-based **Multi-Timbral Stage Synthesizer & Workstation** inspired by classic stage keyboards (Yamaha MOTIF XS, Arturia KeyLab) and modern worship keys setups.

---

## Key Features

- **Multi-Timbral Layer Engine**: Blend several high-resolution sampled instruments (factory patches use up to 4; add more in Customize) with independent volume faders, stereo pan, octave shifting, and Dattorro algorithmic plate reverb send.
- **58 Factory Multi-Patches over 37 Instruments**: Spanning Acoustic Grands, Vintage Electric Pianos (Roland MKS-20, RD-1000, Casio CZ-101 Phase Distortion, Celviano, Rhodes 73, Wurlitzer 200A, DX7 FM), Orchestral Strings, Mellotrons, Synth Brass, Drawbar Organs, Lush Worship Pads, Korg M1/Triton/Wavestation and Nexus-style sounds, and Reggaeton/Urbano. Save your own patches and favorites.
- **Ambient Drone Pad Matrix**: 12-key continuous 5th ambient pad generator with 8 textural sound types (*Worship Lush, Celestial Shimmer, Warm Analog, Deep Atmosphere, etc.*) for seamless live transitions.
- **Wireless Remote Surface**: Connect an iPad, tablet, or phone via MQTT pub-sub (EMQX/HiveMQ), paired with an 8-character session code or QR. Traffic is end-to-end encrypted (AES-GCM, key derived from the code), so the public broker never sees the code or the commands. Use your tablet on a music stand to switch patches, adjust faders, and trigger drones while your laptop handles 100% of the audio DSP.
- **Web MIDI API Integration**: Plug-and-play USB/Bluetooth MIDI keyboard support with dynamic velocity curves (*Linear, Soft, Hard, Fixed*), CC learn/mapping, and panic all-notes-off.
- **Dynamic Voice Decay & Sustain**: True staccato-to-ambient bloom release control linked to damper pedal and decay parameter.
- **Drum Machine, Arpeggiator & Recorder**: Synthesized drum patterns, BPM-synced arpeggiator with latch, and MP3 recording of your performance.
- **Windows Desktop App**: Electron build with low-latency audio settings (WASAPI exclusive mode, 256-sample buffer).
- **Progressive Web App (PWA)**: 100% offline standalone capability with IndexedDB soundbank caching.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite
- **Audio DSP**: Web Audio API, `smplr` sample engine, Dattorro Plate Reverb topology
- **Wireless Remote Link**: MQTT pub-sub via EMQX/HiveMQ public brokers, Web Crypto (PBKDF2 + AES-GCM)
- **Desktop**: Electron + electron-builder (NSIS installer and portable `.exe`)
- **Hosting & Infrastructure**: Firebase Hosting (Spark Tier)

---

## Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Start Local Development Server
```bash
npm run dev
```
Open `http://localhost:5173` in your browser.

### 3. Production Build
```bash
npm run build
```

### 4. Deploy to Firebase Hosting
```bash
npx -y firebase-tools@latest deploy --only hosting
```

### 5. Desktop App (Windows)
Build locally with `npm run build:win` (output in `release/`), or let GitHub Actions do it:
```bash
# 1. Bump "version" in package.json (e.g. 1.1.0) and commit
# 2. Tag with the same version and push
git tag v1.1.0 && git push --tags
```
The workflow type-checks, builds the installer and portable `.exe`, and publishes a GitHub Release. It fails if the tag doesn't match `package.json`.

---

## Project Layout

| Path | Contents |
|---|---|
| `src/audio/engine.ts` | Audio engine: layers, voices, sustain, effects |
| `src/audio/patches.ts` | Instrument catalog and factory multi-patches (pure data) |
| `src/audio/` | Drone pads, worship pad synth, drum engine, arpeggiator, MIDI, recorder |
| `src/hooks/usePatchLibrary.ts` | User patches and favorites (localStorage) |
| `src/services/remote.ts`, `remoteCrypto.ts` | Encrypted MQTT remote link |
| `electron/` | Desktop app main process and preload |

---

## License & Credits

- Inspired by Arturia KeyLab, Yamaha MOTIF XS, ThatWorshipSound, and Sunday Keys.
- Soundfonts powered by Benjamin Gleitzman (`soundfonts.gleitz.man`).
- 100% Client-Side Private — No audio telemetry or tracking collected.
