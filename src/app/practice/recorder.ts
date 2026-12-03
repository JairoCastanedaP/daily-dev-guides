/**
 * Records the microphone with MediaRecorder and returns:
 *  - a playable URL (for the "listen to yourself" / shadowing feature)
 *  - the audio as 16 kHz mono samples (the format Whisper expects)
 * It also exposes a live volume level for a simple visual meter.
 */

export interface Recording {
  url: string;
  samples: Float32Array;
  seconds: number;
}

export type RecorderError = 'permission' | 'no-microphone' | 'unsupported' | 'unknown';

export class AudioRecorder {
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private meterContext: AudioContext | null = null;
  private meterFrame = 0;

  /** Called ~60 times per second while recording with a level between 0 and 1. */
  onLevel: (level: number) => void = () => undefined;

  static isSupported(): boolean {
    return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';
  }

  async start(): Promise<void> {
    if (!AudioRecorder.isSupported()) throw this.error('unsupported');
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
    } catch (e) {
      const name = (e as DOMException)?.name;
      throw this.error(name === 'NotAllowedError' ? 'permission' : name === 'NotFoundError' ? 'no-microphone' : 'unknown');
    }
    this.chunks = [];
    this.recorder = new MediaRecorder(this.stream);
    this.recorder.ondataavailable = (event) => event.data.size && this.chunks.push(event.data);
    this.recorder.start();
    this.startMeter(this.stream);
  }

  /** Stops recording and decodes the audio. */
  stop(): Promise<Recording> {
    const recorder = this.recorder;
    if (!recorder) return Promise.reject(this.error('unknown'));
    return new Promise((resolve, reject) => {
      recorder.onstop = async () => {
        this.release();
        try {
          const blob = new Blob(this.chunks, { type: recorder.mimeType || 'audio/webm' });
          const samples = await decodeTo16kMono(blob);
          resolve({ url: URL.createObjectURL(blob), samples, seconds: samples.length / 16000 });
        } catch {
          reject(this.error('unknown'));
        }
      };
      recorder.stop();
    });
  }

  /** Stops everything without producing a recording. */
  cancel(): void {
    if (this.recorder && this.recorder.state !== 'inactive') {
      this.recorder.onstop = null;
      this.recorder.stop();
    }
    this.release();
  }

  private startMeter(stream: MediaStream): void {
    this.meterContext = new AudioContext();
    const analyser = this.meterContext.createAnalyser();
    analyser.fftSize = 512;
    this.meterContext.createMediaStreamSource(stream).connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    const tick = () => {
      analyser.getByteTimeDomainData(data);
      let peak = 0;
      for (const value of data) peak = Math.max(peak, Math.abs(value - 128));
      this.onLevel(Math.min(1, peak / 64));
      this.meterFrame = requestAnimationFrame(tick);
    };
    tick();
  }

  private release(): void {
    cancelAnimationFrame(this.meterFrame);
    this.meterContext?.close();
    this.meterContext = null;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    this.recorder = null;
    this.onLevel(0);
  }

  private error(kind: RecorderError): Error {
    return Object.assign(new Error(kind), { kind });
  }
}

/** Decodes any browser audio (webm/ogg/mp3…) to 16 kHz mono Float32 samples. */
export async function decodeTo16kMono(source: Blob | ArrayBuffer): Promise<Float32Array> {
  const buffer = source instanceof Blob ? await source.arrayBuffer() : source;
  const context = new AudioContext({ sampleRate: 16000 });
  try {
    const audio = await context.decodeAudioData(buffer);
    if (audio.numberOfChannels === 1) return audio.getChannelData(0).slice();
    const mono = new Float32Array(audio.length);
    for (let c = 0; c < audio.numberOfChannels; c++) {
      const channel = audio.getChannelData(c);
      for (let i = 0; i < channel.length; i++) mono[i] += channel[i] / audio.numberOfChannels;
    }
    return mono;
  } finally {
    await context.close();
  }
}
