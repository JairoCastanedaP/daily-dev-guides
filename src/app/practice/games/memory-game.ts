import { Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { LanguageService } from '../../core/language.service';
import { PracticeProgressService } from '../practice-progress.service';
import { PracticeCard } from '../practice.models';
import { GameOver } from './game-over';
import { sample, shuffle } from './game-utils';

const PAIRS = 6;

interface Tile {
  id: number;
  key: string;
  side: 'word' | 'meaning';
  text: string;
}

/** Memory Match: flip two tiles and match each word with its meaning. */
@Component({
  selector: 'app-memory-game',
  imports: [GameOver],
  template: `
    @let t = i18n.t();
    @if (finished()) {
      <app-game-over
        [score]="moves()"
        [scoreLabel]="t.moves"
        [xp]="xp()"
        [best]="progress.best('memory')"
        (again)="start()"
        (back)="back.emit()"
      />
    } @else {
      <div class="game-head">
        <span>{{ t.moves }}: {{ moves() }}</span>
        <span>{{ t.time }}: {{ seconds() }}s</span>
        <span>✓ {{ matched().size / 2 }}/{{ tiles().length / 2 }}</span>
      </div>
      <div class="memory-grid">
        @for (tile of tiles(); track tile.id) {
          @let open = isOpen(tile);
          <button
            type="button"
            class="memory-tile"
            [class.open]="open"
            [class.matched]="matched().has(tile.id)"
            [class.word]="tile.side === 'word'"
            [disabled]="open"
            (click)="flip(tile)"
          >
            <span class="memory-inner">
              <span class="memory-face memory-back" aria-hidden="true">?</span>
              <span class="memory-face memory-front" [attr.lang]="tile.side === 'word' ? 'en' : null">
                {{ tile.text }}
              </span>
            </span>
          </button>
        }
      </div>
    }
  `,
})
export class MemoryGame {
  readonly cards = input.required<PracticeCard[]>();
  readonly back = output<void>();

  protected readonly i18n = inject(LanguageService);
  protected readonly progress = inject(PracticeProgressService);

  protected readonly tiles = signal<Tile[]>([]);
  protected readonly flipped = signal<number[]>([]);
  protected readonly matched = signal<Set<number>>(new Set());
  protected readonly moves = signal(0);
  protected readonly seconds = signal(0);
  protected readonly xp = signal(0);
  protected readonly finished = computed(() => this.tiles().length > 0 && this.matched().size === this.tiles().length);

  private timer: ReturnType<typeof setInterval> | null = null;
  private busy = false;

  constructor() {
    effect(() => {
      this.cards();
      untracked(() => this.start());
    });
    inject(DestroyRef).onDestroy(() => this.stopTimer());
  }

  start(): void {
    let id = 0;
    const tiles = sample(this.cards(), PAIRS).flatMap<Tile>((c) => [
      { id: id++, key: c.key, side: 'word', text: c.front },
      { id: id++, key: c.key, side: 'meaning', text: c.back },
    ]);
    this.tiles.set(shuffle(tiles));
    this.flipped.set([]);
    this.matched.set(new Set());
    this.moves.set(0);
    this.seconds.set(0);
    this.xp.set(0);
    this.busy = false;
    this.stopTimer();
    this.timer = setInterval(() => this.seconds.update((s) => s + 1), 1000);
  }

  protected isOpen(tile: Tile): boolean {
    return this.flipped().includes(tile.id) || this.matched().has(tile.id);
  }

  protected flip(tile: Tile): void {
    if (this.busy || this.isOpen(tile)) return;
    const flipped = [...this.flipped(), tile.id];
    this.flipped.set(flipped);
    if (flipped.length < 2) return;

    this.moves.update((m) => m + 1);
    const [a, b] = flipped.map((id) => this.tiles().find((t) => t.id === id)!);
    if (a.key === b.key && a.side !== b.side) {
      this.matched.update((m) => new Set([...m, a.id, b.id]));
      this.flipped.set([]);
      if (this.finished()) this.complete();
    } else {
      this.busy = true;
      setTimeout(() => {
        this.flipped.set([]);
        this.busy = false;
      }, 1000);
    }
  }

  private complete(): void {
    this.stopTimer();
    const gain = Math.max(10, 40 - Math.max(0, this.moves() - PAIRS) * 2);
    this.xp.set(gain);
    this.progress.addXp(gain);
    this.progress.saveBest('memory', gain);
  }

  private stopTimer(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
