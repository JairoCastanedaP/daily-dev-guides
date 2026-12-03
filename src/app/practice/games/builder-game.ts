import { Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { LanguageService } from '../../core/language.service';
import { PracticeProgressService } from '../practice-progress.service';
import { PracticePhrase } from '../practice.models';
import { GameOver } from './game-over';
import { playPhrase, sample, shuffle, stopPhrase } from './game-utils';

const ROUNDS = 5;

interface Token {
  id: number;
  text: string;
}

/** Sentence Builder: tap the shuffled words in the right order. */
@Component({
  selector: 'app-builder-game',
  imports: [GameOver],
  template: `
    @let t = i18n.t();
    @if (finished()) {
      <app-game-over
        [score]="solved() + '/' + rounds().length"
        [xp]="xp()"
        [best]="progress.best('builder')"
        (again)="start()"
        (back)="back.emit()"
      />
    } @else if (phrase(); as p) {
      <div class="game-head">
        <span>{{ t.round }} {{ index() + 1 }}/{{ rounds().length }}</span>
        <span>⭐ +{{ xp() }} XP</span>
      </div>

      <p class="muted small">{{ t.meaningLbl }} {{ p.es }}</p>

      <!-- The sentence being built -->
      <div class="builder-answer" [class.ok]="status() === 'right'" [class.bad]="status() === 'wrong'">
        @for (token of answer(); track token.id; let i = $index) {
          <button
            type="button"
            class="word-chip"
            [class.misplaced]="status() === 'wrong' && token.text !== target()[i]"
            [disabled]="status() === 'right'"
            (click)="remove(token)"
          >
            {{ token.text }}
          </button>
        } @empty {
          <span class="muted small">{{ t.tapWords }}</span>
        }
      </div>

      <!-- Available words -->
      <div class="builder-pool">
        @for (token of pool(); track token.id) {
          <button type="button" class="word-chip" (click)="add(token)">{{ token.text }}</button>
        }
      </div>

      @switch (status()) {
        @case ('right') {
          <div class="game-feedback ok">
            <strong>{{ t.correctShort }}</strong>
            <span lang="en">{{ p.en }}</span>
          </div>
          <div class="actions">
            <button class="btn" type="button" (click)="listen()">🔊 {{ t.listenModel }}</button>
            <button class="btn primary" type="button" (click)="next()">{{ t.nextPhrase }}</button>
          </div>
        }
        @case ('revealed') {
          <div class="game-feedback">
            <strong>{{ t.answerWas }}</strong>
            <span lang="en">{{ p.en }}</span>
          </div>
          <div class="actions">
            <button class="btn" type="button" (click)="listen()">🔊 {{ t.listenModel }}</button>
            <button class="btn primary" type="button" (click)="next()">{{ t.nextPhrase }}</button>
          </div>
        }
        @default {
          <div class="actions">
            <button class="btn primary" type="button" [disabled]="pool().length > 0" (click)="check()">
              {{ t.check }}
            </button>
            <button class="btn" type="button" (click)="clear()">{{ t.clear }}</button>
            @if (status() === 'wrong') {
              <button class="btn" type="button" (click)="status.set('revealed')">{{ t.showAnswer }}</button>
            }
          </div>
        }
      }
    }
  `,
})
export class BuilderGame {
  readonly phrases = input.required<PracticePhrase[]>();
  readonly back = output<void>();

  protected readonly i18n = inject(LanguageService);
  protected readonly progress = inject(PracticeProgressService);

  protected readonly rounds = signal<PracticePhrase[]>([]);
  protected readonly index = signal(0);
  protected readonly pool = signal<Token[]>([]);
  protected readonly answer = signal<Token[]>([]);
  protected readonly status = signal<'building' | 'wrong' | 'right' | 'revealed'>('building');
  protected readonly attempts = signal(0);
  protected readonly solved = signal(0);
  protected readonly xp = signal(0);
  protected readonly finished = signal(false);

  protected readonly phrase = computed(() => this.rounds()[this.index()]);
  protected readonly target = computed(() => (this.phrase()?.en ?? '').split(' '));

  constructor() {
    effect(() => {
      this.phrases();
      untracked(() => this.start());
    });
    inject(DestroyRef).onDestroy(() => stopPhrase());
  }

  start(): void {
    const suitable = this.phrases().filter((p) => {
      const n = p.en.split(' ').length;
      return n >= 4 && n <= 12;
    });
    this.rounds.set(sample(suitable, ROUNDS));
    this.index.set(0);
    this.solved.set(0);
    this.xp.set(0);
    this.finished.set(false);
    this.setupRound();
  }

  protected add(token: Token): void {
    this.pool.update((p) => p.filter((t) => t.id !== token.id));
    this.answer.update((a) => [...a, token]);
    if (this.status() === 'wrong') this.status.set('building');
  }

  protected remove(token: Token): void {
    this.answer.update((a) => a.filter((t) => t.id !== token.id));
    this.pool.update((p) => [...p, token]);
    if (this.status() === 'wrong') this.status.set('building');
  }

  protected clear(): void {
    this.pool.update((p) => [...p, ...this.answer()]);
    this.answer.set([]);
    this.status.set('building');
  }

  protected check(): void {
    this.attempts.update((a) => a + 1);
    const built = this.answer().map((t) => t.text);
    if (built.join(' ') === this.target().join(' ')) {
      this.status.set('right');
      this.solved.update((s) => s + 1);
      const gain = this.attempts() === 1 ? 10 : 5;
      this.xp.update((x) => x + gain);
      this.progress.addXp(gain);
      this.listen();
    } else {
      this.status.set('wrong');
    }
  }

  protected listen(): void {
    const p = this.phrase();
    if (p) playPhrase(p.en, p.audioUrl);
  }

  protected next(): void {
    stopPhrase();
    if (this.index() + 1 >= this.rounds().length) {
      this.finished.set(true);
      this.progress.saveBest('builder', this.solved());
      return;
    }
    this.index.update((i) => i + 1);
    this.setupRound();
  }

  private setupRound(): void {
    const words = this.target();
    const tokens = words.map((text, id) => ({ id, text }));
    let shuffled = shuffle(tokens);
    // Make sure the words are not already in the right order
    for (let tries = 0; tries < 5 && shuffled.every((t, i) => t.text === words[i]); tries++) {
      shuffled = shuffle(tokens);
    }
    this.pool.set(shuffled);
    this.answer.set([]);
    this.status.set('building');
    this.attempts.set(0);
  }
}
