# SMOTIF XS1 — Multi-Timbral Stage Workstation

> **Live Web Application**: [https://smotif.web.app](https://smotif.web.app)

A high-performance, browser-based **Multi-Timbral Stage Synthesizer & Workstation** inspired by classic stage keyboards (Yamaha MOTIF XS, Arturia KeyLab) and modern worship keys setups.

---

## Key Features

- **4-Layer Multi-Timbral Engine**: Blend up to 4 high-resolution sampled instruments simultaneously with independent volume faders, stereo pan, octave shifting, and Dattorro algorithmic plate reverb send.
- **30+ Production-Ready Presets**: Spanning Acoustic Grands, Vintage Electric Pianos (Roland MKS-20, RD-1000, Casio CZ-101 Phase Distortion, Celviano, Rhodes 73, Wurlitzer 200A, DX7 FM), Orchestral Strings, Mellotrons, Synth Brass, Drawbar Organs, and Lush Worship Pads.
- **Ambient Drone Pad Matrix**: 12-key continuous 5th ambient pad generator with 8 textural sound types (*Worship Lush, Celestial Shimmer, Warm Analog, Deep Atmosphere, etc.*) for seamless live transitions.
- **Zero-Latency Wireless Remote Surface**: Connect an iPad, tablet, or phone via MQTT pub-sub (EMQX/HiveMQ). Use your tablet on a music stand to switch patches, adjust faders, and trigger drones while your laptop handles 100% of the audio DSP.
- **Web MIDI API Integration**: Plug-and-play USB/Bluetooth MIDI keyboard support with dynamic velocity curves (*Linear, Soft, Hard, Fixed*), CC learn/mapping, and panic all-notes-off.
- **Dynamic Voice Decay & Sustain**: True staccato-to-ambient bloom release control linked to damper pedal and decay parameter.
- **Progressive Web App (PWA)**: 100% offline standalone capability with IndexedDB soundbank caching.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite
- **Audio DSP**: Web Audio API, `smplr` sample engine, Dattorro Plate Reverb topology
- **Wireless Remote Link**: MQTT pub-sub via EMQX/HiveMQ public brokers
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

---

## License & Credits

- Inspired by Arturia KeyLab, Yamaha MOTIF XS, ThatWorshipSound, and Sunday Keys.
- Soundfonts powered by Benjamin Gleitzman (`soundfonts.gleitz.man`).
- 100% Client-Side Private — No audio telemetry or tracking collected.
