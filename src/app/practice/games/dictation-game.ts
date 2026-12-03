import { Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LanguageService } from '../../core/language.service';
import { PracticeProgressService } from '../practice-progress.service';
import { PracticePhrase } from '../practice.models';
import { SpeakingResult, scoreSpeaking } from '../scoring';
import { GameOver } from './game-over';
import { playPhrase, sample, stopPhrase } from './game-utils';

const ROUNDS = 5;

/** Dictation: listen to a phrase and type it. Scored word by word. */
@Component({
  selector: 'app-dictation-game',
  imports: [GameOver, FormsModule],
  template: `
    @let t = i18n.t();
    @if (finished()) {
      <app-game-over
        [score]="average() + '%'"
        [scoreLabel]="t.accuracy"
        [xp]="xp()"
        [best]="progress.best('dictation')"
        (again)="start()"
        (back)="back.emit()"
      />
    } @else if (phrase(); as p) {
      <div class="game-head">
        <span>{{ t.round }} {{ index() + 1 }}/{{ rounds().length }}</span>
        <span>⭐ +{{ xp() }} XP</span>
      </div>

      <div class="speak-controls">
        <button class="btn primary" type="button" (click)="listen(false)">🔊 {{ t.listenModel }}</button>
        <button class="btn" type="button" (click)="listen(true)">🐢 {{ t.slow }}</button>
        @if (!result()) {
          <button class="btn" type="button" (click)="showHint.set(true)">💡 {{ t.hint }}</button>
        }
      </div>

      @if (showHint() && !result()) {
        <p class="game-hint" lang="en">{{ hint() }}</p>
      }

      @if (result(); as r) {
        <p class="speak-phrase" lang="en">
          @for (w of r.words; track $index) {
            <span [class]="'w ' + w.status">{{ w.text }}</span>{{ ' ' }}
          }
        </p>
        <div class="game-feedback" [class.ok]="r.score >= 90">
          <strong>{{ r.score }}% · {{ r.score >= 90 ? t.correctShort : t.wrongShort }}</strong>
          <span>{{ t.meaningLbl }} {{ p.es }}</span>
        </div>
        <div class="actions">
          <button class="btn primary" type="button" (click)="next()">{{ t.nextPhrase }}</button>
        </div>
      } @else {
        <textarea
          class="game-input"
          rows="2"
          lang="en"
          spellcheck="false"
          [placeholder]="t.typeHere"
          [(ngModel)]="typed"
          (keydown.enter)="$event.preventDefault(); check()"
        ></textarea>
        <div class="actions">
          <button class="btn primary" type="button" [disabled]="!typed.trim()" (click)="check()">
            {{ t.check }}
          </button>
        </div>
      }
    }
  `,
})
export class DictationGame {
  readonly phrases = input.required<PracticePhrase[]>();
  readonly back = output<void>();

  protected readonly i18n = inject(LanguageService);
  protected readonly progress = inject(PracticeProgressService);

  protected readonly rounds = signal<PracticePhrase[]>([]);
  protected readonly index = signal(0);
  protected readonly result = signal<SpeakingResult | null>(null);
  protected readonly showHint = signal(false);
  protected readonly scores = signal<number[]>([]);
  protected readonly xp = signal(0);
  protected readonly finished = signal(false);
  protected typed = '';

  protected readonly phrase = computed(() => this.rounds()[this.index()]);
  protected readonly average = computed(() => {
    const s = this.scores();
    return s.length ? Math.round(s.reduce((a, b) => a + b, 0) / s.length) : 0;
  });
  /** "I f_____ the v________" style hint: first letter of each word. */
  protected readonly hint = computed(() =>
    (this.phrase()?.en ?? '')
      .split(' ')
      .map((w) => w.replace(/[A-Za-z]/g, (ch, i) => (i === 0 ? ch : '_')))
      .join(' '),
  );

  constructor() {
    effect(() => {
      this.phrases();
      untracked(() => this.start());
    });
    inject(DestroyRef).onDestroy(() => stopPhrase());
  }

  start(): void {
    const withAudio = this.phrases().filter((p) => p.audioUrl);
    this.rounds.set(sample(withAudio.length ? withAudio : this.phrases(), ROUNDS));
    this.index.set(0);
    this.scores.set([]);
    this.xp.set(0);
    this.finished.set(false);
    this.resetRound();
  }

  protected listen(slow: boolean): void {
    const p = this.phrase();
    if (p) playPhrase(p.en, p.audioUrl, slow);
  }

  protected check(): void {
    const p = this.phrase();
    if (!p || !this.typed.trim() || this.result()) return;
    const result = scoreSpeaking(p.en, this.typed);
    this.result.set(result);
    this.scores.update((s) => [...s, result.score]);
    const gain = Math.round(result.score / 10);
    this.xp.update((x) => x + gain);
    this.progress.addXp(gain);
  }

  protected next(): void {
    stopPhrase();
    if (this.index() + 1 >= this.rounds().length) {
      this.finished.set(true);
      this.progress.saveBest('dictation', this.average());
      return;
    }
    this.index.update((i) => i + 1);
    this.resetRound();
  }

  private resetRound(): void {
    this.typed = '';
    this.result.set(null);
    this.showHint.set(false);
  }
}
