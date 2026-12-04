import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { LanguageService } from '../../core/language.service';
import { GameOver } from '../games/game-over';
import { sample } from '../games/game-utils';
import { PracticeProgressService } from '../practice-progress.service';
import { PracticeFix, PracticeGuided } from '../practice.models';
import { SpeakingResult, normalize, scoreSpeaking } from '../scoring';

type Mode = 'menu' | 'fix' | 'guided-list' | 'guided';

const FIX_ROUNDS = 8;
const DRAFTS_KEY = 'ddg.writing.v1';

/**
 * Writing practice:
 *  - Fix the sentence: rewrite a sentence that has a typical mistake.
 *  - Guided writing: write a real work message with a checklist and compare it with a model.
 */
@Component({
  selector: 'app-writing',
  imports: [GameOver],
  template: `
    @let t = i18n.t();
    @let es = i18n.lang() === 'es';
    @switch (mode()) {
      @case ('menu') {
        <div class="game-grid">
          <button type="button" class="game-card" style="--g: #f778ba" [disabled]="!fixes().length" (click)="startFix()">
            <span class="game-icon" aria-hidden="true">🩹</span>
            <strong>{{ t.wFixTitle }}</strong>
            <span class="muted small">{{ t.wFixDesc }}</span>
            <span class="badge">{{ fixes().length }} {{ t.exercises }}</span>
            <span class="game-play">{{ fixes().length ? t.playGame + ' →' : t.wNoContent }}</span>
          </button>
          <button type="button" class="game-card" style="--g: #56b6f0" [disabled]="!guided().length" (click)="mode.set('guided-list')">
            <span class="game-icon" aria-hidden="true">📝</span>
            <strong>{{ t.wGuidedTitle }}</strong>
            <span class="muted small">{{ t.wGuidedDesc }}</span>
            <span class="badge">{{ guided().length }} {{ t.exercises }}</span>
            <span class="game-play">{{ guided().length ? t.playGame + ' →' : t.wNoContent }}</span>
          </button>
        </div>
      }

      @case ('fix') {
        <div class="game-shell">
          <button class="btn game-back" type="button" (click)="mode.set('menu')">{{ t.wBack }}</button>
          @if (fixDone()) {
            <app-game-over
              [score]="fixCorrect() + '/' + fixRounds().length"
              [xp]="fixXp()"
              [best]="progress.best('writing-fix')"
              (again)="startFix()"
              (back)="mode.set('menu')"
            />
          } @else if (fixItem(); as item) {
            <div class="game-head">
              <span>{{ t.round }} {{ fixIndex() + 1 }}/{{ fixRounds().length }}</span>
              <span>⭐ +{{ fixXp() }} XP</span>
              <span>{{ item.topicTitle }}</span>
            </div>
            <p class="muted small">{{ t.wWrong }}</p>
            <p class="fix-wrong" lang="en">{{ item.wrong }}</p>

            @if (fixResult(); as r) {
              <div class="game-feedback" [class.ok]="fixOk()">
                <strong>{{ fixOk() ? t.correctShort : t.wrongShort }}</strong>
                @if (!fixOk()) {
                  <span>{{ t.wCorrectVersion }}</span>
                  <p class="fix-answer" lang="en">
                    @for (w of r.words; track $index) {
                      <span [class]="'w ' + w.status">{{ w.text }}</span>{{ ' ' }}
                    }
                  </p>
                }
                <span><strong>{{ t.wWhy }}</strong> {{ es ? (item.explanationEs ?? item.explanation) : item.explanation }}</span>
              </div>
              <div class="actions">
                <button class="btn primary" type="button" (click)="nextFix()">{{ t.nextPhrase }}</button>
              </div>
            } @else {
              <textarea
                class="game-input"
                rows="2"
                lang="en"
                spellcheck="false"
                [placeholder]="t.wYourVersion"
                [value]="fixText()"
                (input)="fixText.set($any($event.target).value)"
                (keydown.enter)="$event.preventDefault(); checkFix()"
              ></textarea>
              <div class="actions">
                <button class="btn primary" type="button" [disabled]="!fixText().trim()" (click)="checkFix()">
                  {{ t.check }}
                </button>
              </div>
            }
          }
        </div>
      }

      @case ('guided-list') {
        <div class="game-shell">
          <button class="btn game-back" type="button" (click)="mode.set('menu')">{{ t.wBack }}</button>
          <div class="prompt-list">
            @for (p of guided(); track p.id) {
              <button type="button" class="prompt-card" (click)="openPrompt(p)">
                <strong>{{ es ? (p.titleEs ?? p.title) : p.title }}</strong>
                <span class="muted small">{{ p.topicTitle }} · {{ t.wMinWords }} {{ p.minWords }} {{ t.wWords }}</span>
                @if (drafts()[p.id]) {
                  <span class="badge warning">✎ {{ wordCount(drafts()[p.id]) }} {{ t.wWords }}</span>
                }
              </button>
            }
          </div>
        </div>
      }

      @case ('guided') {
        @if (prompt(); as p) {
          <div class="game-shell">
            <button class="btn game-back" type="button" (click)="mode.set('guided-list')">{{ t.wBack }}</button>
            <h3 class="speak-title">{{ es ? (p.titleEs ?? p.title) : p.title }}</h3>
            <div class="situation">
              <strong>{{ t.wSituation }}</strong>
              <p>{{ es ? (p.situationEs ?? p.situation) : p.situation }}</p>
            </div>

            <div class="checklist">
              <strong>{{ t.wChecklist }}</strong>
              @for (item of p.checklist; track $index) {
                <span class="check-item" [class.done]="checks()[$index]">
                  {{ checks()[$index] ? '✅' : '⬜' }} {{ es ? (item.labelEs ?? item.label) : item.label }}
                </span>
              }
            </div>

            <textarea
              class="game-input writing-area"
              rows="8"
              lang="en"
              spellcheck="true"
              [value]="draft()"
              (input)="updateDraft($any($event.target).value)"
            ></textarea>
            <div class="writing-meta">
              <span [class.ok-text]="words() >= p.minWords">{{ words() }} / {{ p.minWords }} {{ t.wWords }}</span>
              <span class="muted small">💾 {{ t.wDraftSaved }}</span>
            </div>

            @if (showModel()) {
              <div class="game-feedback ok">
                <strong>{{ t.wModel }}</strong>
                @for (para of p.model.split('\\n\\n'); track $index) {
                  <p lang="en">{{ para }}</p>
                }
              </div>
              <p class="muted">{{ t.wDone }} @if (guidedXp()) { (+{{ guidedXp() }} XP) }</p>
            } @else {
              <div class="actions">
                <button class="btn primary" type="button" [disabled]="words() < p.minWords" (click)="compare()">
                  {{ t.wCompare }}
                </button>
              </div>
            }
          </div>
        }
      }
    }
  `,
})
export class WritingPractice {
  readonly fixes = input.required<PracticeFix[]>();
  readonly guided = input.required<PracticeGuided[]>();

