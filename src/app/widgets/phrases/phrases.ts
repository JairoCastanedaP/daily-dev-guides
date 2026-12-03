import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, map, of, switchMap, tap } from 'rxjs';
import { ContentService } from '../../core/content.service';
import { LanguageService } from '../../core/language.service';
import { PhraseBook } from '../../core/models';

const RATES = { normal: 0.95, slow: 0.7 } as const;
type Speed = keyof typeof RATES;

/**
 * Useful English phrases grouped by situation. Each phrase can be listened to
 * with the browser's speech synthesis (no network needed) and its meaning revealed.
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

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      if (this.canSpeak) speechSynthesis.cancel();
    });
  }

  protected key(group: number, phrase: number): string {
    return `${group}-${phrase}`;
  }

  protected speak(text: string, key: string): void {
    if (!this.canSpeak) return;
    speechSynthesis.cancel();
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
