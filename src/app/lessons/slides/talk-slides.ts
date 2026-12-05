import { Component, computed, inject, input, signal } from '@angular/core';
import { AudioPlayer } from '../../practice/audio/audio-player';
import { LessonContext, LineText, SayButton, SpeakBox } from '../lesson-kit';
import { IdiomSlide, IntroSlide, Lesson, WarmupSlide, WrapupSlide } from '../lesson.models';

/** Title slide: lesson name, objectives and the illustration. */
@Component({
  selector: 'app-slide-intro',
  imports: [LineText, SayButton],
  template: `
    @let s = slide();
    <div class="ls-intro">
      <div class="ls-intro-text">
        <h2 class="ls-intro-title" lang="en">{{ s.title.en }}</h2>
        @if (ctx.tr() && s.title.es) {
          <p class="ls-tr big">{{ s.title.es }}</p>
        }
        <p class="ls-intro-sub"><app-line [line]="s.objectivesTitle" /></p>
        <ul class="ls-objectives">
          @for (o of s.objectives; track $index) {
            <li [style.animation-delay.ms]="300 + $index * 200"><app-say [line]="o" /> <app-line [line]="o" /></li>
          }
        </ul>
      </div>
      <img class="ls-art" [src]="ctx.url('lessons/' + lessonId() + '/' + s.art)" alt="" />
    </div>
  `,
})
export class IntroSlideView {
  readonly slide = input.required<IntroSlide>();
  readonly lessonId = input.required<string>();
  protected readonly ctx = inject(LessonContext);
}

/** Warm up: compare two pictures, complete a sentence frame, say it, and listen to a model. */
@Component({
  selector: 'app-slide-warmup',
  imports: [LineText, SayButton, SpeakBox, AudioPlayer],
  template: `
    @let s = slide();
    @let t = ctx.t();
    <p class="ls-question"><app-say [line]="s.question" /> <app-line [line]="s.question" /></p>
    <div class="ls-pictures">
      @for (p of s.pictures; track $index) {
        <div
          class="ls-picture"
          role="button"
          tabindex="0"
          [class.chosen]="frame() === $index"
          (click)="frame.set($index)"
          (keydown.enter)="frame.set($index)"
        >
          <img [src]="ctx.url('lessons/' + lessonId() + '/' + p.art)" alt="" />
          <span class="ls-picture-label"><app-say [line]="p.label" /> <app-line [line]="p.label" /></span>
        </div>
      }
    </div>
    <div class="ls-frames">
      <p class="ls-small">{{ t.chooseFrame }}</p>
      @for (f of s.frames; track $index) {
        <label class="ls-frame" [class.chosen]="frame() === $index">
          <input type="radio" name="frame" [checked]="frame() === $index" (change)="frame.set($index)" />
          <span lang="en">{{ stem(f.en) }}</span>
          @if (frame() === $index) {
            <input
              class="ls-input"
              lang="en"
              [placeholder]="t.typeHere"
              [value]="ending()"
              (input)="ending.set($any($event.target).value)"
            />
          }
        </label>
      }
      @if (frame() !== null) {
        <app-speak [target]="sentence() || undefined" />
      }
    </div>
    <details class="ls-model">
      <summary>🎧 <app-line [line]="s.model.title" /></summary>
      <app-audio-player [src]="ctx.url(s.model.audio!)" [text]="s.model.en" (word)="spoken.set($event)" />
      <p class="ls-transcript" lang="en">
        @for (w of words(); track $index) {
          <span [class.spoken]="$index === spoken()">{{ w }} </span>
        }
      </p>
      @if (ctx.tr() && s.model.es) {
        <p class="ls-tr">{{ s.model.es }}</p>
      }
    </details>
  `,
})
export class WarmupSlideView {
  readonly slide = input.required<WarmupSlide>();
  readonly lessonId = input.required<string>();
  protected readonly ctx = inject(LessonContext);
  protected readonly frame = signal<number | null>(null);
  protected readonly ending = signal('');
  protected readonly spoken = signal(-1);
  protected readonly words = computed(() => this.slide().model.en.split(/\s+/));

  /** The complete sentence (frame + what the learner typed), to score the pronunciation. */
  protected readonly sentence = computed(() => {
    const i = this.frame();
    if (i === null || !this.ending().trim()) return '';
    return `${this.stem(this.slide().frames[i].en)} ${this.ending().trim()}`;
  });

  protected stem(frame: string): string {
    return frame.replace(/\s*…\s*$/, '');
  }
}

