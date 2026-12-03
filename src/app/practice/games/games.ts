import { Component, computed, inject, input, signal } from '@angular/core';
import { LanguageService, TextKey } from '../../core/language.service';
import { PracticeProgressService } from '../practice-progress.service';
import { GameId, PracticeCard, PracticePhrase } from '../practice.models';
import { BuilderGame } from './builder-game';
import { DictationGame } from './dictation-game';
import { GapGame } from './gap-game';
import { MemoryGame } from './memory-game';
import { QuizGame } from './quiz-game';
import { ReviewGame, reviewQueue } from './review-game';

interface GameInfo {
  id: GameId;
  icon: string;
  title: TextKey;
  description: TextKey;
  color: string;
}

const GAMES: GameInfo[] = [
  { id: 'review', icon: '🧠', title: 'gReview', description: 'gReviewDesc', color: '#a371f7' },
  { id: 'quiz', icon: '⚡', title: 'gQuiz', description: 'gQuizDesc', color: '#e3b341' },
  { id: 'dictation', icon: '🎧', title: 'gDictation', description: 'gDictationDesc', color: '#4f8cf7' },
  { id: 'builder', icon: '🧩', title: 'gBuilder', description: 'gBuilderDesc', color: '#3fb950' },
  { id: 'gap', icon: '✏️', title: 'gGap', description: 'gGapDesc', color: '#f778ba' },
  { id: 'memory', icon: '🃏', title: 'gMemory', description: 'gMemoryDesc', color: '#56b6f0' },
];

/** Game picker + host for the selected game. */
@Component({
  selector: 'app-games',
  imports: [QuizGame, DictationGame, BuilderGame, GapGame, MemoryGame, ReviewGame],
  template: `
    @let t = i18n.t();
    @if (selected(); as game) {
      <div class="game-shell">
        <button class="btn game-back" type="button" (click)="selected.set(null)">{{ t.backToGames }}</button>
        @switch (game) {
          @case ('quiz') { <app-quiz-game [cards]="cards()" (back)="selected.set(null)" /> }
          @case ('dictation') { <app-dictation-game [phrases]="phrases()" (back)="selected.set(null)" /> }
          @case ('builder') { <app-builder-game [phrases]="phrases()" (back)="selected.set(null)" /> }
          @case ('gap') { <app-gap-game [phrases]="phrases()" (back)="selected.set(null)" /> }
          @case ('memory') { <app-memory-game [cards]="cards()" (back)="selected.set(null)" /> }
          @case ('review') { <app-review-game [cards]="cards()" (back)="selected.set(null)" /> }
        }
      </div>
    } @else {
      <p class="muted">{{ t.gamesIntro }}</p>
      <div class="game-grid">
        @for (game of games; track game.id) {
          @let ok = playable(game.id);
          <button
            type="button"
            class="game-card"
            [style.--g]="game.color"
            [disabled]="!ok"
            [title]="ok ? '' : t.notEnough"
            (click)="selected.set(game.id)"
          >
            <span class="game-icon" aria-hidden="true">{{ game.icon }}</span>
            <strong>{{ t[game.title] }}</strong>
            <span class="muted small">{{ t[game.description] }}</span>
            @if (game.id === 'review') {
              <span class="badge" [class.warning]="dueCount() > 0">{{ dueCount() }} {{ t.dueToday }}</span>
            } @else if (progress.best(game.id) !== undefined) {
              <span class="badge success">{{ t.bestScore2 }}: {{ progress.best(game.id) }}</span>
            }
            <span class="game-play">{{ ok ? t.playGame + ' →' : t.notEnough }}</span>
          </button>
        }
      </div>
    }
  `,
})
export class GamesHub {
  readonly phrases = input.required<PracticePhrase[]>();
  readonly cards = input.required<PracticeCard[]>();

  protected readonly i18n = inject(LanguageService);
  protected readonly progress = inject(PracticeProgressService);
  protected readonly games = GAMES;
  protected readonly selected = signal<GameId | null>(null);

  protected readonly dueCount = computed(() => {
    this.progress.xp(); // refresh after each review
    return reviewQueue(this.cards(), this.progress).length;
  });

  protected playable(id: GameId): boolean {
    const phrases = this.phrases().length;
    const cards = this.cards().length;
    switch (id) {
      case 'quiz':
        return cards >= 4;
      case 'memory':
        return cards >= 6;
      case 'review':
        return cards >= 1;
      default:
        return phrases >= 1;
    }
  }
}
