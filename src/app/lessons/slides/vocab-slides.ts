import { Component, DestroyRef, ElementRef, computed, effect, inject, input, signal, untracked, viewChild, viewChildren } from '@angular/core';
import { LessonContext, LineText, SayButton, SpeakBox } from '../lesson-kit';
import { FillSlide, MatchSlide } from '../lesson.models';

interface MatchLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  ok: boolean;
}

/** Vocabulary match: click a word, then its definition; a line joins them. */
@Component({
  selector: 'app-slide-match',
  imports: [LineText, SayButton],
  template: `
    @let s = slide();
    <p class="ls-small">{{ ctx.t().matchHint }}</p>
    <div class="ls-match" #board>
      <svg class="ls-match-lines" aria-hidden="true">
        @for (l of lines(); track $index) {
          <line [attr.x1]="l.x1" [attr.y1]="l.y1" [attr.x2]="l.x2" [attr.y2]="l.y2" [class.bad]="!l.ok" />
          <circle [attr.cx]="l.x1" [attr.cy]="l.y1" r="4" [class.bad]="!l.ok" />
          <circle [attr.cx]="l.x2" [attr.cy]="l.y2" r="4" [class.bad]="!l.ok" />
        }
      </svg>
      <div class="ls-match-words">
        @for (p of s.pairs; track $index) {
          <div
            #word
            class="ls-word"
            role="button"
            tabindex="0"
            [class.selected]="selWord() === $index"
            [class.done]="matched().has($index)"
            [class.shake]="shake() === 'w' + $index"
            (click)="pickWord($index)"
            (keydown.enter)="pickWord($index)"
          >
            <span lang="en">{{ p.word.en }}</span>
            <app-say [line]="p.word" />
            @if (ctx.tr() && matched().has($index) && p.word.es) {
              <small class="ls-tr">{{ p.word.es }}</small>
            }
          </div>
        }
      </div>
      <div class="ls-match-defs">
        @for (d of s.order; track d) {
          <button
            #def
            type="button"
            class="ls-def"
            [attr.data-pair]="d"
            [class.selected]="defPick() === d"
            [class.done]="matched().has(d)"
            [class.shake]="shake() === 'd' + d"
            [disabled]="matched().has(d)"
            (click)="pickDef(d)"
          >
            <app-line [line]="s.pairs[d].def" />
          </button>
        }
      </div>
    </div>
    @if (matched().size === s.pairs.length) {
      <p class="ls-done-msg">✓ {{ ctx.t().correct }} {{ firstTry() }}/{{ s.pairs.length }}
        <button type="button" class="ls-link" (click)="reset()">{{ ctx.t().reset }}</button></p>
    }
  `,
})
export class MatchSlideView {
  readonly slide = input.required<MatchSlide>();
  readonly index = input.required<number>();
  /** The slide is visible: redraw the lines (positions are unknown while it is hidden). */
  readonly active = input(false);
  protected readonly ctx = inject(LessonContext);

  protected readonly selWord = signal<number | null>(null);
  protected readonly defPick = signal<number | null>(null);
  protected readonly matched = signal<Set<number>>(new Set());
  protected readonly shake = signal<string | null>(null);
  protected readonly lines = signal<MatchLine[]>([]);
  protected readonly firstTry = computed(() => [...this.matched()].filter((i) => !this.missed.has(i)).length);

  private readonly board = viewChild.required<ElementRef<HTMLElement>>('board');
  private readonly words = viewChildren<ElementRef<HTMLElement>>('word');
  private readonly defs = viewChildren<ElementRef<HTMLElement>>('def');
  private readonly missed = new Set<number>();
  private wrongLine: { word: number; def: number } | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly resize = () => this.draw();

