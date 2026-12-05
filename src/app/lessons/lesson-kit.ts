import { Component, DestroyRef, Injectable, computed, inject, input, signal } from '@angular/core';
import { LanguageService } from '../core/language.service';
import { AudioPlayer, pauseAllPlayers } from '../practice/audio/audio-player';
import { AudioRecorder } from '../practice/recorder';
import { SpeakingResult, padWithSilence, scoreSpeaking } from '../practice/scoring';
import { SPEECH_MODEL_SIZE_MB, SpeechEngineService } from '../practice/speech-engine.service';
import { Line, SlideScore } from './lesson.models';

const MAX_RECORD_SECONDS = 45;

/** UI texts of the lesson player (the lesson content itself is in English with a Spanish translation). */
export const LESSON_TEXTS = {
  en: {
    lessons: 'English Lessons',
    lessonsIntro:
      'Short classes on the topics you study: warm up, vocabulary, grammar, reading, listening and speaking. One slide at a time, with audio and your microphone.',
    slides: 'slides',
    minutes: 'min',
    soon: 'Coming soon',
    start: 'Start lesson',
    resume: 'Continue',
    best: 'Best',
    back: 'Back',
    next: 'Next',
    finish: 'Finish',
    allLessons: 'All lessons',
    translation: 'Translation',
    slide: 'Slide',
    of: 'of',
    keys: 'Tip: use the ← → keys',
    listen: 'Listen',
    check: 'Check',
    reset: 'Try again',
    showAnswer: 'Show the answer',
    hint: 'Hint',
    correct: 'Correct!',
    notQuite: 'Not quite. Try again.',
    yourAnswer: 'Your answer',
    typeHere: 'Type here…',
    chooseFrame: 'Choose a sentence and complete it:',
    sayIt: 'Say it',
    stop: 'Stop',
    recording: 'Recording… speak now',
    processing: 'Listening to you…',
    youSaid: 'You said:',
    words: 'words',
    micError: 'The microphone is not available. Check the browser permission.',
    modelNote: `The first time, the speech model (~${SPEECH_MODEL_SIZE_MB} MB) is downloaded and stays in your browser.`,
    yourVoice: 'Your voice',
    pronunciation: 'Pronunciation',
    matchHint: 'Click a word, then click its definition.',
    fillHint: 'Click a word in the box, then click a blank (or click a blank first).',
    trueLabel: 'True',
    falseLabel: 'False',
    glossary: 'Key words',
    discuss: 'Discuss',
    readListen: 'Read & listen',
    comprehension: 'Check your understanding',
    transcript: 'Transcript',
    showTranscript: 'Show the transcript',
    hideTranscript: 'Hide the transcript',
    usefulPhrases: 'Useful phrases',
    yourMessage: 'Your message',
    modelAnswer: 'Model answer',
    showModel: 'Show a model answer',
    hideModel: 'Hide the model answer',
    minWords: 'minimum',
    canDo: 'I can do this',
    summary: 'Your results',
    activities: 'activities',
    noScore: 'Complete the activities to see your score.',
    again: 'Repeat the lesson',
    meaning: 'What does it mean?',
    example: 'Example',
    yourTurn: 'Your turn',
    objectives: 'Objectives',
    loading: 'Loading lesson…',
    notFound: 'This lesson is not available yet.',
  },
  es: {
    lessons: 'Clases de inglés',
    lessonsIntro:
      'Clases cortas sobre los temas que estudias: calentamiento, vocabulario, gramática, lectura, escucha y conversación. Una diapositiva a la vez, con audio y tu micrófono.',
    slides: 'diapositivas',
    minutes: 'min',
    soon: 'Próximamente',
    start: 'Empezar la clase',
    resume: 'Continuar',
    best: 'Mejor',
    back: 'Atrás',
    next: 'Siguiente',
    finish: 'Terminar',
    allLessons: 'Todas las clases',
    translation: 'Traducción',
    slide: 'Diapositiva',
    of: 'de',
    keys: 'Tip: usa las teclas ← →',
    listen: 'Escuchar',
    check: 'Comprobar',
    reset: 'Intentar de nuevo',
    showAnswer: 'Ver la respuesta',
    hint: 'Pista',
    correct: '¡Correcto!',
    notQuite: 'Casi. Inténtalo de nuevo.',
    yourAnswer: 'Tu respuesta',
    typeHere: 'Escribe aquí…',
    chooseFrame: 'Elige una frase y complétala:',
    sayIt: 'Dilo',
    stop: 'Parar',
    recording: 'Grabando… habla ahora',
    processing: 'Escuchándote…',
    youSaid: 'Dijiste:',
    words: 'palabras',
    micError: 'El micrófono no está disponible. Revisa el permiso del navegador.',
    modelNote: `La primera vez se descarga el modelo de voz (~${SPEECH_MODEL_SIZE_MB} MB) y queda guardado en tu navegador.`,
    yourVoice: 'Tu voz',
    pronunciation: 'Pronunciación',
    matchHint: 'Haz clic en una palabra y luego en su definición.',
    fillHint: 'Haz clic en una palabra del recuadro y luego en un espacio (o primero en el espacio).',
    trueLabel: 'Verdadero',
    falseLabel: 'Falso',
    glossary: 'Palabras clave',
    discuss: 'Conversa',
    readListen: 'Lee y escucha',
    comprehension: 'Comprueba lo que entendiste',
    transcript: 'Transcripción',
    showTranscript: 'Ver la transcripción',
    hideTranscript: 'Ocultar la transcripción',
    usefulPhrases: 'Frases útiles',
    yourMessage: 'Tu mensaje',
    modelAnswer: 'Respuesta modelo',
    showModel: 'Ver una respuesta modelo',
    hideModel: 'Ocultar la respuesta modelo',
    minWords: 'mínimo',
    canDo: 'Ya puedo hacerlo',
    summary: 'Tus resultados',
    activities: 'actividades',
    noScore: 'Completa las actividades para ver tu puntuación.',
    again: 'Repetir la clase',
    meaning: '¿Qué significa?',
    example: 'Ejemplo',
    yourTurn: 'Tu turno',
    objectives: 'Objetivos',
    loading: 'Cargando la clase…',
    notFound: 'Esta clase aún no está disponible.',
  },
};

