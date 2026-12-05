import { HttpClient } from '@angular/common/http';
import { Component, Injectable, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { LanguageService } from '../core/language.service';
import { LESSON_TEXTS } from './lesson-kit';
import { LessonCard, Line } from './lesson.models';

const STORAGE_KEY = 'ddg.lessons';

export interface LessonProgress {
  /** Best score in percent. */
  best: number;
  /** Last slide visited, to continue later. */
  slide: number;
  done: boolean;
}

/** Progress of the English lessons, saved in the browser. */
@Injectable({ providedIn: 'root' })
export class LessonProgressService {
  readonly all = signal<Record<string, LessonProgress>>(this.read());

  get(id: string): LessonProgress | undefined {
    return this.all()[id];
  }

  visit(id: string, slide: number): void {
    const prev = this.get(id);
    this.save(id, { best: prev?.best ?? 0, done: prev?.done ?? false, slide });
  }

  finish(id: string, pct: number): void {
    const prev = this.get(id);
    this.save(id, { best: Math.max(prev?.best ?? 0, pct), done: true, slide: 0 });
  }

  private save(id: string, value: LessonProgress): void {
    this.all.update((a) => ({ ...a, [id]: value }));
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.all()));
    } catch {
      /* storage unavailable: progress lives only in memory */
    }
  }

  private read(): Record<string, LessonProgress> {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    } catch {
      return {};
    }
  }
}

/** The list of lessons: one box per subject. */
@Component({
  selector: 'app-lessons',
  imports: [RouterLink],
  template: `
    @let t = texts();
    <section class="lessons-page">
      <p class="eyebrow">💬 English for Devs</p>
      <h1>{{ t.lessons }}</h1>
      <p class="lead">{{ t.lessonsIntro }}</p>
      <div class="lesson-grid">
        @for (l of lessons(); track l.id) {
          @let p = progress.get(l.id);
          @if (l.status === 'ready') {
            <a class="lesson-box" [routerLink]="['/lessons', l.id]" [style.--c]="l.color">
              <span class="lesson-box-icon" aria-hidden="true">{{ l.icon }}</span>
              <span class="lesson-box-title">{{ tx(l.title) }}</span>
              <span class="lesson-box-sub">{{ tx(l.subtitle) }}</span>
              <span class="lesson-box-meta">
                <span class="lesson-level">{{ l.level }}</span>
                {{ l.slides }} {{ t.slides }}
                @if (p?.done) {
                  <span class="lesson-best">🏆 {{ t.best }} {{ p!.best }}%</span>
                }
              </span>
              <span class="lesson-box-cta">{{ p && !p.done && p.slide > 0 ? t.resume : t.start }} →</span>
            </a>
          } @else {
            <div class="lesson-box soon" [style.--c]="l.color">
              <span class="lesson-box-icon" aria-hidden="true">{{ l.icon }}</span>
              <span class="lesson-box-title">{{ tx(l.title) }}</span>
              <span class="lesson-box-sub">{{ tx(l.subtitle) }}</span>
              <span class="lesson-box-meta"><span class="lesson-level">{{ l.level }}</span> {{ t.soon }}</span>
            </div>
          }
        }
      </div>
    </section>
  `,
})
export class LessonsPage {
  private readonly i18n = inject(LanguageService);
  protected readonly progress = inject(LessonProgressService);
  protected readonly texts = computed(() => LESSON_TEXTS[this.i18n.lang()]);
  protected readonly lessons = toSignal(
    inject(HttpClient)
      .get<{ lessons: LessonCard[] }>('content/lessons/catalog.json')
      .pipe(
        map((c) => c.lessons),
        catchError(() => of([] as LessonCard[])),
      ),
    { initialValue: [] as LessonCard[] },
  );

  protected tx(line: Line): string {
    return this.i18n.lang() === 'es' && line.es ? line.es : line.en;
  }
}
