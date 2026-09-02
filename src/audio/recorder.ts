export class AudioRecorder {
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  private onStateChange: ((isRecording: boolean) => void) | null = null;
  private timerInterval: ReturnType<typeof setInterval> | null = null;
  private onTimeUpdate: ((seconds: number) => void) | null = null;
  private startTime = 0;

  private isRecording = false;

  init(ctx: AudioContext, masterNode: AudioNode) {
    if (!ctx) return;
    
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

      this.mediaRecorder.onstop = () => {
        const audioBlob = new Blob(this.audioChunks, { type: mimeType || 'audio/webm' });
        this.audioChunks = [];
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

  private downloadBlob(blob: Blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    document.body.appendChild(a);
    a.style.display = 'none';
    a.href = url;
    
    // Generate filename like "MOTIF_XS8_Recording_2023-10-27_14-30-00.webm"
    const now = new Date();
    const dateStr = now.toISOString().split('T')[0];
    const timeStr = now.toTimeString().split(' ')[0].replace(/:/g, '-');
    const ext = blob.type.split('/')[1]?.split(';')[0] || 'webm';
    a.download = `SMOTIF_XS1_Recording_${dateStr}_${timeStr}.${ext}`;
    
    a.click();
    
    setTimeout(() => {
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    }, 100);
  }
}

export const recorder = new AudioRecorder();
