import { Component, computed, inject, input, signal } from '@angular/core';
import { AudioPlayer } from '../../practice/audio/audio-player';
import { LessonContext, LineText, SayButton, SpeakBox } from '../lesson-kit';
import { GrammarSlide, ListeningSlide, ProjectSlide, ReadingSlide } from '../lesson.models';

/** Lowercase words without punctuation, to compare typed answers. */
function norm(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^a-z0-9' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Grammar: a short rule, examples with audio and sentences to transform. */
@Component({
  selector: 'app-slide-grammar',
  imports: [LineText, SayButton, SpeakBox],
  template: `
    @let s = slide();
    @let t = ctx.t();
    <div class="ls-two">
    <div>
    <div class="ls-rule"><app-line [line]="s.explain" /></div>
    <ul class="ls-examples">
      @for (e of s.examples; track $index) {
        <li><app-say [line]="e" /> <app-line [line]="e" /></li>
      }
    </ul>
    <div class="ls-free">
      <p class="ls-label"><app-line [line]="s.free" /></p>
      <input class="ls-input" lang="en" [placeholder]="t.typeHere" [value]="own()" (input)="own.set($any($event.target).value)" />
      <app-speak [target]="own().trim() || undefined" />
    </div>
    </div>
    <ol class="ls-exercises">
      @for (ex of s.exercises; track $index; let i = $index) {
        <li [class.ok]="state()[i] === 'ok'" [class.bad]="state()[i] === 'bad'">
          <p class="ls-prompt"><app-line [line]="ex.prompt" /></p>
          <div class="ls-answer-row">
            <span class="ls-arrow" aria-hidden="true">→</span>
            <input
              class="ls-input"
              lang="en"
              [placeholder]="t.typeHere"
              [value]="typed()[i] ?? ''"
              [disabled]="state()[i] === 'ok'"
              (input)="type(i, $any($event.target).value)"
              (keydown.enter)="check(i)"
            />
            @if (state()[i] !== 'ok') {
              <button type="button" class="btn small" (click)="check(i)">{{ t.check }}</button>
            } @else {
              <span class="ls-ok">✓</span>
            }
          </div>
          @if (state()[i] === 'bad') {
            <p class="ls-feedback">
              {{ t.notQuite }}
              <button type="button" class="ls-link" (click)="hint.set(i)">💡 {{ t.hint }}</button>
              @if (fails()[i] >= 2) {
                <button type="button" class="ls-link" (click)="reveal(i)">{{ t.showAnswer }}</button>
              }
            </p>
            @if (hint() === i) {
              <p class="ls-hint"><app-line [line]="ex.hint" /></p>
            }
          }
        </li>
      }
    </ol>
    </div>
  `,
})
export class GrammarSlideView {
  readonly slide = input.required<GrammarSlide>();
  readonly index = input.required<number>();
  protected readonly ctx = inject(LessonContext);
  protected readonly typed = signal<string[]>([]);
  protected readonly state = signal<('ok' | 'bad' | undefined)[]>([]);
  protected readonly fails = signal<number[]>([]);
  protected readonly hint = signal<number | null>(null);
  protected readonly own = signal('');
  private readonly firstTry = new Set<number>();

  protected type(i: number, value: string): void {
    this.typed.update((a) => Object.assign([...a], { [i]: value }));
  }

  protected check(i: number): void {
    const ex = this.slide().exercises[i];
    const ok = ex.answers.some((a) => norm(a) === norm(this.typed()[i] ?? ''));
    const fails = this.fails()[i] ?? 0;
    if (ok && !fails) this.firstTry.add(i);
    this.state.update((a) => Object.assign([...a], { [i]: ok ? 'ok' : 'bad' }));
    if (!ok) this.fails.update((a) => Object.assign([...a], { [i]: fails + 1 }));
    else this.ctx.play({ en: ex.answers[0] });
    this.report();
  }

  protected reveal(i: number): void {
    this.type(i, this.slide().exercises[i].answers[0]);
    this.state.update((a) => Object.assign([...a], { [i]: 'ok' }));
    this.report();
  }

  private report(): void {
    const total = this.slide().exercises.length;
    if (this.state().filter((s) => s === 'ok').length === total) this.ctx.score(this.index(), this.firstTry.size, total);
  }
}

/** Reading ("Who's who", "Career corner"): read and listen, check, then discuss. */
@Component({
  selector: 'app-slide-reading',
  imports: [LineText, SayButton, SpeakBox, AudioPlayer],
  template: `
    @let s = slide();
    @let t = ctx.t();
    <div class="ls-tabs" role="tablist">
      @for (tab of tabs; track tab.id) {
        <button type="button" role="tab" [attr.aria-selected]="step() === tab.id" [class.on]="step() === tab.id" (click)="step.set(tab.id)">
          {{ tab.icon }} {{ t[tab.label] }}
          @if (tab.id === 'check' && checked()) {
            <span class="ls-tab-badge">{{ right() }}/{{ s.checks.length }}</span>
          }
        </button>
      }
    </div>
    @switch (step()) {
      @case ('read') {
        <div class="ls-two">
          <div>
            <app-audio-player [src]="ctx.url(s.text.audio!)" [text]="s.text.en" (word)="spoken.set($event)" />
            <p class="ls-reading" lang="en">
              @for (w of words(); track $index) {
                <span [class.spoken]="$index === spoken()" [class.key]="isKey($index)">{{ w }} </span>
              }
            </p>
            @if (ctx.tr() && s.text.es) {
              <p class="ls-tr">{{ s.text.es }}</p>
            }
            <div class="ls-glossary">
              <span class="ls-label">{{ t.glossary }}:</span>
              @for (g of s.glossary; track g.w) {
                <span class="ls-gloss" tabindex="0" lang="en">{{ g.w }}<span class="ls-gloss-tip">{{ g.es }}</span></span>
              }
            </div>
          </div>
          <img class="ls-art" [src]="ctx.url('lessons/' + lessonId() + '/' + s.art)" alt="" />
        </div>
      }
      @case ('check') {
        <ul class="ls-checks">
          @for (c of s.checks; track $index; let i = $index) {
            <li>
              <app-line [line]="c.q" />
              <div class="ls-tf">
                @for (v of [true, false]; track v) {
                  <button
                    type="button"
                    class="ls-option small"
                    [class.right]="answers()[i] !== undefined && v === c.answer"
                    [class.wrong]="answers()[i] === v && v !== c.answer"
                    [disabled]="answers()[i] !== undefined"
                    (click)="answer(i, v)"
                  >
                    {{ v ? t.trueLabel : t.falseLabel }}
                  </button>
                }
              </div>
            </li>
          }
        </ul>
      }
      @case ('discuss') {
        <ol class="ls-prompts">
          @for (d of s.discuss; track $index) {
            <li [class.open]="open() === $index">
              <div class="ls-prompt-head">
                <app-say [line]="d" />
                <button type="button" class="ls-prompt-text" (click)="open.set(open() === $index ? null : $index)">
                  <app-line [line]="d" />
                </button>
              </div>
              @if (open() === $index) {
                <app-speak />
              }
            </li>
          }
        </ol>
      }
    }
  `,
})
export class ReadingSlideView {
  readonly slide = input.required<ReadingSlide>();
  readonly lessonId = input.required<string>();
  readonly index = input.required<number>();
  protected readonly ctx = inject(LessonContext);
  protected readonly tabs = [
    { id: 'read', icon: '📖', label: 'readListen' },
    { id: 'check', icon: '✅', label: 'comprehension' },
    { id: 'discuss', icon: '💬', label: 'discuss' },
  ] as const;
  protected readonly step = signal<'read' | 'check' | 'discuss'>('read');
  protected readonly spoken = signal(-1);
  protected readonly answers = signal<(boolean | undefined)[]>([]);
  protected readonly open = signal<number | null>(0);
  protected readonly words = computed(() => this.slide().text.en.split(/\s+/));
  protected readonly checked = computed(() => this.slide().checks.every((_, i) => this.answers()[i] !== undefined));
  protected readonly right = computed(() => this.slide().checks.filter((c, i) => this.answers()[i] === c.answer).length);
  /** Word indexes that belong to a glossary entry (highlighted in the text). */
  private readonly keyWords = computed(() => {
    const keys = new Set(this.slide().glossary.flatMap((g) => g.w.toLowerCase().split(' ')));
    return new Set(this.words().map((w, i) => (keys.has(w.toLowerCase().replace(/[^a-z-]/g, '')) ? i : -1)).filter((i) => i >= 0));
  });

  protected isKey(i: number): boolean {
    return this.keyWords().has(i);
  }

  protected answer(i: number, v: boolean): void {
    this.answers.update((a) => Object.assign([...a], { [i]: v }));
    if (this.checked()) this.ctx.score(this.index(), this.right(), this.slide().checks.length);
  }
}

/** Listening: an existing audio of the topic, questions and the transcript. */
@Component({
  selector: 'app-slide-listening',
  imports: [AudioPlayer, LineText],
  template: `
    @let s = slide();
    @let t = ctx.t();
    <div class="ls-two listen">
      <div>
        <app-audio-player [src]="ctx.url(s.audio.audio!)" [text]="s.audio.en" (word)="spoken.set($event)" />
        <ol class="ls-mc">
          @for (q of s.questions; track $index; let qi = $index) {
            <li>
              <p class="ls-prompt"><app-line [line]="q.q" /></p>
              <div class="ls-options row">
                @for (o of q.options; track $index; let oi = $index) {
                  <button
                    type="button"
                    class="ls-option small"
                    [class.right]="answers()[qi] !== undefined && oi === q.answer"
                    [class.wrong]="answers()[qi] === oi && oi !== q.answer"
                    [disabled]="answers()[qi] !== undefined"
                    (click)="answer(qi, oi)"
                  >
                    <app-line [line]="o" />
                  </button>
                }
              </div>
            </li>
          }
        </ol>
        <button type="button" class="ls-link" (click)="showText.set(!showText())">
          📝 {{ showText() ? t.hideTranscript : t.showTranscript }}
        </button>
        @if (showText()) {
          <p class="ls-transcript" lang="en">
            @for (w of words(); track $index) {
              <span [class.spoken]="$index === spoken()">{{ w }} </span>
            }
          </p>
          @if (ctx.tr() && s.audio.es) {
            <p class="ls-tr">{{ s.audio.es }}</p>
          }
        }
      </div>
      <img class="ls-art" [src]="ctx.url('lessons/' + lessonId() + '/' + s.art)" alt="" />
    </div>
  `,
})
export class ListeningSlideView {
  readonly slide = input.required<ListeningSlide>();
  readonly lessonId = input.required<string>();
  readonly index = input.required<number>();
  protected readonly ctx = inject(LessonContext);
  protected readonly spoken = signal(-1);
  protected readonly showText = signal(false);
  protected readonly answers = signal<(number | undefined)[]>([]);
  protected readonly words = computed(() => this.slide().audio.en.split(/\s+/));

  protected answer(qi: number, oi: number): void {
    this.answers.update((a) => Object.assign([...a], { [qi]: oi }));
    const qs = this.slide().questions;
    if (qs.every((_, i) => this.answers()[i] !== undefined)) {
      this.ctx.score(this.index(), qs.filter((q, i) => this.answers()[i] === q.answer).length, qs.length);
    }
  }
}

/** Mini project: write a short message with a live checklist and a model answer. */
@Component({
  selector: 'app-slide-project',
  imports: [LineText, SayButton, AudioPlayer],
  template: `
    @let s = slide();
    @let t = ctx.t();
    <div class="ls-two wide-left">
      <div>
        <p class="ls-situation"><app-line [line]="s.situation" /></p>
        <div class="ls-guide">
          @for (g of s.guide; track $index) {
            <span class="ls-guide-q"><app-line [line]="g" /></span>
          }
        </div>
        <label class="ls-label" for="ls-message">{{ t.yourMessage }}</label>
        <textarea id="ls-message" class="ls-textarea" lang="en" rows="4" [placeholder]="t.typeHere" [value]="text()" (input)="write($any($event.target).value)"></textarea>
        <div class="ls-meter-row">
          <span [class.ok]="count() >= s.minWords">{{ count() }} {{ t.words }} ({{ t.minWords }} {{ s.minWords }})</span>
        </div>
        <ul class="ls-checklist">
          @for (c of s.checklist; track $index) {
            <li [class.ok]="met()[$index]">{{ met()[$index] ? '✓' : '○' }} <app-line [line]="c.label" /></li>
          }
        </ul>
      </div>
      <div>
        <p class="ls-label">{{ t.usefulPhrases }}</p>
        <ul class="ls-examples">
          @for (p of s.phrases; track $index) {
            <li><app-say [line]="p" /> <app-line [line]="p" /></li>
          }
        </ul>
        <button type="button" class="ls-link" (click)="showModel.set(!showModel())">
          💡 {{ showModel() ? t.hideModel : t.showModel }}
        </button>
        @if (showModel()) {
          <app-audio-player [src]="ctx.url(s.model.audio!)" [text]="s.model.en" (word)="spoken.set($event)" />
          <p class="ls-transcript" lang="en">
            @for (w of modelWords(); track $index) {
              <span [class.spoken]="$index === spoken()">{{ w }} </span>
            }
          </p>
        }
      </div>
    </div>
  `,
})
export class ProjectSlideView {
  readonly slide = input.required<ProjectSlide>();
  readonly index = input.required<number>();
  protected readonly ctx = inject(LessonContext);
  protected readonly text = signal('');
  protected readonly showModel = signal(false);
  protected readonly spoken = signal(-1);
  protected readonly count = computed(() => this.text().split(/\s+/).filter(Boolean).length);
  protected readonly met = computed(() => {
    const lower = this.text().toLowerCase();
    return this.slide().checklist.map((c) => c.keywords.some((k) => lower.includes(k)));
  });
  protected readonly modelWords = computed(() => this.slide().model.en.split(/\s+/));

  protected write(value: string): void {
    this.text.set(value);
    if (this.count() >= this.slide().minWords) {
      this.ctx.score(this.index(), this.met().filter(Boolean).length, this.slide().checklist.length);
    }
  }
}
