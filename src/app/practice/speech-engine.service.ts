import { Injectable, isDevMode, signal } from '@angular/core';
import type { WorkerRequest, WorkerResponse } from './speech.types';

export type EngineStatus = 'idle' | 'loading' | 'ready' | 'error';

/** Approximate download size of the speech model, shown to the user before loading it. */
export const SPEECH_MODEL_SIZE_MB = 73;

/**
 * Wraps the Whisper web worker: loads the model on demand, reports download
 * progress and transcribes 16 kHz mono audio.
 */
@Injectable({ providedIn: 'root' })
export class SpeechEngineService {
  readonly status = signal<EngineStatus>('idle');
  /** Download progress of the model, 0–100. */
  readonly progress = signal(0);
  readonly error = signal<string | null>(null);

  private worker: Worker | null = null;
  private nextId = 1;
  private readonly pending = new Map<number, { resolve: (t: string) => void; reject: (e: Error) => void }>();
  private readyWaiters: { resolve: () => void; reject: (e: Error) => void }[] = [];

  constructor() {
    if (isDevMode()) {
      // Handy for manual testing from the browser console (development builds only)
      (globalThis as Record<string, unknown>)['ddgSpeech'] = this;
    }
  }

  /** Starts downloading/initializing the model. Resolves when it is ready. */
  load(): Promise<void> {
    if (this.status() === 'ready') return Promise.resolve();
    const waiting = new Promise<void>((resolve, reject) => this.readyWaiters.push({ resolve, reject }));
    if (this.status() !== 'loading') {
      this.status.set('loading');
      this.error.set(null);
      this.post({ type: 'load' });
    }
    return waiting;
  }

  /** Transcribes mono audio sampled at 16 kHz. */
  async transcribe(audio: Float32Array): Promise<string> {
    await this.load();
    const id = this.nextId++;
    return new Promise<string>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.post({ type: 'transcribe', id, audio });
    });
  }

  private post(message: WorkerRequest): void {
    this.ensureWorker().postMessage(message);
  }

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;
    this.worker = new Worker(new URL('./speech.worker', import.meta.url), { type: 'module' });
    this.worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => this.handle(data);
    this.worker.onerror = (event) => this.fail(event.message || 'Speech engine crashed');
    return this.worker;
  }

  private handle(message: WorkerResponse): void {
    switch (message.type) {
      case 'progress':
        this.progress.set(Math.round(message.progress));
        break;
      case 'ready':
        this.status.set('ready');
        this.progress.set(100);
        this.readyWaiters.splice(0).forEach((w) => w.resolve());
        break;
      case 'result':
        this.pending.get(message.id)?.resolve(message.text);
        this.pending.delete(message.id);
        break;
      case 'error':
        if (message.id !== undefined) {
          this.pending.get(message.id)?.reject(new Error(message.message));
          this.pending.delete(message.id);
        } else {
          this.fail(message.message);
        }
        break;
    }
  }

  private fail(message: string): void {
    this.status.set('error');
    this.error.set(message);
    const error = new Error(message);
    this.readyWaiters.splice(0).forEach((w) => w.reject(error));
    this.pending.forEach((p) => p.reject(error));
    this.pending.clear();
  }
}
