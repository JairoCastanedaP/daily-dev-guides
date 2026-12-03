import { Component, inject, input, output } from '@angular/core';
import { LanguageService } from '../../core/language.service';

/** End-of-game summary shared by all games. */
@Component({
  selector: 'app-game-over',
  template: `
    @let t = i18n.t();
    <div class="game-over">
      <div class="game-over-emoji" aria-hidden="true">🏆</div>
      <h3>{{ t.finished }}</h3>
      <div class="game-over-stats">
        <div>
          <strong>{{ score() }}</strong><span>{{ scoreLabel() || t.resultScore }}</span>
        </div>
        <div>
          <strong>+{{ xp() }}</strong><span>{{ t.xpEarned }}</span>
        </div>
        @if (best() !== undefined) {
          <div>
            <strong>{{ best() }}</strong><span>{{ t.bestScore2 }}</span>
          </div>
        }
      </div>
      <div class="actions">
        <button class="btn primary" type="button" (click)="again.emit()">{{ t.playAgain }}</button>
        <button class="btn" type="button" (click)="back.emit()">{{ t.backToGames }}</button>
      </div>
    </div>
  `,
})
export class GameOver {
  readonly score = input.required<string | number>();
  readonly scoreLabel = input<string>('');
  readonly xp = input.required<number>();
  readonly best = input<string | number | undefined>(undefined);
  readonly again = output<void>();
  readonly back = output<void>();

  protected readonly i18n = inject(LanguageService);
}