export type LessonTexts = (typeof LESSON_TEXTS)['en'];

/** Shared state of the lesson being played: translation toggle, short audio clips and scores. */
@Injectable()
export class LessonContext {
  private readonly i18n = inject(LanguageService);
  readonly t = computed<LessonTexts>(() => LESSON_TEXTS[this.i18n.lang()]);
  /** Show the Spanish translation under the English texts. */
  readonly tr = signal(this.i18n.lang() === 'es');
  /** Audio path that is playing now. */
  readonly playing = signal<string | null>(null);
  /** Score of each interactive slide, by slide index. */
  readonly scores = signal<Record<number, SlideScore>>({});

  private audio: HTMLAudioElement | null = null;

  url(path: string): string {
    return `content/${path}`;
  }

  play(line: Line): void {
    const path = line.audio;
    if (this.playing() === (path ?? line.en)) {
      this.stop();
      return;
    }
    this.stop();
    pauseAllPlayers();
    const key = path ?? line.en;
    this.playing.set(key);
    if (path) {
      const audio = new Audio(this.url(path));
      this.audio = audio;
      audio.onended = () => this.playing.set(null);
      audio.onerror = () => this.speak(line.en);
      audio.play().catch(() => this.speak(line.en));
    } else {
      this.speak(line.en);
    }
  }

  stop(): void {
    if (this.audio) {
      this.audio.onended = null;
      this.audio.onerror = null;
      this.audio.pause();
      this.audio = null;
    }
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    this.playing.set(null);
  }

  isPlaying(line: Line): boolean {
    return this.playing() === (line.audio ?? line.en);
  }

  score(index: number, got: number, total: number): void {
    this.scores.update((s) => ({ ...s, [index]: { got, total } }));
  }

  resetScores(): void {
    this.scores.set({});
  }

  private speak(text: string): void {
    if (typeof speechSynthesis === 'undefined') {
      this.playing.set(null);
      return;
    }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.onend = () => this.playing.set(null);
    speechSynthesis.speak(u);
  }
}

/** 🔊 button that plays one line. */
@Component({
  selector: 'app-say',
  template: `
    <button
      type="button"
      class="ls-say"
      [class.on]="ctx.isPlaying(line())"
      [attr.aria-label]="ctx.t().listen + ': ' + line().en"
      [title]="ctx.t().listen"
      (click)="$event.stopPropagation(); ctx.play(line())"
    >
      @if (ctx.isPlaying(line())) {
        <span class="ls-wave" aria-hidden="true"><i></i><i></i><i></i></span>
      } @else {
        🔊
      }
    </button>
  `,
})
export class SayButton {
  readonly line = input.required<Line>();
  protected readonly ctx = inject(LessonContext);
}

