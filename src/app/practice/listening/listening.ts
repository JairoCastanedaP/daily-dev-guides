import { Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { LanguageService } from '../../core/language.service';
import { AudioPlayer } from '../audio/audio-player';
import { splitWords } from '../audio/word-timing';
import { GameOver } from '../games/game-over';
import { playPhrase, sample, shuffle, stopPhrase } from '../games/game-utils';
import { PracticeProgressService } from '../practice-progress.service';
import { PracticeListening, PracticePhrase } from '../practice.models';

type Mode = 'menu' | 'list' | 'comprehension' | 'heard';

const HEARD_ROUNDS = 8;
const XP_PER_ANSWER = 5;

interface HeardRound {
  phrase: PracticePhrase;
  options: PracticePhrase[];
}

/**
 * Listening practice:
 *  - Comprehension: listen to a text (no transcript) and answer questions about it.
 *  - Which phrase did you hear?: listen and pick the phrase among similar ones.
 */
@Component({
  selector: 'app-listening',
  imports: [GameOver, AudioPlayer],
  template: `
    @let t = i18n.t();
    @let es = i18n.lang() === 'es';
    @switch (mode()) {
      @case ('menu') {
        <div class="game-grid">
          <button type="button" class="game-card" style="--g: #a371f7" [disabled]="!items().length" (click)="mode.set('list')">
            <span class="game-icon" aria-hidden="true">🎧</span>
            <strong>{{ t.lCompTitle }}</strong>
            <span class="muted small">{{ t.lCompDesc }}</span>
            <span class="badge">{{ items().length }} {{ t.exercises }}</span>
            <span class="game-play">{{ items().length ? t.playGame + ' →' : t.wNoContent }}</span>
          </button>
          <button type="button" class="game-card" style="--g: #3fb950" [disabled]="phrases().length < 4" (click)="startHeard()">
            <span class="game-icon" aria-hidden="true">👂</span>
            <strong>{{ t.lHeardTitle }}</strong>
            <span class="muted small">{{ t.lHeardDesc }}</span>
            <span class="badge">{{ phrases().length }} {{ t.exercises }}</span>
            <span class="game-play">{{ phrases().length >= 4 ? t.playGame + ' →' : t.wNoContent }}</span>
          </button>
        </div>
      }

      @case ('list') {
        <div class="game-shell">
          <button class="btn game-back" type="button" (click)="mode.set('menu')">{{ t.wBack }}</button>
          <div class="prompt-list">
            @for (item of items(); track item.id) {
              <button type="button" class="prompt-card" (click)="openItem(item)">
                <strong>🎧 {{ item.title || t.lShortText + ' ' + shortIndex(item) }}</strong>
                <span class="muted small">
                  {{ item.topicTitle }} · {{ item.questions.length }} {{ t.lQuestions }}
                </span>
                @if (progress.best('listen-' + item.id) !== undefined) {
                  <span class="badge">🏆 {{ progress.best('listen-' + item.id) }}/{{ item.questions.length }}</span>
                }
              </button>
            }
          </div>
        </div>
      }

      @case ('comprehension') {
        @if (item(); as it) {
          <div class="game-shell">
            <button class="btn game-back" type="button" (click)="stop(); mode.set('list')">{{ t.wBack }}</button>
            <h3 class="speak-title">{{ it.title || t.lShortText + ' ' + shortIndex(it) }}</h3>
            <p class="muted small">{{ t.lCompHint }}</p>
            <app-audio-player [src]="it.audioUrl" [text]="it.en" (word)="spoken.set($event)" />

            <ol class="listen-questions">
              @for (q of it.questions; track $index; let qi = $index) {
                <li>
                  <p lang="en"><strong>{{ q.q }}</strong></p>
                  <div class="game-options">
                    @for (option of q.options; track $index; let oi = $index) {
                      <button
                        type="button"
                        class="game-option"
                        lang="en"
                        [class.selected]="!submitted() && answers()[qi] === oi"
                        [class.right]="submitted() && oi === q.answer"
                        [class.wrong]="submitted() && answers()[qi] === oi && oi !== q.answer"
                        [disabled]="submitted()"
                        (click)="choose(qi, oi)"
                      >
                        {{ option }}
                      </button>
                    }
                  </div>
                  @if (submitted() && q.explain) {
                    <p class="muted small" lang="en">💡 {{ q.explain }}</p>
                  }
                </li>
              }
            </ol>

            @if (submitted()) {
              <div class="game-feedback" [class.ok]="score() === it.questions.length">
                <strong>{{ score() }}/{{ it.questions.length }} · +{{ score() * xpPerAnswer }} XP</strong>
              </div>
              <button class="btn" type="button" (click)="showText.set(!showText())">
                📄 {{ showText() ? t.lHideText : t.lShowText }}
              </button>
              @if (showText()) {
                <div class="speak-text long">
                  @for (para of transcript(); track $index) {
                    <p lang="en">
                      @for (w of para; track w.i) {
                        <span [class.w-now]="w.i === spoken()">{{ w.text }}</span>{{ ' ' }}
                      }
                    </p>
                  }
                </div>
                <div class="situation">
                  <strong>{{ t.meaningLbl }}</strong>
                  @for (para of it.es.split('\\n\\n'); track $index) {
                    <p>{{ para }}</p>
                  }
                </div>
              }
              <div class="actions">
                <button class="btn primary" type="button" (click)="openItem(it)">{{ t.playAgain }}</button>
              </div>
            } @else {
              <div class="actions">
                <button class="btn primary" type="button" [disabled]="!allAnswered()" (click)="submit()">
                  {{ t.check }}
                </button>
              </div>
            }
          </div>
        }
      }

      @case ('heard') {
        <div class="game-shell">
          <button class="btn game-back" type="button" (click)="stop(); mode.set('menu')">{{ t.wBack }}</button>
          @if (heardDone()) {
            <app-game-over
              [score]="heardCorrect() + '/' + heardRounds().length"
              [xp]="heardCorrect() * xpPerAnswer"
              [best]="progress.best('listen-heard')"
              (again)="startHeard()"
              (back)="mode.set('menu')"
            />
          } @else if (heardRound(); as r) {
            <div class="game-head">
              <span>{{ t.round }} {{ heardIndex() + 1 }}/{{ heardRounds().length }}</span>
              <span>⭐ +{{ heardCorrect() * xpPerAnswer }} XP</span>
            </div>
            <div class="actions">
              <button class="btn primary" type="button" (click)="play(r.phrase.en, r.phrase.audioUrl)">▶ {{ t.lPlay }}</button>
              <button class="btn" type="button" (click)="play(r.phrase.en, r.phrase.audioUrl, true)">🐢 {{ t.lSlow }}</button>
            </div>
            <p class="muted small">{{ t.lWhichHeard }}</p>
            <div class="game-options">
              @for (option of r.options; track option.en) {
                <button
                  type="button"
                  class="game-option"
                  lang="en"
                  [class.right]="heardChoice() !== null && option === r.phrase"
                  [class.wrong]="heardChoice() === option && option !== r.phrase"
                  [disabled]="heardChoice() !== null"
                  (click)="chooseHeard(option)"
                >
                  {{ option.en }}
                </button>
              }
            </div>
            @if (heardChoice() !== null) {
              <div class="game-feedback" [class.ok]="heardChoice() === r.phrase">
                <strong>{{ heardChoice() === r.phrase ? t.correctShort : t.wrongShort }}</strong>
                <span lang="en">“{{ r.phrase.en }}”</span>
                @if (es) {
                  <span>{{ r.phrase.es }}</span>
                }
              </div>
              <div class="actions">
                <button class="btn primary" type="button" (click)="nextHeard()">{{ t.nextPhrase }}</button>
              </div>
            }
          }
        </div>
      }
    }
  `,
})
export class ListeningPractice {
  readonly items = input.required<PracticeListening[]>();
  readonly phrases = input.required<PracticePhrase[]>();

  protected readonly i18n = inject(LanguageService);
  protected readonly progress = inject(PracticeProgressService);
  protected readonly xpPerAnswer = XP_PER_ANSWER;

  protected readonly mode = signal<Mode>('menu');

  // ---------- Comprehension ----------
  protected readonly item = signal<PracticeListening | null>(null);
  protected readonly answers = signal<(number | null)[]>([]);
  protected readonly submitted = signal(false);
  protected readonly showText = signal(false);
  /** Word the player is saying (highlighted in the transcript). */
  protected readonly spoken = signal(-1);
  protected readonly transcript = computed(() => {
    const paras: { text: string; i: number }[][] = [];
    splitWords(this.item()?.en ?? '').forEach((w, i) => (paras[w.para] ??= []).push({ text: w.text, i }));
    return paras;
  });
  protected readonly score = computed(() => {
    const qs = this.item()?.questions ?? [];
    return this.answers().filter((a, i) => a === qs[i]?.answer).length;
  });
  protected readonly allAnswered = computed(() => this.answers().every((a) => a !== null));

  // ---------- Which phrase did you hear? ----------
  protected readonly heardRounds = signal<HeardRound[]>([]);
  protected readonly heardIndex = signal(0);
  protected readonly heardChoice = signal<PracticePhrase | null>(null);
  protected readonly heardCorrect = signal(0);
  protected readonly heardDone = signal(false);
  protected readonly heardRound = computed(() => this.heardRounds()[this.heardIndex()]);

  constructor() {
    effect(() => {
      this.items();
      this.phrases();
      untracked(() => {
        stopPhrase();
        this.mode.set('menu');
      });
    });
    inject(DestroyRef).onDestroy(() => stopPhrase());
  }

  /** Position of an untitled (short) text among the untitled texts of its topic. */
  protected shortIndex(item: PracticeListening): number {
    return this.items().filter((i) => i.topicId === item.topicId && !i.title).indexOf(item) + 1;
  }

  protected play(text: string, audioUrl?: string, slow = false): void {
    playPhrase(text, audioUrl, slow);
  }

  protected stop(): void {
    stopPhrase();
  }

  protected openItem(item: PracticeListening): void {
    stopPhrase();
    this.item.set(item);
    this.answers.set(item.questions.map(() => null));
    this.submitted.set(false);
    this.showText.set(false);
    this.mode.set('comprehension');
  }

  protected choose(question: number, option: number): void {
    this.answers.update((a) => a.map((v, i) => (i === question ? option : v)));
  }

  protected submit(): void {
    const item = this.item();
    if (!item || this.submitted()) return;
    this.submitted.set(true);
    this.progress.addXp(this.score() * XP_PER_ANSWER);
    this.progress.saveBest('listen-' + item.id, this.score());
  }

  protected startHeard(): void {
    const all = this.phrases();
    const rounds = sample(all, HEARD_ROUNDS).map((phrase) => ({
      phrase,
      options: shuffle([phrase, ...this.distractors(phrase, all)]),
    }));
    this.heardRounds.set(rounds);
    this.heardIndex.set(0);
    this.heardChoice.set(null);
    this.heardCorrect.set(0);
    this.heardDone.set(false);
    this.mode.set('heard');
    const first = rounds[0];
    if (first) playPhrase(first.phrase.en, first.phrase.audioUrl);
  }

  protected chooseHeard(option: PracticePhrase): void {
    if (this.heardChoice() !== null) return;
    this.heardChoice.set(option);
    if (option === this.heardRound()?.phrase) {
      this.heardCorrect.update((c) => c + 1);
      this.progress.addXp(XP_PER_ANSWER);
    }
  }

  protected nextHeard(): void {
    if (this.heardIndex() + 1 >= this.heardRounds().length) {
      this.heardDone.set(true);
      this.progress.saveBest('listen-heard', this.heardCorrect());
      return;
    }
    this.heardIndex.update((i) => i + 1);
    this.heardChoice.set(null);
    const r = this.heardRound();
    if (r) playPhrase(r.phrase.en, r.phrase.audioUrl);
  }

  /** Three other phrases, preferring the ones that share the most words (harder to tell apart). */
  private distractors(target: PracticePhrase, all: PracticePhrase[]): PracticePhrase[] {
    const words = new Set(target.en.toLowerCase().split(/\W+/).filter((w) => w.length > 2));
    const overlap = (p: PracticePhrase) =>
      p.en.toLowerCase().split(/\W+/).filter((w) => words.has(w)).length + Math.random();
    return all
      .filter((p) => p.en !== target.en)
      .sort((a, b) => overlap(b) - overlap(a))
      .slice(0, 3);
  }
}