  constructor() {
    window.addEventListener('resize', this.resize);
    effect(() => {
      if (this.active()) untracked(() => setTimeout(() => this.draw(), 30));
    });
    // The translation toggle changes the height of the boxes
    effect(() => {
      this.ctx.tr();
      untracked(() => setTimeout(() => this.draw(), 30));
    });
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('resize', this.resize);
      if (this.timer) clearTimeout(this.timer);
    });
  }

  protected pickWord(i: number): void {
    if (this.matched().has(i)) return;
    this.selWord.set(i);
    if (this.defPick() !== null) this.tryMatch(i, this.defPick()!);
  }

  protected pickDef(d: number): void {
    this.defPick.set(d);
    if (this.selWord() !== null) this.tryMatch(this.selWord()!, d);
  }

  protected reset(): void {
    this.matched.set(new Set());
    this.missed.clear();
    this.selWord.set(null);
    this.defPick.set(null);
    this.lines.set([]);
  }

  private tryMatch(w: number, d: number): void {
    this.selWord.set(null);
    this.defPick.set(null);
    if (w === d) {
      this.matched.update((m) => new Set(m).add(w));
      this.wrongLine = null;
      if (this.matched().size === this.slide().pairs.length) {
        this.ctx.score(this.index(), this.firstTry(), this.slide().pairs.length);
      }
    } else {
      this.missed.add(w);
      this.wrongLine = { word: w, def: d };
      this.shake.set('w' + w);
      if (this.timer) clearTimeout(this.timer);
      this.timer = setTimeout(() => {
        this.shake.set(null);
        this.wrongLine = null;
        this.draw();
      }, 700);
    }
    setTimeout(() => this.draw(), 30);
  }

  /** Recomputes the connecting lines from the positions of the boxes. */
  private draw(): void {
    const box = this.board().nativeElement.getBoundingClientRect();
    if (!box.width) return;
    const wordEls = this.words().map((r) => r.nativeElement);
    const defEls = new Map(this.defs().map((r) => [+r.nativeElement.dataset['pair']!, r.nativeElement]));
    const line = (w: number, d: number, ok: boolean): MatchLine | null => {
      const a = wordEls[w]?.getBoundingClientRect();
      const b = defEls.get(d)?.getBoundingClientRect();
      if (!a || !b) return null;
      return { x1: a.right - box.left, y1: a.top + a.height / 2 - box.top, x2: b.left - box.left, y2: b.top + b.height / 2 - box.top, ok };
    };
    const out = [...this.matched()].map((i) => line(i, i, true));
    if (this.wrongLine) out.push(line(this.wrongLine.word, this.wrongLine.def, false));
    this.lines.set(out.filter((l): l is MatchLine => !!l));
  }
}

/** Fill in the blanks with the words of the bank, then answer a question out loud. */
@Component({
  selector: 'app-slide-fill',
  imports: [LineText, SayButton, SpeakBox],
  template: `
    @let s = slide();
    @let t = ctx.t();
    <p class="ls-small">{{ t.fillHint }}</p>
    <ol class="ls-fill">
      @for (it of s.items; track $index) {
        <li [class.done]="filled()[$index]">
          <span lang="en">{{ it.before }}</span>
          <button
            type="button"
            class="ls-blank"
            [class.selected]="blank() === $index"
            [class.filled]="filled()[$index]"
            [class.shake]="shake() === $index"
            [disabled]="filled()[$index]"
            (click)="pickBlank($index)"
          >
            {{ filled()[$index] ? it.answer : '' }}
          </button>
          <span lang="en">{{ it.after }}</span>
          @if (filled()[$index]) {
            <app-say [line]="it.line" />
            @if (ctx.tr() && it.line.es) {
              <span class="ls-tr">{{ it.line.es }}</span>
            }
          }
        </li>
      }
    </ol>
    @if (!allDone()) {
    <div class="ls-bank">
      @for (w of s.bank; track w) {
        <button
          type="button"
          class="ls-chip"
          lang="en"
          [class.selected]="chip() === w"
          [class.used]="used().has(w)"
          [disabled]="used().has(w)"
          (click)="pickChip(w)"
        >
          {{ w }}
        </button>
      }
    </div>
    }
    @if (allDone()) {
      <div class="ls-reveal">
        <p class="ls-done-msg">✓ {{ t.correct }} {{ firstTry() }}/{{ s.items.length }}</p>
        <p class="ls-question"><app-say [line]="s.question" /> <app-line [line]="s.question" /></p>
        <app-speak />
      </div>
    }
  `,
})
export class FillSlideView {
  readonly slide = input.required<FillSlide>();
  readonly index = input.required<number>();
  protected readonly ctx = inject(LessonContext);

  protected readonly blank = signal<number | null>(null);
  protected readonly chip = signal<string | null>(null);
  protected readonly filled = signal<boolean[]>([]);
  protected readonly shake = signal<number | null>(null);
  protected readonly used = computed(() => new Set(this.slide().items.filter((_, i) => this.filled()[i]).map((it) => it.answer)));
  protected readonly allDone = computed(() => this.slide().items.every((_, i) => this.filled()[i]));
  protected readonly firstTry = computed(() => this.slide().items.filter((_, i) => this.filled()[i] && !this.missed.has(i)).length);
  private readonly missed = new Set<number>();

  protected pickBlank(i: number): void {
    this.blank.set(i);
    if (this.chip()) this.place(i, this.chip()!);
  }

  protected pickChip(w: string): void {
    this.chip.set(w);
    if (this.blank() !== null) this.place(this.blank()!, w);
  }

  private place(i: number, w: string): void {
    this.blank.set(null);
    this.chip.set(null);
    const item = this.slide().items[i];
    if (item.answer === w) {
      this.filled.update((f) => {
        const next = [...f];
        next[i] = true;
        return next;
      });
      this.ctx.play(item.line);
      if (this.allDone()) this.ctx.score(this.index(), this.firstTry(), this.slide().items.length);
    } else {
      this.missed.add(i);
      this.shake.set(i);
      setTimeout(() => this.shake.set(null), 600);
    }
  }
}