/** Idiom: guess the meaning, listen to an example, repeat it and answer a question. */
@Component({
  selector: 'app-slide-idiom',
  imports: [LineText, SayButton, SpeakBox],
  template: `
    @let s = slide();
    @let t = ctx.t();
    <div class="ls-two">
      <div>
        <p class="ls-idiom"><app-say [line]="s.idiom" /> <span lang="en">{{ s.idiom.en }}</span></p>
        <p class="ls-label">{{ t.meaning }}</p>
        <div class="ls-options">
          @for (c of s.choices; track $index) {
            <button
              type="button"
              class="ls-option"
              [class.right]="picked() !== null && $index === s.answer && solved()"
              [class.wrong]="picked() === $index && $index !== s.answer"
              [disabled]="solved()"
              (click)="choose($index)"
            >
              <app-line [line]="c" />
            </button>
          }
        </div>
      </div>
      @if (solved()) {
        <div class="ls-reveal">
          <p class="ls-label">{{ t.example }}</p>
          <p class="ls-example"><app-say [line]="s.example" /> <app-line [line]="s.example" /></p>
          <app-speak [target]="s.example.en" />
          <p class="ls-label">{{ t.yourTurn }}</p>
          <p class="ls-question"><app-say [line]="s.question" /> <app-line [line]="s.question" /></p>
          <app-speak />
        </div>
      } @else {
        <img class="ls-art" [src]="ctx.url('lessons/' + lessonId() + '/' + s.art)" alt="" />
      }
    </div>
  `,
})
export class IdiomSlideView {
  readonly slide = input.required<IdiomSlide>();
  readonly lessonId = input.required<string>();
  readonly index = input.required<number>();
  protected readonly ctx = inject(LessonContext);
  protected readonly picked = signal<number | null>(null);
  protected readonly solved = signal(false);
  private tries = 0;

  protected choose(i: number): void {
    this.picked.set(i);
    this.tries++;
    if (i === this.slide().answer) {
      this.solved.set(true);
      this.ctx.score(this.index(), this.tries === 1 ? 1 : 0, 1);
    }
  }
}

/** Wrap up: speak about the whole lesson, tick what you can do, and see the results. */
@Component({
  selector: 'app-slide-wrapup',
  imports: [LineText, SayButton, SpeakBox],
  template: `
    @let s = slide();
    @let t = ctx.t();
    <div class="ls-two wide-left">
      <ol class="ls-prompts">
        @for (p of s.prompts; track $index) {
          <li [class.open]="open() === $index">
            <div class="ls-prompt-head">
              <app-say [line]="p" />
              <button type="button" class="ls-prompt-text" (click)="open.set(open() === $index ? null : $index)">
                <app-line [line]="p" />
              </button>
              <label class="ls-cando">
                <input type="checkbox" [checked]="done()[$index]" (change)="toggle($index)" /> {{ t.canDo }}
              </label>
            </div>
            @if (open() === $index) {
              <app-speak />
            }
          </li>
        }
      </ol>
      <div class="ls-summary">
        <h3>{{ t.summary }}</h3>
        @if (results().total) {
          <div class="ls-stars" [attr.aria-label]="stars() + ' / 3'">
            @for (i of [0, 1, 2]; track i) {
              <span [class.on]="i < stars()" [style.animation-delay.ms]="i * 250">★</span>
            }
          </div>
          <p class="ls-big-score"><strong>{{ results().pct }}%</strong> · {{ results().got }}/{{ results().total }}</p>
          <ul class="ls-score-list">
            @for (r of results().rows; track r.label) {
              <li><span>{{ r.label }}</span><span>{{ r.got }}/{{ r.total }}</span></li>
            }
          </ul>
        } @else {
          <p class="ls-small">{{ t.noScore }}</p>
        }
        <p class="ls-cando-count">✓ {{ doneCount() }}/{{ s.prompts.length }} · {{ t.canDo }}</p>
      </div>
    </div>
  `,
})
export class WrapupSlideView {
  readonly slide = input.required<WrapupSlide>();
  readonly lesson = input.required<Lesson>();
  protected readonly ctx = inject(LessonContext);
  protected readonly open = signal<number | null>(0);
  protected readonly done = signal<boolean[]>([]);
  protected readonly doneCount = computed(() => this.done().filter(Boolean).length);

  protected readonly results = computed(() => {
    const scores = this.ctx.scores();
    const rows = Object.entries(scores)
      .map(([i, sc]) => ({ index: +i, label: this.lesson().slides[+i].kicker.en, ...sc }))
      .sort((a, b) => a.index - b.index);
    const got = rows.reduce((n, r) => n + r.got, 0);
    const total = rows.reduce((n, r) => n + r.total, 0);
    return { rows, got, total, pct: total ? Math.round((got / total) * 100) : 0 };
  });

  protected readonly stars = computed(() => {
    const p = this.results().pct;
    return p >= 90 ? 3 : p >= 70 ? 2 : p >= 40 ? 1 : 0;
  });

  protected toggle(i: number): void {
    this.done.update((d) => {
      const next = [...d];
      next[i] = !next[i];
      return next;
    });
  }
}
