import { DecimalPipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { catchError, combineLatest, map, of, switchMap, tap } from 'rxjs';
import { ContentService } from '../../core/content.service';
import { LanguageService } from '../../core/language.service';
import { Quiz } from '../../core/models';
import { ProgressService } from '../../core/progress.service';

type QuizState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; quiz: Quiz; translated: boolean };

interface Grade {
  label: string;
  message: string;
  tone: 'success' | 'warning' | 'danger';
}

@Component({
  selector: 'app-quiz',
  imports: [RouterLink, DecimalPipe],
  templateUrl: './quiz.html',
})
export class QuizPage {
  readonly section = input.required<string>();
  readonly topic = input.required<string>();

  protected readonly content = inject(ContentService);
  protected readonly i18n = inject(LanguageService);
  private readonly progress = inject(ProgressService);
  private readonly title = inject(Title);

  protected readonly letters = ['A', 'B', 'C', 'D', 'E', 'F'];

  /** Selected option index per question id (kept when switching language). */
  protected readonly answers = signal<Record<number, number>>({});
  protected readonly submitted = signal(false);

  protected readonly meta = computed(() => this.content.findTopic(this.section(), this.topic()));

  protected readonly state = toSignal(
    combineLatest([
      // A new topic resets the quiz; a language change keeps the answers.
      combineLatest([toObservable(this.section), toObservable(this.topic)]).pipe(
        tap(() => this.reset()),
      ),
      toObservable(this.i18n.lang),
    ]).pipe(
      switchMap(([[section, topic], lang]) =>
        this.content.getQuiz(section, topic, lang).pipe(
          map(({ data, translated }): QuizState => ({ status: 'ready', quiz: data, translated })),
          catchError(() => of<QuizState>({ status: 'error' })),
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as QuizState },
  );

  protected readonly quiz = computed(() => {
    const s = this.state();
    return s.status === 'ready' ? s.quiz : null;
  });

  protected readonly translated = computed(() => {
    const s = this.state();
    return s.status !== 'ready' || s.translated;
  });

  protected readonly total = computed(() => this.quiz()?.questions.length ?? 0);
  protected readonly answeredCount = computed(() => Object.keys(this.answers()).length);
  protected readonly allAnswered = computed(
    () => this.total() > 0 && this.answeredCount() === this.total(),
  );

  protected readonly score = computed(() => {
    const quiz = this.quiz();
    if (!quiz) return 0;
    const answers = this.answers();
    return quiz.questions.filter((q) => answers[q.id] === q.answer).length;
  });

  protected readonly grade = computed<Grade>(() => {
    const t = this.i18n.t();
    const ratio = this.total() ? this.score() / this.total() : 0;
    if (ratio >= 0.9) return { label: t.gradeExcellent, message: t.gradeExcellentMsg, tone: 'success' };
    if (ratio >= 0.7) return { label: t.gradeGood, message: t.gradeGoodMsg, tone: 'success' };
    if (ratio >= 0.5) return { label: t.gradeFair, message: t.gradeFairMsg, tone: 'warning' };
    return { label: t.gradeLow, message: t.gradeLowMsg, tone: 'danger' };
  });

  protected readonly previous = computed(() => this.progress.get(this.section(), this.topic()));

  constructor() {
    effect(() => {
      const m = this.meta();
      if (m) this.title.setTitle(`Quiz: ${this.content.text(m.topic, 'title')} · Daily Dev Guides`);
    });
  }

  protected select(questionId: number, option: number): void {
    if (this.submitted()) return;
    this.answers.update((a) => ({ ...a, [questionId]: option }));
  }

  protected submit(): void {
    if (!this.allAnswered()) return;
    this.submitted.set(true);
    this.progress.save(this.section(), this.topic(), {
      score: this.score(),
      total: this.total(),
      date: new Date().toISOString(),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected reset(): void {
    this.answers.set({});
    this.submitted.set(false);
  }

  protected retry(): void {
    this.reset();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
