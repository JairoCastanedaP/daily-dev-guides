import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, switchMap, tap } from 'rxjs';
import { ContentService } from '../../core/content.service';
import { LanguageService } from '../../core/language.service';
import { AudioRecorder } from '../../practice/recorder';
import { SpeakingResult, padWithSilence, scoreSpeaking } from '../../practice/scoring';
import { SPEECH_MODEL_SIZE_MB, SpeechEngineService } from '../../practice/speech-engine.service';

export type Speaker = 'interviewer' | 'candidate';
export type Rating = 'best' | 'ok' | 'bad';
type Mode = 'watch' | 'play';
type MicState = 'idle' | 'recording' | 'processing' | 'result' | 'error';

export interface InterviewOption {
  en: string;
  es: string;
  rating: Rating;
  why: string;
  whyEs: string;
}

export interface InterviewStep {
  who: Speaker;
  /** Index into `stages`. */
  stage: number;
  en: string;
  es: string;
  audio?: string;
  /** Coach note shown under the bubble. */
  tip?: string;
  tipEs?: string;
  /** Answer options (candidate steps only): one of them is `en`, rated "best". */
  options?: InterviewOption[];
}

export interface InterviewScript {
  title: string;
  titleEs: string;
  intro: string;
  introEs: string;
  interviewer: { name: string; role: string; roleEs: string; look: 'a' | 'b' | 'c' };
  candidate: { name: string; role: string; roleEs: string };
  stages: { en: string; es: string }[];
  steps: InterviewStep[];
}

const TEXTS = {
  en: {
    tag: 'Interview simulator',
    watch: '👀 Watch',
    play: '🎯 Your turn',
    watchHint: 'Watch and listen to the whole interview. Pause at any time.',
    playHint: 'When it is your turn, choose the best answer. Then say it out loud!',
    start: '▶ Start the interview',
    pause: '⏸ Pause',
    resume: '▶ Play',
    prev: 'Previous line',
    next: 'Next line',
    replay: 'Repeat this line',
    slow: '🐢 Slow',
    translation: 'ES translation',
    yourTurn: 'Your turn! What would you answer?',
    hearBest: '🔊 Hear the best answer',
    continue: 'Continue ▶',
    sayIt: '🎤 Say it yourself',
    stopRec: '⏹ Stop',
    recording: 'Recording… say the answer out loud',
    processing: 'Listening to your answer…',
    modelNote: `The first time, a ${SPEECH_MODEL_SIZE_MB} MB speech model is downloaded and kept in your browser.`,
    micError: 'Could not use the microphone. Check the browser permission.',
    yourScore: 'Pronunciation score',
    tryAgain: 'Try again',
    transcript: 'Transcript',
    showTranscript: 'Show the full transcript',
    hideTranscript: 'Hide the transcript',
    finished: 'Interview finished! 🎉',
    summary: 'Your answers',
    best: 'best answers',
    review: 'Review these moments:',
    perfect: 'Perfect! You chose the best answer every time.',
    restart: '↺ Try again',
    rewatch: '👀 Watch the model interview',
    ratings: { best: '✅ Great answer', ok: '🟡 Not bad, but…', bad: '❌ Avoid this' },
    tip: 'Coach',
    you: 'You',
  },
  es: {
    tag: 'Simulador de entrevista',
    watch: '👀 Ver',
    play: '🎯 Tu turno',
    watchHint: 'Mira y escucha la entrevista completa. Pausa cuando quieras.',
    playHint: 'Cuando sea tu turno, elige la mejor respuesta. ¡Luego dila en voz alta!',
    start: '▶ Empezar la entrevista',
    pause: '⏸ Pausa',
    resume: '▶ Reproducir',
    prev: 'Línea anterior',
    next: 'Línea siguiente',
    replay: 'Repetir esta línea',
    slow: '🐢 Lento',
    translation: 'Traducción ES',
    yourTurn: '¡Tu turno! ¿Qué responderías?',
    hearBest: '🔊 Escuchar la mejor respuesta',
    continue: 'Continuar ▶',
    sayIt: '🎤 Dilo tú',
    stopRec: '⏹ Parar',
    recording: 'Grabando… di la respuesta en voz alta',
    processing: 'Escuchando tu respuesta…',
    modelNote: `La primera vez se descarga un modelo de voz de ${SPEECH_MODEL_SIZE_MB} MB que queda guardado en tu navegador.`,
    micError: 'No se pudo usar el micrófono. Revisa el permiso del navegador.',
    yourScore: 'Puntuación de pronunciación',
    tryAgain: 'Intentar otra vez',
    transcript: 'Transcripción',
    showTranscript: 'Ver la transcripción completa',
    hideTranscript: 'Ocultar la transcripción',
    finished: '¡Entrevista terminada! 🎉',
    summary: 'Tus respuestas',
    best: 'mejores respuestas',
    review: 'Repasa estos momentos:',
    perfect: '¡Perfecto! Elegiste la mejor respuesta todas las veces.',
    restart: '↺ Intentar otra vez',
    rewatch: '👀 Ver la entrevista modelo',
    ratings: { best: '✅ Gran respuesta', ok: '🟡 No está mal, pero…', bad: '❌ Evita esto' },
    tip: 'Coach',
    you: 'Tú',
  },
};

