import { Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { LanguageService } from '../../core/language.service';
import { PracticeProgressService } from '../practice-progress.service';
import { PracticeCard } from '../practice.models';
import { GameOver } from './game-over';
import { sample, shuffle } from './game-utils';

const ROUNDS = 10;
const SECONDS = 15;

interface Round {
  card: PracticeCard;
  options: string[];
}

/** Quick Quiz: choose the meaning of a word against the clock. Streaks give bonus XP. */
@Component({
  selector: 'app-quiz-game',
  imports: [GameOver],
  template: `
    @let t = i18n.t();
    @if (finished()) {
      <app-game-over
        [score]="correct() + '/' + rounds().length"
        [xp]="xp()"
        [best]="progress.best('quiz')"
        (again)="start()"
        (back)="back.emit()"
      />
    } @else if (round(); as r) {
      <div class="game-head">
        <span>{{ t.round }} {{ index() + 1 }}/{{ rounds().length }}</span>
        <span>🔥 {{ t.streakCombo }} {{ streak() }}</span>
        <span>⭐ +{{ xp() }} XP</span>
      </div>
      <div class="timer-bar" aria-hidden="true">
        <span [style.width.%]="(timeLeft() / (seconds * 1000)) * 100" [class.low]="timeLeft() < 5000"></span>
      </div>

      <p class="muted small">{{ t.whatMeans }}</p>
      <p class="game-word" lang="en">{{ r.card.front }}</p>

      <div class="game-options">
        @for (option of r.options; track option) {
          <button
            type="button"
            class="game-option"
            [class.right]="chosen() !== null && option === r.card.back"
            [class.wrong]="chosen() === option && option !== r.card.back"
            [disabled]="chosen() !== null"
            (click)="answer(option)"
          >
            {{ option }}
          </button>
        }
      </div>

      @if (chosen() !== null) {
        <div class="game-feedback" [class.ok]="chosen() === r.card.back">
          <strong>
            {{ chosen() === r.card.back ? t.correctShort : chosen() === '' ? t.timeUp : t.wrongShort }}
          </strong>
          @if (r.card.example) {
            <span lang="en">“{{ r.card.example }}”</span>
          }
        </div>
        <div class="actions">
          <button class="btn primary" type="button" (click)="next()">{{ t.nextPhrase }}</button>
        </div>
      }
    }
  `,
})
export class QuizGame {
  readonly cards = input.required<PracticeCard[]>();
  readonly back = output<void>();

  protected readonly i18n = inject(LanguageService);
  protected readonly progress = inject(PracticeProgressService);
  protected readonly seconds = SECONDS;

  protected readonly rounds = signal<Round[]>([]);
  protected readonly index = signal(0);
  /** null = not answered yet, '' = time ran out. */
  protected readonly chosen = signal<string | null>(null);
  protected readonly timeLeft = signal(SECONDS * 1000);
  protected readonly streak = signal(0);
  protected readonly correct = signal(0);
  protected readonly xp = signal(0);
  protected readonly finished = signal(false);
  protected readonly round = computed(() => this.rounds()[this.index()]);

  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    effect(() => {
      this.cards();
      untracked(() => this.start());
    });
    inject(DestroyRef).onDestroy(() => this.stopTimer());
  }

  start(): void {
    const cards = this.cards();
    const meanings = [...new Set(cards.map((c) => c.back))];
    this.rounds.set(
      sample(cards, Math.min(ROUNDS, cards.length)).map((card) => ({
        card,
        options: shuffle([card.back, ...sample(meanings.filter((m) => m !== card.back), 3)]),
      })),
    );
    this.index.set(0);
    this.streak.set(0);
    this.correct.set(0);
    this.xp.set(0);
    this.finished.set(false);
    this.startRound();
  }

  protected answer(option: string): void {
    if (this.chosen() !== null) return;
    this.stopTimer();
    this.chosen.set(option);
    if (option === this.round()?.card.back) {
      this.streak.update((s) => s + 1);
      this.correct.update((c) => c + 1);
      const gain = 10 + Math.min(this.streak() - 1, 5) * 2;
      this.xp.update((x) => x + gain);
      this.progress.addXp(gain);
    } else {
      this.streak.set(0);
    }
  }

  protected next(): void {
    if (this.index() + 1 >= this.rounds().length) {
      this.finished.set(true);
      this.progress.saveBest('quiz', this.correct());
      return;
    }
    this.index.update((i) => i + 1);
    this.startRound();
  }

  private startRound(): void {
    this.chosen.set(null);
    this.timeLeft.set(SECONDS * 1000);
    this.stopTimer();
    this.timer = setInterval(() => {
      this.timeLeft.update((t) => t - 100);
      if (this.timeLeft() <= 0) this.answer('');
    }, 100);
  }

  private stopTimer(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