  protected readonly i18n = inject(LanguageService);
  protected readonly progress = inject(PracticeProgressService);

  protected readonly mode = signal<Mode>('menu');

  // ---------- Fix the sentence ----------
  protected readonly fixRounds = signal<PracticeFix[]>([]);
  protected readonly fixIndex = signal(0);
  protected readonly fixText = signal('');
  protected readonly fixResult = signal<SpeakingResult | null>(null);
  protected readonly fixOk = signal(false);
  protected readonly fixCorrect = signal(0);
  protected readonly fixXp = signal(0);
  protected readonly fixDone = signal(false);
  protected readonly fixItem = computed(() => this.fixRounds()[this.fixIndex()]);

  // ---------- Guided writing ----------
  protected readonly prompt = signal<PracticeGuided | null>(null);
  protected readonly drafts = signal<Record<string, string>>(this.loadDrafts());
  protected readonly showModel = signal(false);
  protected readonly guidedXp = signal(0);
  protected readonly draft = computed(() => this.drafts()[this.prompt()?.id ?? ''] ?? '');
  protected readonly words = computed(() => this.wordCount(this.draft()));
  /** Checklist items ticked automatically when the text contains one of their keywords. */
  protected readonly checks = computed(() => {
    const text = ` ${this.draft().toLowerCase()} `;
    return (this.prompt()?.checklist ?? []).map((item) => item.keywords.some((k) => text.includes(k.toLowerCase())));
  });

  constructor() {
    // A new topic filter or language → back to the menu
    effect(() => {
      this.fixes();
      this.guided();
      untracked(() => this.mode.set('menu'));
    });
  }

  protected startFix(): void {
    this.fixRounds.set(sample(this.fixes(), FIX_ROUNDS));
    this.fixIndex.set(0);
    this.fixCorrect.set(0);
    this.fixXp.set(0);
    this.fixDone.set(false);
    this.resetFixRound();
    this.mode.set('fix');
  }

  protected checkFix(): void {
    const item = this.fixItem();
    const typed = this.fixText().trim();
    if (!item || !typed || this.fixResult()) return;
    const answer = normalize(typed).join(' ');
    const ok = item.correct.some((c) => normalize(c).join(' ') === answer);
    this.fixOk.set(ok);
    this.fixResult.set(scoreSpeaking(item.correct[0], typed));
    if (ok) {
      this.fixCorrect.update((c) => c + 1);
      this.fixXp.update((x) => x + 10);
      this.progress.addXp(10);
    }
  }

  protected nextFix(): void {
    if (this.fixIndex() + 1 >= this.fixRounds().length) {
      this.fixDone.set(true);
      this.progress.saveBest('writing-fix', this.fixCorrect());
      return;
    }
    this.fixIndex.update((i) => i + 1);
    this.resetFixRound();
  }

  protected openPrompt(p: PracticeGuided): void {
    this.prompt.set(p);
    this.showModel.set(false);
    this.guidedXp.set(0);
    this.mode.set('guided');
  }

  protected updateDraft(text: string): void {
    const id = this.prompt()?.id;
    if (!id) return;
    this.drafts.update((d) => ({ ...d, [id]: text }));
    try {
      localStorage.setItem(DRAFTS_KEY, JSON.stringify(this.drafts()));
    } catch {
      // storage unavailable
    }
  }

  protected compare(): void {
    const met = this.checks().filter(Boolean).length;
    const gain = 10 + met * 5;
    this.guidedXp.set(gain);
    this.progress.addXp(gain);
    this.showModel.set(true);
  }

  protected wordCount(text: string): number {
    return text.trim() ? text.trim().split(/\s+/).length : 0;
  }

  private resetFixRound(): void {
    this.fixText.set('');
    this.fixResult.set(null);
    this.fixOk.set(false);
  }

  private loadDrafts(): Record<string, string> {
    try {
      return JSON.parse(localStorage.getItem(DRAFTS_KEY) ?? '{}');
    } catch {
      return {};
    }
  }
}
