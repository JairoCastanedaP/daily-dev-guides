/** Messages exchanged between SpeechEngineService and speech.worker.ts. */

export const SPEECH_MODEL = 'onnx-community/whisper-base.en';

export type WorkerRequest =
  | { type: 'load' }
  | { type: 'transcribe'; id: number; audio: Float32Array };

export type WorkerResponse =
  | { type: 'progress'; progress: number; loaded: number; total: number }
  | { type: 'ready' }
  | { type: 'result'; id: number; text: string }
  | { type: 'error'; id?: number; message: string };
