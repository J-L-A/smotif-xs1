
function floatTo16BitPCM(floatSamples: Float32Array): Int16Array {
  const output = new Int16Array(floatSamples.length);
  for (let i = 0; i < floatSamples.length; i++) {
    const s = Math.max(-1, Math.min(1, floatSamples[i]));
    output[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return output;
}

export async function audioBufferToMp3Blob(audioBuffer: AudioBuffer, kbps = 192): Promise<Blob> {
  // The encoder is only needed when exporting, so it loads on demand.
  const { Mp3Encoder } = await import('@breezystack/lamejs');
  const channels = audioBuffer.numberOfChannels;
  const sampleRate = audioBuffer.sampleRate;
  const mp3encoder = new Mp3Encoder(channels, sampleRate, kbps);
  const mp3Data: Uint8Array[] = [];

  const sampleBlockSize = 1152;
  const left = floatTo16BitPCM(audioBuffer.getChannelData(0));
  const right = channels > 1 ? floatTo16BitPCM(audioBuffer.getChannelData(1)) : undefined;

  // ~6s of audio per slice, then yield so MIDI, the UI and audio scheduling keep
  // running while a long recording encodes.
  const blocksPerSlice = 256;
  for (let i = 0, block = 0; i < left.length; i += sampleBlockSize, block++) {
    if (block > 0 && block % blocksPerSlice === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }
    const leftChunk = left.subarray(i, i + sampleBlockSize);
    const rightChunk = right ? right.subarray(i, i + sampleBlockSize) : undefined;
    const mp3buf = mp3encoder.encodeBuffer(leftChunk, rightChunk);
    if (mp3buf.length > 0) {
      mp3Data.push(mp3buf);
    }
  }

  const end = mp3encoder.flush();
  if (end.length > 0) {
    mp3Data.push(end);
  }

  return new Blob(mp3Data as BlobPart[], { type: 'audio/mp3' });
}

export class AudioRecorder {
  private ctx: AudioContext | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  private onStateChange: ((isRecording: boolean) => void) | null = null;
  private timerInterval: ReturnType<typeof setInterval> | null = null;
  private onTimeUpdate: ((seconds: number) => void) | null = null;
  private startTime = 0;

  private isRecording = false;

  init(ctx: AudioContext, masterNode: AudioNode) {
    if (!ctx) return;
    this.ctx = ctx;
    
    // Create a media stream destination node
    const dest = ctx.createMediaStreamDestination();
    
    // Connect the master node to the destination
    masterNode.connect(dest);

    // Safari requires specific mime types, but let's try webm first
    let mimeType = 'audio/webm';
    if (!MediaRecorder.isTypeSupported(mimeType)) {
      if (MediaRecorder.isTypeSupported('audio/mp4')) {
        mimeType = 'audio/mp4';
      } else if (MediaRecorder.isTypeSupported('audio/ogg')) {
        mimeType = 'audio/ogg';
      } else {
        mimeType = ''; // Let browser choose default
      }
    }

    try {
      this.mediaRecorder = new MediaRecorder(dest.stream, mimeType ? { mimeType } : undefined);
      
      this.mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          this.audioChunks.push(e.data);
        }
      };

      this.mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(this.audioChunks, { type: mimeType || 'audio/webm' });
        this.audioChunks = [];

        try {
          if (this.ctx) {
            const arrayBuffer = await audioBlob.arrayBuffer();
            const audioBuffer = await this.ctx.decodeAudioData(arrayBuffer);
            const mp3Blob = await audioBufferToMp3Blob(audioBuffer, 192);
            this.downloadBlob(mp3Blob, 'mp3');
            return;
          }
        } catch (err) {
          console.warn('MP3 conversion fallback to default format:', err);
        }

        this.downloadBlob(audioBlob);
      };
    } catch (e) {
      console.error('Failed to initialize MediaRecorder:', e);
    }
  }

  setCallbacks(
    onStateChange: (isRecording: boolean) => void,
    onTimeUpdate: (seconds: number) => void
  ) {
    this.onStateChange = onStateChange;
    this.onTimeUpdate = onTimeUpdate;
  }

  start() {
    if (!this.mediaRecorder || this.isRecording) return;
    
    this.audioChunks = [];
    this.mediaRecorder.start(100); // collect 100ms chunks
    this.isRecording = true;
    this.startTime = Date.now();
    
    if (this.onStateChange) this.onStateChange(true);
    if (this.onTimeUpdate) this.onTimeUpdate(0);

    this.timerInterval = setInterval(() => {
      if (this.onTimeUpdate) {
        this.onTimeUpdate(Math.floor((Date.now() - this.startTime) / 1000));
      }
    }, 1000);
  }

  stop() {
    if (!this.mediaRecorder || !this.isRecording) return;
    
    this.mediaRecorder.stop();
    this.isRecording = false;
    
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
    
    if (this.onStateChange) this.onStateChange(false);
  }

  toggle() {
    if (this.isRecording) {
      this.stop();
    } else {
      this.start();
    }
  }

  private downloadBlob(blob: Blob, forceExt?: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    document.body.appendChild(a);
    a.style.display = 'none';
    a.href = url;
    
    // Generate filename like "SMOTIF_XS1_Recording_2023-10-27_14-30-00.mp3"
    const now = new Date();
    const dateStr = now.toISOString().split('T')[0];
    const timeStr = now.toTimeString().split(' ')[0].replace(/:/g, '-');
    const ext = forceExt || (blob.type.includes('mp3') ? 'mp3' : blob.type.split('/')[1]?.split(';')[0] || 'mp3');
    a.download = `SMOTIF_XS1_Recording_${dateStr}_${timeStr}.${ext}`;
    
    a.click();
    
    setTimeout(() => {
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    }, 100);
  }
}

export const recorder = new AudioRecorder();
