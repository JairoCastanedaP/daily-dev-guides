import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, map, of, switchMap, tap } from 'rxjs';
import { ContentService } from '../../core/content.service';
import { LanguageService } from '../../core/language.service';
import { Phrase, PhraseBook } from '../../core/models';

/** Speech synthesis rates (fallback voice). */
const RATES = { normal: 0.95, slow: 0.7 } as const;
/** Playback rates for the pre-generated MP3 files. */
const AUDIO_RATES = { normal: 1, slow: 0.75 } as const;
type Speed = keyof typeof RATES;

/**
 * Useful English phrases grouped by situation. Each phrase can be listened to and
 * its meaning revealed. Phrases with a pre-generated MP3 (natural neural voice,
 * see scripts/generate_audio.py) play that file; otherwise the browser's speech
 * synthesis is used as a fallback.
 */
@Component({
  selector: 'app-phrases',
  templateUrl: './phrases.html',
})
export class PhrasesWidget {
  readonly src = input.required<string>();

  private readonly content = inject(ContentService);
  protected readonly i18n = inject(LanguageService);

  protected readonly canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
  protected readonly speed = signal<Speed>('normal');
  /** Key ("group-phrase") of the phrase being spoken. */
  protected readonly speaking = signal<string | null>(null);
  protected readonly revealed = signal<Set<string>>(new Set());
  /** True when the browser has speech synthesis but no usable voice (e.g. some embedded browsers). */
  protected readonly audioFailed = signal(false);

  protected readonly book = toSignal(
    combineLatest([toObservable(this.src), toObservable(this.i18n.lang)]).pipe(
      switchMap(([src, lang]) =>
        this.content.getJson<PhraseBook>(src, lang).pipe(
          map((r) => r.data),
          tap(() => this.revealed.set(new Set())),
          catchError(() => of(null)),
        ),
      ),
    ),
    { initialValue: undefined },
  );

  protected readonly total = computed(
    () => this.book()?.groups.reduce((n, g) => n + g.phrases.length, 0) ?? 0,
  );

  /** True when at least one phrase has a pre-generated audio file. */
  protected readonly hasRecordings = computed(
    () => !!this.book()?.groups.some((g) => g.phrases.some((p) => p.audio)),
  );

  /** Folder of the JSON file: audio paths are relative to it. */
  private readonly baseUrl = computed(() => this.src().slice(0, this.src().lastIndexOf('/') + 1));

  private player: HTMLAudioElement | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stopAll());
  }

  protected key(group: number, phrase: number): string {
    return `${group}-${phrase}`;
  }

  /** Plays the phrase: its MP3 when available, the browser voice otherwise. */
  protected play(phrase: Phrase, key: string): void {
    this.stopAll();
    if (phrase.audio) {
      this.playRecording(phrase, key);
    } else {
      this.speak(phrase.en, key);
    }
  }

  private playRecording(phrase: Phrase, key: string): void {
    const audio = new Audio(this.baseUrl() + phrase.audio);
    audio.playbackRate = AUDIO_RATES[this.speed()];
    audio.preservesPitch = true;
    audio.onended = () => this.speaking.set(null);
    audio.onerror = () => {
      // The file is missing or can't be played: fall back to speech synthesis
      this.player = null;
      this.speak(phrase.en, key);
    };
    this.player = audio;
    this.speaking.set(key);
    this.audioFailed.set(false);
    audio.play().catch(() => audio.onerror?.(new Event('error')));
  }

  private stopAll(): void {
    if (this.player) {
      this.player.onended = null;
      this.player.onerror = null;
      this.player.pause();
      this.player = null;
    }
    if (this.canSpeak) speechSynthesis.cancel();
    this.speaking.set(null);
  }

  private speak(text: string, key: string): void {
    if (!this.canSpeak) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = RATES[this.speed()];
    const voice = speechSynthesis
      .getVoices()
      .find((v) => v.lang === 'en-US') ?? speechSynthesis.getVoices().find((v) => v.lang.startsWith('en'));
    if (voice) utterance.voice = voice;
    utterance.onstart = () => this.audioFailed.set(false);
    utterance.onend = () => this.speaking.set(null);
    utterance.onerror = (e) => {
      this.speaking.set(null);
      // 'interrupted' / 'canceled' happen when the user clicks another phrase: not a real failure
      if (e.error !== 'interrupted' && e.error !== 'canceled') this.audioFailed.set(true);
    };
    this.speaking.set(key);
    speechSynthesis.speak(utterance);
  }

  protected toggle(key: string): void {
    this.revealed.update((set) => {
      const next = new Set(set);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  protected toggleAll(): void {
    const book = this.book();
    if (!book) return;
    if (this.revealed().size === this.total()) {
      this.revealed.set(new Set());
      return;
    }
    const all = new Set<string>();
    book.groups.forEach((g, gi) => g.phrases.forEach((_, pi) => all.add(this.key(gi, pi))));
    this.revealed.set(all);
  }
}