/** Words revealed per second when there is no audio duration to sync with. */
const WORDS_PER_SECOND = 2.6;
const MAX_RECORD_SECONDS = 40;

/**
 * Animated mock interview: two cartoon characters talk in a small office scene,
 * with comic speech bubbles that follow the pre-generated audio word by word.
 * "Watch" plays the whole conversation; "Your turn" stops at the candidate's
 * answers so the learner can choose the best one and say it out loud.
 */
@Component({
  selector: 'app-interview',
  templateUrl: './interview.html',
})
export class InterviewWidget {
  readonly src = input.required<string>();

  private readonly content = inject(ContentService);
  protected readonly i18n = inject(LanguageService);
  protected readonly engine = inject(SpeechEngineService);

  protected readonly t = computed(() => TEXTS[this.i18n.lang()]);
  protected readonly es = computed(() => this.i18n.lang() === 'es');

  protected readonly script = toSignal(
    toObservable(this.src).pipe(
      // One bilingual file: always load the English path (no .es twin needed)
      switchMap((src) =>
        this.content.getJson<InterviewScript>(src, 'en').pipe(
          map((r) => r.data),
          tap(() => this.reset()),
          catchError(() => of(null)),
        ),
      ),
    ),
    { initialValue: undefined },
  );

  protected readonly mode = signal<Mode>('watch');
  /** Current step; -1 = cover screen, steps.length = finished. */
  protected readonly index = signal(-1);
  /** Autoplay: go to the next line when the current one ends. */
  protected readonly playing = signal(false);
  protected readonly speaker = signal<Speaker | null>(null);
  protected readonly words = signal(0);
  protected readonly slow = signal(false);
  protected readonly showEs = signal(false);
  protected readonly showLog = signal(false);
  /** Chosen option per step index ("Your turn" mode). */
  protected readonly answers = signal<Record<number, number>>({});

  protected readonly mic = signal<MicState>('idle');
  protected readonly micLevel = signal(0);
  protected readonly micResult = signal<SpeakingResult | null>(null);

  protected readonly steps = computed(() => this.script()?.steps ?? []);
  protected readonly step = computed(() => this.steps()[this.index()] ?? null);
  protected readonly finished = computed(() => this.steps().length > 0 && this.index() >= this.steps().length);
  protected readonly stageIndex = computed(() => this.step()?.stage ?? (this.finished() ? 99 : -1));

  /** In "Your turn" mode, candidate steps with options wait for a choice before speaking. */
  protected readonly awaitingChoice = computed(() => {
    const step = this.step();
    return this.mode() === 'play' && !!step?.options?.length && this.answers()[this.index()] === undefined;
  });

  protected readonly chosen = computed<InterviewOption | null>(() => {
    const step = this.step();
    const choice = this.answers()[this.index()];
    return step?.options && choice !== undefined ? step.options[choice] : null;
  });

  /** Words of the current line, for the typewriter effect. */
  protected readonly lineWords = computed(() => (this.step()?.en ?? '').split(/\s+/).filter(Boolean));
  protected readonly visibleText = computed(() => this.lineWords().slice(0, this.words()).join(' '));