/** English text with its optional translation below. */
@Component({
  selector: 'app-line',
  template: `
    <span lang="en">{{ line().en }}</span>
    @if (ctx.tr() && line().es) {
      <span class="ls-tr">{{ line().es }}</span>
    }
  `,
  host: { class: 'ls-line' },
})
export class LineText {
  readonly line = input.required<Line>();
  protected readonly ctx = inject(LessonContext);
}

type MicState = 'idle' | 'recording' | 'processing' | 'result' | 'error';

/**
 * Microphone box. With a `target` it scores the pronunciation of that sentence;
 * without it ("free" speaking) it shows what you said, so you can check yourself.
 */
@Component({
  selector: 'app-speak',
  imports: [AudioPlayer],
  template: `
    @let t = ctx.t();
    <div class="ls-speak" [class.recording]="state() === 'recording'">
      @switch (state()) {
        @case ('recording') {
          <button type="button" class="ls-mic on" (click)="stopRec()">⏹ {{ t.stop }}</button>
          <span class="ls-meter" aria-hidden="true"><span [style.width.%]="level() * 100"></span></span>
          <span class="ls-speak-msg">{{ t.recording }}</span>
        }
        @case ('processing') {
          <span class="ls-spinner" aria-hidden="true"></span>
          <span class="ls-speak-msg">{{ t.processing }} {{ engine.status() === 'loading' ? engine.progress() + '%' : '' }}</span>
        }
        @default {
          <button type="button" class="ls-mic" (click)="record()">🎤 {{ label() || t.sayIt }}</button>
          @if (state() === 'idle' && engine.status() !== 'ready') {
            <span class="ls-speak-note" tabindex="0" [title]="t.modelNote" [attr.aria-label]="t.modelNote">ⓘ</span>
          }
          @if (state() === 'error') {
            <span class="ls-speak-msg bad">{{ t.micError }}</span>
          }
        }
      }
    </div>
    @if (state() === 'result') {
      <div class="ls-speak-result">
        @if (result(); as r) {
          <div class="ls-score" [class.good]="r.score >= 80" [class.mid]="r.score >= 50 && r.score < 80">
            {{ t.pronunciation }}: <strong>{{ r.score }}</strong>/100
          </div>
          <p class="ls-words" lang="en">
            @for (w of r.words; track $index) {
              <span [class]="'w-' + w.status">{{ w.text }} </span>
            }
          </p>
        } @else {
          <p class="ls-said"><strong>{{ t.youSaid }}</strong> <span lang="en">“{{ transcript() }}”</span>
            <small>({{ wordCount() }} {{ t.words }})</small></p>
        }
        @if (myUrl()) {
          <app-audio-player [src]="myUrl()!" [highlight]="false" [label]="t.yourVoice" />
        }
      </div>
    }
  `,
})
export class SpeakBox {
  /** Sentence to imitate. Without it, free speaking. */
  readonly target = input<string>();
  readonly label = input<string>();

  protected readonly ctx = inject(LessonContext);
  protected readonly engine = inject(SpeechEngineService);
  protected readonly state = signal<MicState>('idle');
  protected readonly level = signal(0);
  protected readonly transcript = signal('');
  protected readonly result = signal<SpeakingResult | null>(null);
  protected readonly myUrl = signal<string | null>(null);
  protected readonly wordCount = computed(() => this.transcript().split(/\s+/).filter(Boolean).length);

  private readonly recorder = new AudioRecorder();
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.recorder.onLevel = (l) => this.level.set(l);
    inject(DestroyRef).onDestroy(() => {
      this.clearTimer();
      if (this.state() === 'recording') this.recorder.cancel();
      this.revoke();
    });
  }

  protected async record(): Promise<void> {
    this.ctx.stop();
    pauseAllPlayers();
    this.result.set(null);
    this.revoke();
    try {
      void this.engine.load().catch(() => undefined);
      await this.recorder.start();
      this.state.set('recording');
      this.timer = setTimeout(() => void this.stopRec(), MAX_RECORD_SECONDS * 1000);
    } catch {
      this.state.set('error');
    }
  }

  protected async stopRec(): Promise<void> {
    this.clearTimer();
    if (this.state() !== 'recording') return;
    this.state.set('processing');
    try {
      const recording = await this.recorder.stop();
      this.myUrl.set(recording.url);
      const text = (await this.engine.transcribe(padWithSilence(recording.samples))).trim();
      this.transcript.set(text);
      const target = this.target();
      this.result.set(target ? scoreSpeaking(target, text) : null);
      this.state.set('result');
    } catch {
      this.state.set('error');
    }
  }

  private clearTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private revoke(): void {
    const url = this.myUrl();
    if (url) URL.revokeObjectURL(url);
    this.myUrl.set(null);
  }
}
