/// <reference lib="webworker" />

/**
 * Speech recognition worker.
 * Runs OpenAI Whisper (ONNX, quantized) with transformers.js inside the browser,
 * so the user's voice never leaves the device. The model is downloaded once from
 * Hugging Face and then cached by the browser.
 */
import { pipeline, type ProgressInfo } from '@huggingface/transformers';
import { SPEECH_MODEL, type WorkerRequest, type WorkerResponse } from './speech.types';

type Transcriber = (
  audio: Float32Array,
  options?: object,
) => Promise<{ text: string } | { text: string }[]>;

let transcriber: Promise<Transcriber> | null = null;

function send(message: WorkerResponse): void {
  postMessage(message);
}

function load(): Promise<Transcriber> {
  transcriber ??= pipeline('automatic-speech-recognition', SPEECH_MODEL, {
    dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' },
    device: 'wasm',
    progress_callback: (info: ProgressInfo) => {
      if (info.status === 'progress_total') {
        send({ type: 'progress', progress: info.progress, loaded: info.loaded, total: info.total });
      }
    },
  }) as unknown as Promise<Transcriber>;
  return transcriber;
}

addEventListener('message', async ({ data }: MessageEvent<WorkerRequest>) => {
  try {
    if (data.type === 'load') {
      await load();
      send({ type: 'ready' });
      return;
    }
    const asr = await load();
    const output = await asr(data.audio, { chunk_length_s: 30 });
    const text = Array.isArray(output) ? output.map((o) => o.text).join(' ') : output.text;
    send({ type: 'result', id: data.id, text: text.trim() });
  } catch (error) {
    if (data.type === 'load') transcriber = null; // allow retrying the download
    send({
      type: 'error',
      id: data.type === 'transcribe' ? data.id : undefined,
      message: error instanceof Error ? error.message : String(error),
    });
  }
});
