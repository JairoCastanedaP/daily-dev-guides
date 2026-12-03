import { Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { LanguageService, TextKey } from '../../core/language.service';
import { PracticeProgressService } from '../practice-progress.service';
import { PracticePhrase, SpeakingLevel } from '../practice.models';
import { AudioRecorder, Recording } from '../recorder';
import { SpeakingResult, padWithSilence, scoreSpeaking } from '../scoring';
import { SPEECH_MODEL_SIZE_MB, SpeechEngineService } from '../speech-engine.service';

type Mode = 'idle' | 'recording' | 'processing' | 'result';

const STORAGE_KEY = 'ddg.speaking.v1';
const LEVEL_KEY = 'ddg.speaking.level';

/** Recording limit per difficulty (seconds). */
const MAX_SECONDS: Record<SpeakingLevel, number> = { easy: 15, medium: 45, hard: 150 };

/**
 * Speaking trainer: listen to the model, record yourself, get a score per word,
 * and compare your recording with the model (shadowing).
 */
@Component({
  selector: 'app-speaking',
  templateUrl: './speaking.html',
})
export class SpeakingTrainer {
  /** Easy level: short phrases. */
  readonly phrases = input.required<PracticePhrase[]>();
  /** Medium level: a short paragraph (one complete idea). */
  readonly mediumTexts = input<PracticePhrase[]>([]);
  /** Hard level: a text with several paragraphs. */
  readonly hardTexts = input<PracticePhrase[]>([]);

  protected readonly i18n = inject(LanguageService);
  protected readonly engine = inject(SpeechEngineService);
  private readonly progress = inject(PracticeProgressService);
  protected readonly modelSize = SPEECH_MODEL_SIZE_MB;

  protected readonly order = signal<number[]>([]);
  protected readonly index = signal(0);
  protected readonly mode = signal<Mode>('idle');
  protected readonly level = signal(0);
  protected readonly elapsed = signal(0);
  protected readonly result = signal<SpeakingResult | null>(null);
  protected readonly transcript = signal('');
  protected readonly myRecording = signal<Recording | null>(null);
  protected readonly micError = signal<TextKey | null>(null);
  protected readonly showMeaning = signal(false);
  protected readonly difficulty = signal<SpeakingLevel>(this.loadLevel());
  protected readonly levels: SpeakingLevel[] = ['easy', 'medium', 'hard'];
  /** Best score per phrase (keyed by the English text), saved in the browser. */
  protected readonly best = signal<Record<string, number>>(this.loadBest());

  /** The list for the selected difficulty. */
  protected readonly items = computed(() => {
    switch (this.difficulty()) {
      case 'medium':
        return this.mediumTexts();
      case 'hard':
        return this.hardTexts();
      default:
        return this.phrases();
    }
  });

  protected readonly maxSeconds = computed(() => MAX_SECONDS[this.difficulty()]);

  protected readonly current = computed(() => {
    const list = this.items();
    const order = this.order();
    return list.length ? list[order[this.index()] ?? 0] : null;
  });

  protected readonly stats = computed(() => {
    const keys = new Set(this.items().map((p) => p.en));
    const scores = Object.entries(this.best())
      .filter(([k]) => keys.has(k))
      .map(([, v]) => v);
    const average = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
    return { practiced: scores.length, total: keys.size, average };
  });

  protected readonly feedback = computed<TextKey>(() => {
    const score = this.result()?.score ?? 0;
    if (score >= 90) return 'scoreExcellent';
    if (score >= 75) return 'scoreGood';
    if (score >= 50) return 'scoreFair';
    return 'scoreLow';
  });

  private readonly recorder = new AudioRecorder();
  private player: HTMLAudioElement | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.recorder.onLevel = (level) => this.level.set(level);

    // New list (difficulty, topic filter or language change) → restart in order
    effect(() => {
      const count = this.items().length;
      // untracked: this effect must depend ONLY on the phrase list. resetAttempt() reads
      // myRecording(); tracking it would wipe every new recording right after it is saved.
      untracked(() => {
        this.order.set(Array.from({ length: count }, (_, i) => i));
        this.index.set(0);
        this.resetAttempt();
      });
    });

    inject(DestroyRef).onDestroy(() => {
      this.recorder.cancel();
      this.stopPlayback();
      this.clearTimer();
      this.revokeRecording();
    });
  }

  /** Paragraphs of the current text (with word results after an attempt). */
  protected readonly paragraphs = computed(() => {
    const result = this.result();
    if (result) {
      const paras: { text: string; status: string }[][] = [];
      for (const w of result.words) (paras[w.para] ??= []).push(w);
      return paras;
    }
    return (this.current()?.en ?? '').split(/\n\s*\n/).map((p) => [{ text: p, status: '' }]);
  });

  /** Spanish meaning split into paragraphs (long texts). */
  protected readonly meaningParagraphs = computed(() =>
    (this.current()?.es ?? '').split(/\n\s*\n/).filter(Boolean),
  );

  protected setDifficulty(level: SpeakingLevel): void {
    if (this.mode() === 'recording') this.recorder.cancel();
    this.clearTimer();
    this.stopPlayback();
    this.difficulty.set(level);
    try {
      localStorage.setItem(LEVEL_KEY, level);
    } catch {
      // ignore
    }
  }

  protected loadEngine(): void {
    this.engine.load().catch(() => undefined);
  }

  protected async toggleRecording(): Promise<void> {
    if (this.mode() === 'recording') {
      await this.finishRecording();
      return;
    }
    this.stopPlayback();
    this.resetAttempt();
    try {
      await this.recorder.start();
    } catch (e) {
      this.micError.set(this.errorKey((e as { kind?: string }).kind));
      return;
    }
    this.mode.set('recording');
    this.elapsed.set(0);
    this.timer = setInterval(() => {
      this.elapsed.update((s) => s + 1);
      if (this.elapsed() >= this.maxSeconds()) this.finishRecording();
    }, 1000);
  }

  private async finishRecording(): Promise<void> {
    if (this.mode() !== 'recording') return;
    this.clearTimer();
    this.mode.set('processing');
    try {
      const recording = await this.recorder.stop();
      this.myRecording.set(recording);
      const text = await this.engine.transcribe(padWithSilence(recording.samples));
      const phrase = this.current();
      if (!phrase) return;
      const result = scoreSpeaking(phrase.en, text);
      this.transcript.set(text);
      this.result.set(result);
      this.saveBest(phrase.en, result.score);
      this.progress.addXp(Math.round(result.score / 10));
      this.mode.set('result');
    } catch {
      this.micError.set('micUnknown');
      this.mode.set('idle');
    }
  }

  protected playModel(): void {
    const phrase = this.current();
    if (!phrase) return;
    this.stopPlayback();
    if (phrase.audioUrl) {
      this.player = new Audio(phrase.audioUrl);
      this.player.play().catch(() => this.speakFallback(phrase.en));
    } else {
      this.speakFallback(phrase.en);
    }
  }

  protected playMine(): void {
    const recording = this.myRecording();
    if (!recording) return;
    this.stopPlayback();
    this.player = new Audio(recording.url);
    this.player.play().catch(() => undefined);
  }

  protected next(): void {
    this.go(this.index() + 1);
  }

  protected previous(): void {
    this.go(this.index() - 1);
  }

  protected shuffle(): void {
    const order = [...this.order()];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    this.order.set(order);
    this.go(0);
  }

  protected retry(): void {
    this.resetAttempt();
  }

  /** Stroke dash for the score ring (circumference of r=34). */
  protected ringDash(score: number): string {
    const length = 2 * Math.PI * 34;
    return `${(score / 100) * length} ${length}`;
  }

  private go(index: number): void {
    const count = this.order().length;
    if (!count) return;
    this.recorder.cancel();
    this.clearTimer();
    this.stopPlayback();
    this.index.set((index + count) % count);
    this.resetAttempt();
  }

  private resetAttempt(): void {
    this.mode.set('idle');
    this.result.set(null);
    this.transcript.set('');
    this.micError.set(null);
    this.showMeaning.set(false);
    this.revokeRecording();
  }

  private revokeRecording(): void {
    const recording = this.myRecording();
    if (recording) URL.revokeObjectURL(recording.url);
    this.myRecording.set(null);
  }

  private speakFallback(text: string): void {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    speechSynthesis.speak(utterance);
  }

  private stopPlayback(): void {
    this.player?.pause();
    this.player = null;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  }

  private clearTimer(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private errorKey(kind?: string): TextKey {
    switch (kind) {
      case 'permission':
        return 'micPermission';
      case 'no-microphone':
        return 'micMissing';
      case 'unsupported':
        return 'micUnsupported';
      default:
        return 'micUnknown';
    }
  }

  private loadLevel(): SpeakingLevel {
    try {
      const saved = localStorage.getItem(LEVEL_KEY);
      return saved === 'medium' || saved === 'hard' ? saved : 'easy';
    } catch {
      return 'easy';
    }
  }

  private loadBest(): Record<string, number> {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    } catch {
      return {};
    }
  }

  private saveBest(phrase: string, score: number): void {
    if ((this.best()[phrase] ?? -1) >= score) return;
    this.best.update((b) => ({ ...b, [phrase]: score }));
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.best()));
    } catch {
      // storage unavailable: keep it in memory only
    }
  }
}
