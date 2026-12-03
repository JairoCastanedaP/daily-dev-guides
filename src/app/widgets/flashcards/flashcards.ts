import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, map, of, switchMap, tap } from 'rxjs';
import { ContentService } from '../../core/content.service';
import { LanguageService } from '../../core/language.service';
import { Flashcard, FlashcardDeck } from '../../core/models';

/** Flip cards to practice vocabulary: word on the front, meaning on the back. */
@Component({
  selector: 'app-flashcards',
  templateUrl: './flashcards.html',
})
export class FlashcardsWidget {
  readonly src = input.required<string>();

  private readonly content = inject(ContentService);
  protected readonly i18n = inject(LanguageService);

  protected readonly deck = toSignal(
    combineLatest([toObservable(this.src), toObservable(this.i18n.lang)]).pipe(
      switchMap(([src, lang]) =>
        this.content.getJson<FlashcardDeck>(src, lang).pipe(
          map((r) => r.data),
          tap((d) => {
            this.cards.set(d.cards);
            this.flipped.set(new Set());
          }),
          catchError(() => of(null)),
        ),
      ),
    ),
    { initialValue: undefined },
  );

  protected readonly cards = signal<Flashcard[]>([]);
  protected readonly flipped = signal<Set<number>>(new Set());
  protected readonly flippedCount = computed(() => this.flipped().size);

  protected toggle(index: number): void {
    this.flipped.update((set) => {
      const next = new Set(set);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  protected shuffle(): void {
    const shuffled = [...this.cards()];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    this.cards.set(shuffled);
    this.flipped.set(new Set());
  }

  protected flipAll(): void {
    const all = this.flippedCount() === this.cards().length;
    this.flipped.set(all ? new Set() : new Set(this.cards().map((_, i) => i)));
  }
}
