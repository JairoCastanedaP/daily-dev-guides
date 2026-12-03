import { Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { LanguageService } from '../../core/language.service';
import { PracticeProgressService } from '../practice-progress.service';
import { PracticePhrase } from '../practice.models';
import { GameOver } from './game-over';
import { STOPWORDS, cleanWord, playPhrase, sample, shuffle, stopPhrase } from './game-utils';

const ROUNDS = 8;

interface Round {
  phrase: PracticePhrase;
  /** Index of the hidden word in phrase.en.split(' '). */
  gap: number;
  answer: string;
  options: string[];
}

/** A good gap word: at least 4 letters and not a very common word. */
function candidates(phrase: PracticePhrase): number[] {
  return phrase.en
    .split(' ')
    .map((w, i) => ({ w: cleanWord(w), i }))
    .filter(({ w }) => w.length >= 4 && !STOPWORDS.has(w) && !/\d/.test(w))
    .map(({ i }) => i);
}

/** Fill the Gap: choose the missing word of a phrase. */
@Component({
  selector: 'app-gap-game',
  imports: [GameOver],
  template: `
    @let t = i18n.t();
    @if (finished()) {
      <app-game-over
        [score]="correct() + '/' + rounds().length"
        [xp]="xp()"
        [best]="progress.best('gap')"
        (again)="start()"
        (back)="back.emit()"
      />
    } @else if (round(); as r) {
      <div class="game-head">
        <span>{{ t.round }} {{ index() + 1 }}/{{ rounds().length }}</span>
        <span>⭐ +{{ xp() }} XP</span>
      </div>

      <p class="speak-phrase" lang="en">
        @for (word of words(); track $index; let i = $index) {
          @if (i === r.gap) {
            <span class="gap" [class.filled]="chosen() !== null">{{ chosen() !== null ? word : '______' }}</span>
          } @else {
            {{ word }}
          }
          {{ ' ' }}
        }
      </p>

      <div class="game-options two-cols">
        @for (option of r.options; track option) {
          <button
            type="button"
            class="game-option"
            [class.right]="chosen() !== null && option === r.answer"
            [class.wrong]="chosen() === option && option !== r.answer"
            [disabled]="chosen() !== null"
            (click)="answer(option)"
          >
            {{ option }}
          </button>
        }
      </div>

      @if (chosen() !== null) {
        <div class="game-feedback" [class.ok]="chosen() === r.answer">
          <strong>{{ chosen() === r.answer ? t.correctShort : t.wrongShort }}</strong>
          <span>{{ t.meaningLbl }} {{ r.phrase.es }}</span>
        </div>
        <div class="actions">
          <button class="btn" type="button" (click)="listen()">🔊 {{ t.listenModel }}</button>
          <button class="btn primary" type="button" (click)="next()">{{ t.nextPhrase }}</button>
        </div>
      }
    }
  `,
})
export class GapGame {
  readonly phrases = input.required<PracticePhrase[]>();
  readonly back = output<void>();

  protected readonly i18n = inject(LanguageService);
  protected readonly progress = inject(PracticeProgressService);

  protected readonly rounds = signal<Round[]>([]);
  protected readonly index = signal(0);
  protected readonly chosen = signal<string | null>(null);
  protected readonly correct = signal(0);
  protected readonly xp = signal(0);
  protected readonly finished = signal(false);

  protected readonly round = computed(() => this.rounds()[this.index()]);
  protected readonly words = computed(() => this.round()?.phrase.en.split(' ') ?? []);

  constructor() {
    effect(() => {
      this.phrases();
      untracked(() => this.start());
    });
    inject(DestroyRef).onDestroy(() => stopPhrase());
  }

  start(): void {
    const phrases = this.phrases().filter((p) => candidates(p).length > 0);
    // Pool of possible distractors: every good word of every phrase
    const pool = [...new Set(phrases.flatMap((p) => candidates(p).map((i) => cleanWord(p.en.split(' ')[i]))))];
    this.rounds.set(
      sample(phrases, ROUNDS).map((phrase) => {
        const gap = sample(candidates(phrase), 1)[0];
        const answer = cleanWord(phrase.en.split(' ')[gap]);
        const distractors = sample(pool.filter((w) => w !== answer), 3);
        return { phrase, gap, answer, options: shuffle([answer, ...distractors]) };
      }),
    );
    this.index.set(0);
    this.correct.set(0);
    this.xp.set(0);
    this.finished.set(false);
    this.chosen.set(null);
  }

  protected answer(option: string): void {
    if (this.chosen() !== null) return;
    this.chosen.set(option);
    if (option === this.round()?.answer) {
      this.correct.update((c) => c + 1);
      this.xp.update((x) => x + 10);
      this.progress.addXp(10);
    }
  }

  protected listen(): void {
    const r = this.round();
    if (r) playPhrase(r.phrase.en, r.phrase.audioUrl);
  }

  protected next(): void {
    stopPhrase();
    if (this.index() + 1 >= this.rounds().length) {
      this.finished.set(true);
      this.progress.saveBest('gap', this.correct());
      return;
    }
    this.index.update((i) => i + 1);
    this.chosen.set(null);
  }
}
