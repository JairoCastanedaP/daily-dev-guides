import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { catchError, combineLatest, map, of, switchMap, tap } from 'rxjs';
import { ContentService } from '../../core/content.service';
import { Quiz } from '../../core/models';
import { ProgressService } from '../../core/progress.service';

type QuizState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; quiz: Quiz };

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

  private readonly content = inject(ContentService);
  private readonly progress = inject(ProgressService);
  private readonly title = inject(Title);

  protected readonly letters = ['A', 'B', 'C', 'D', 'E', 'F'];

  /** Selected option index per question id. */
  protected readonly answers = signal<Record<number, number>>({});
  protected readonly submitted = signal(false);

  protected readonly meta = computed(() => this.content.findTopic(this.section(), this.topic()));

  protected readonly state = toSignal(
    combineLatest([toObservable(this.section), toObservable(this.topic)]).pipe(
      tap(() => this.reset()),
      switchMap(([section, topic]) =>
        this.content.getQuiz(section, topic).pipe(
          map((quiz): QuizState => ({ status: 'ready', quiz })),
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
    const ratio = this.total() ? this.score() / this.total() : 0;
    if (ratio >= 0.9)
      return { label: 'Excellent', message: 'You master this topic. Great job!', tone: 'success' };
    if (ratio >= 0.7)
      return {
        label: 'Good',
        message: 'Solid understanding. Review the explanations of the questions you missed.',
        tone: 'success',
      };
    if (ratio >= 0.5)
      return {
        label: 'Fair',
        message: 'You are getting there. Re-read the guide and try again tomorrow.',
        tone: 'warning',
      };
    return {
      label: 'Keep practicing',
      message: 'Read the guide again slowly, focusing on the examples, and retake the quiz.',
      tone: 'danger',
    };
  });

  protected readonly previous = computed(() => this.progress.get(this.section(), this.topic()));

  constructor() {
    toObservable(this.meta).subscribe((m) => {
      if (m) this.title.setTitle(`Quiz: ${m.topic.title} · Daily Dev Guides`);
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
