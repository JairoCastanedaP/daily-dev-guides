import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { LanguageService } from '../../core/language.service';
import { PracticeProgressService } from '../practice-progress.service';
import { PracticeCard } from '../practice.models';
import { shuffle } from './game-utils';

/** New (never reviewed) cards introduced per day. */
export const NEW_PER_DAY = 10;

/** Cards to review today: everything due + new ones, up to NEW_PER_DAY new cards a day. */
export function reviewQueue(cards: PracticeCard[], progress: PracticeProgressService): PracticeCard[] {
  const keys = cards.map((c) => c.key);
  const due = new Set(progress.dueKeys(keys));
  const old = cards.filter((c) => due.has(c.key) && progress.srs(c.key));
  const allowed = Math.max(0, NEW_PER_DAY - progress.newToday(keys));
  const fresh = cards.filter((c) => !progress.srs(c.key)).slice(0, allowed);
  return [...shuffle(old), ...fresh];
}

/**
 * Daily Review (spaced repetition, Leitner system): see the word, try to remember
 * the meaning, reveal it and say if you knew it. Known cards come back later and
 * later; forgotten cards come back tomorrow (and once more in this session).
 */
@Component({
  selector: 'app-review-game',
  template: `
    @let t = i18n.t();
    @if (card(); as c) {
      <div class="game-head">
        <span>{{ done() }}/{{ total() }}</span>
        <span>⭐ +{{ xp() }} XP</span>
        @if (progress.srs(c.key); as s) {
          <span>📦 {{ s.box }}/6</span>
        }
      </div>
      <div class="review-card">
        <p class="game-word" lang="en">{{ c.front }}</p>
        @if (revealed()) {
          <p class="review-back">{{ c.back }}</p>
          @if (c.example) {
            <p class="muted" lang="en">“{{ c.example }}”</p>
          }
        }
      </div>
      <div class="actions">
        @if (revealed()) {
          <button class="btn" type="button" (click)="answer(false)">{{ t.forgot }}</button>
          <button class="btn primary" type="button" (click)="answer(true)">{{ t.knew }}</button>
        } @else {
          <button class="btn primary" type="button" (click)="revealed.set(true)">{{ t.reveal }}</button>
        }
      </div>
    } @else {
      <div class="game-over">
        <div class="game-over-emoji" aria-hidden="true">✅</div>
        <h3>{{ t.reviewDone }}</h3>
        @if (xp() > 0) {
          <p class="muted">+{{ xp() }} XP</p>
        }
        <div class="actions">
          <button class="btn" type="button" (click)="back.emit()">{{ t.backToGames }}</button>
        </div>
      </div>
    }
  `,
})
export class ReviewGame {
  readonly cards = input.required<PracticeCard[]>();
  readonly back = output<void>();

  protected readonly i18n = inject(LanguageService);
  protected readonly progress = inject(PracticeProgressService);

  protected readonly queue = signal<PracticeCard[]>([]);
  protected readonly revealed = signal(false);
  protected readonly done = signal(0);
  protected readonly total = signal(0);
  protected readonly xp = signal(0);
  protected readonly card = computed(() => this.queue()[0]);

  /** Cards already failed once in this session (they come back only once). */
  private readonly requeued = new Set<string>();

  constructor() {
    effect(() => {
      const cards = this.cards();
      untracked(() => {
        const queue = reviewQueue(cards, this.progress);
        this.queue.set(queue);
        this.total.set(queue.length);
        this.done.set(0);
        this.revealed.set(false);
        this.requeued.clear();
      });
    });
  }

  protected answer(known: boolean): void {
    const card = this.card();
    if (!card) return;
    // A card forgotten in this session stays in box 1 (back tomorrow) even if known on the retry
    const retry = this.requeued.has(card.key);
    if (!(retry && known)) this.progress.review(card.key, known);
    this.progress.addXp(5);
    this.xp.update((x) => x + 5);
    this.revealed.set(false);
    const rest = this.queue().slice(1);
    if (!known && !this.requeued.has(card.key)) {
      this.requeued.add(card.key);
      this.queue.set([...rest, card]);
      this.total.update((t) => t + 1);
    } else {
      this.queue.set(rest);
    }
    this.done.update((d) => d + 1);
  }
}