  /** Lines already said (for the transcript). */
  protected readonly history = computed(() =>
    this.steps()
      .map((s, i) => ({ ...s, i }))
      .filter((s) => s.i < this.index() || (s.i === this.index() && !this.awaitingChoice())),
  );

  protected readonly results = computed(() => {
    const steps = this.steps();
    const answers = this.answers();
    const asked = steps.map((s, i) => ({ s, i })).filter(({ s }) => s.options?.length);
    const items = asked.map(({ s, i }) => ({ step: s, option: answers[i] !== undefined ? s.options![answers[i]] : null }));
    return {
      total: asked.length,
      best: items.filter((x) => x.option?.rating === 'best').length,
      toReview: items.filter((x) => x.option && x.option.rating !== 'best'),
    };
  });

  private readonly baseUrl = computed(() => this.src().slice(0, this.src().lastIndexOf('/') + 1));
  private audio: HTMLAudioElement | null = null;
  private ticker: ReturnType<typeof setInterval> | null = null;
  private nextTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly recorder = new AudioRecorder();
  private recordTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.recorder.onLevel = (level) => this.micLevel.set(level);
    inject(DestroyRef).onDestroy(() => {
      this.stopSound();
      this.recorder.cancel();
      this.clearRecordTimer();
    });
  }

  // ---------- Controls ----------

  protected setMode(mode: Mode): void {
    if (this.mode() === mode) return;
    this.mode.set(mode);
    this.reset();
  }

  protected start(): void {
    this.answers.set({});
    this.playing.set(true);
    this.goTo(0);
  }

  protected togglePlay(): void {
    if (this.playing()) {
      this.playing.set(false);
      this.stopSound();
      this.words.set(this.lineWords().length);
    } else {
      this.playing.set(true);
      this.playCurrent();
    }
  }

  protected prev(): void {
    this.playing.set(false);
    this.goTo(Math.max(0, this.index() - 1));
  }

  protected next(): void {
    this.playing.set(false);
    this.goTo(this.index() + 1);
  }

  protected replay(): void {
    this.playCurrent();
  }

  protected jumpToStage(stage: number): void {
    const first = this.steps().findIndex((s) => s.stage === stage);
    if (first >= 0) {
      this.playing.set(false);
      this.goTo(first);
    }
  }

  protected toggleSlow(): void {
    this.slow.update((v) => !v);
    if (this.audio) this.audio.playbackRate = this.slow() ? 0.8 : 1;
  }

  protected choose(option: number): void {
    if (!this.awaitingChoice()) return;
    this.playing.set(false);
    this.answers.update((a) => ({ ...a, [this.index()]: option }));
  }

  /** After choosing: the candidate says the best answer (and waits). */
  protected hearBest(): void {
    this.playing.set(false);
    this.playCurrent();
  }

  /** After choosing: say the best answer (if not heard yet) and keep the interview going. */
  protected continueAfterChoice(): void {
    this.playing.set(true);
    if (this.words() >= this.lineWords().length) {
      this.goTo(this.index() + 1);
    } else {
      this.playCurrent();
    }
  }

  protected restart(): void {
    this.reset();
    this.start();
  }

  protected watchModel(): void {
    this.mode.set('watch');
    this.reset();
    this.start();
  }

  // ---------- Playback ----------

  private reset(): void {
    this.stopSound();
    this.playing.set(false);
    this.index.set(-1);
    this.answers.set({});
    this.speaker.set(null);
    this.words.set(0);
    this.resetMic();
  }

  private goTo(i: number): void {
    this.stopSound();
    this.resetMic();
    this.index.set(Math.min(i, this.steps().length));
    if (this.finished()) {
      this.playing.set(false);
      return;
    }
    this.playCurrent();
  }

  private playCurrent(): void {
    this.stopSound();
    const step = this.step();
    if (!step) return;
    if (this.awaitingChoice()) {
      // The candidate "thinks" while the learner chooses
      this.words.set(0);
      return;
    }
    this.speaker.set(step.who);
    this.words.set(0);
    if (step.audio) {
      this.playFile(step);
    } else {
      this.speakWithBrowser(step);
    }
  }

  private playFile(step: InterviewStep): void {
    const audio = new Audio(this.baseUrl() + step.audio);
    audio.playbackRate = this.slow() ? 0.8 : 1;
    audio.preservesPitch = true;
    audio.onended = () => this.lineEnded();
    audio.onerror = () => {
      this.audio = null;
      this.speakWithBrowser(step);
    };
    this.audio = audio;
    const total = this.lineWords().length;
    this.ticker = setInterval(() => {
      if (!audio.duration || !isFinite(audio.duration)) return;
      // Reveal a little ahead of the voice so the text never lags behind
      const ratio = Math.min(1, audio.currentTime / audio.duration + 0.06);
      this.words.set(Math.ceil(total * ratio));
    }, 60);
    audio.play().catch(() => audio.onerror?.(new Event('error')));
  }

  private speakWithBrowser(step: InterviewStep): void {
    const total = this.lineWords().length;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.words.set(total);
      this.speaker.set(null);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(step.en);
    utterance.lang = 'en-US';
    utterance.rate = this.slow() ? 0.75 : 0.95;
    utterance.pitch = step.who === 'candidate' ? 0.8 : 1.1;
    const started = Date.now();
    this.ticker = setInterval(() => {
      const seconds = (Date.now() - started) / 1000;
      this.words.set(Math.min(total, Math.ceil(seconds * WORDS_PER_SECOND * utterance.rate)));
    }, 80);
    utterance.onend = () => this.lineEnded();
    utterance.onerror = () => this.lineEnded();
    speechSynthesis.speak(utterance);
  }

  private lineEnded(): void {
    this.clearTicker();
    this.audio = null;
    this.words.set(this.lineWords().length);
    this.speaker.set(null);
    if (this.playing()) {
      this.nextTimer = setTimeout(() => this.goTo(this.index() + 1), 750);
    }
  }

  private stopSound(): void {
    this.clearTicker();
    if (this.nextTimer) clearTimeout(this.nextTimer);
    this.nextTimer = null;
    if (this.audio) {
      this.audio.onended = null;
      this.audio.onerror = null;
      this.audio.pause();
      this.audio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) speechSynthesis.cancel();
    this.speaker.set(null);
  }

  private clearTicker(): void {
    if (this.ticker) clearInterval(this.ticker);
    this.ticker = null;
  }

  // ---------- Say it yourself ----------

  protected async record(): Promise<void> {
    this.stopSound();
    this.playing.set(false);
    this.micResult.set(null);
    try {
      void this.engine.load().catch(() => undefined); // start downloading the model in parallel
      await this.recorder.start();
      this.mic.set('recording');
      this.recordTimer = setTimeout(() => void this.stopRecording(), MAX_RECORD_SECONDS * 1000);
    } catch {
      this.mic.set('error');
    }
  }

  protected async stopRecording(): Promise<void> {
    this.clearRecordTimer();
    if (this.mic() !== 'recording') return;
    this.mic.set('processing');
    try {
      const recording = await this.recorder.stop();
      URL.revokeObjectURL(recording.url);
      const transcript = await this.engine.transcribe(padWithSilence(recording.samples));
      this.micResult.set(scoreSpeaking(this.step()?.en ?? '', transcript));
      this.mic.set('result');
    } catch {
      this.mic.set('error');
    }
  }

  private resetMic(): void {
    this.clearRecordTimer();
    if (this.mic() === 'recording') this.recorder.cancel();
    this.mic.set('idle');
    this.micResult.set(null);
  }

  private clearRecordTimer(): void {
    if (this.recordTimer) clearTimeout(this.recordTimer);
    this.recordTimer = null;
  }

  // ---------- Template helpers ----------

  protected text(en: string, es: string | undefined): string {
    return this.es() && es ? es : en;
  }

  protected stageLabel(i: number): string {
    const s = this.script()?.stages[i];
    return s ? this.text(s.en, s.es) : '';
  }

  protected nameOf(who: Speaker): string {
    const s = this.script();
    if (!s) return '';
    return who === 'interviewer' ? s.interviewer.name : s.candidate.name;
  }
}
