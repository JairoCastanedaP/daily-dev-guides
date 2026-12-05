import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, map, of, switchMap } from 'rxjs';
import { pauseAllPlayers } from '../practice/audio/audio-player';
import { LessonContext, LineText } from './lesson-kit';
import { Lesson } from './lesson.models';
import { LessonProgressService } from './lessons';
import { FillSlideView, MatchSlideView } from './slides/vocab-slides';
import { GrammarSlideView, ListeningSlideView, ProjectSlideView, ReadingSlideView } from './slides/skill-slides';
import { IdiomSlideView, IntroSlideView, WarmupSlideView, WrapupSlideView } from './slides/talk-slides';

type Loaded = { lesson: Lesson } | { error: true } | null;

/**
 * Plays a lesson one slide at a time, like a class: no page scroll, Back / Next buttons,
 * clickable progress dots and the ← → keys.
 */
@Component({
  selector: 'app-lesson-player',
  imports: [
    RouterLink,
    LineText,
    IntroSlideView,
    WarmupSlideView,
    MatchSlideView,
    FillSlideView,
    GrammarSlideView,
    IdiomSlideView,
    ReadingSlideView,
    ListeningSlideView,
    ProjectSlideView,
    WrapupSlideView,
  ],
  providers: [LessonContext],
  template: `
    @let t = ctx.t();
    @let data = loaded();
    @if (!data) {
      <p class="ls-loading">{{ t.loading }}</p>
    } @else if ('error' in data) {
      <div class="ls-loading">
        <p>{{ t.notFound }}</p>
        <a routerLink="/lessons" class="btn">← {{ t.allLessons }}</a>
      </div>
    } @else {
      @let lesson = data.lesson;
      <section class="lesson" [class.tr]="ctx.tr()">
        <header class="ls-top">
          <a routerLink="/lessons" class="ls-back" [title]="t.allLessons">←</a>
          <div class="ls-top-title">
            <strong lang="en">{{ lesson.title.en }}</strong>
            <span>{{ t.slide }} {{ index() + 1 }} {{ t.of }} {{ lesson.slides.length }}</span>
          </div>
          <label class="ls-toggle">
            <input type="checkbox" [checked]="ctx.tr()" (change)="ctx.tr.set(!ctx.tr())" />
            <span>{{ t.translation }}</span>
          </label>
        </header>
        <nav class="ls-dots" aria-label="Slides">
          @for (sl of lesson.slides; track $index) {
            <button
              type="button"
              class="ls-dot"
              [class.on]="$index === index()"
              [class.seen]="$index < index()"
              [class.scored]="ctx.scores()[$index]"
              [attr.aria-label]="t.slide + ' ' + ($index + 1) + ': ' + sl.kicker.en"
              [title]="sl.kicker.en"
              (click)="go($index)"
            ></button>
          }
        </nav>

        <article [class]="'ls-card from-' + direction()">
          @for (sl of lesson.slides; track $index; let i = $index) {
            <div class="ls-card-inner" [class.active]="i === index()" [attr.data-type]="sl.type" [attr.aria-hidden]="i !== index()">
              <header class="ls-head">
                <h2 class="ls-kicker" lang="en">{{ sl.kicker.en }}
                  @if (ctx.tr() && sl.kicker.es && sl.kicker.es !== sl.kicker.en) {
                    <small class="ls-tr inline">· {{ sl.kicker.es }}</small>
                  }
                </h2>
                @if (sl.instruction) {
                  <p class="ls-instruction"><app-line [line]="sl.instruction" /></p>
                }
              </header>
              <div class="ls-body">
                @switch (sl.type) {
                  @case ('intro') { <app-slide-intro [slide]="$any(sl)" [lessonId]="lesson.id" /> }
                  @case ('warmup') { <app-slide-warmup [slide]="$any(sl)" [lessonId]="lesson.id" /> }
                  @case ('match') { <app-slide-match [slide]="$any(sl)" [index]="i" [active]="i === index()" /> }
                  @case ('fill') { <app-slide-fill [slide]="$any(sl)" [index]="i" /> }
                  @case ('grammar') { <app-slide-grammar [slide]="$any(sl)" [index]="i" /> }
                  @case ('idiom') { <app-slide-idiom [slide]="$any(sl)" [lessonId]="lesson.id" [index]="i" /> }
                  @case ('reading') { <app-slide-reading [slide]="$any(sl)" [lessonId]="lesson.id" [index]="i" /> }
                  @case ('listening') { <app-slide-listening [slide]="$any(sl)" [lessonId]="lesson.id" [index]="i" /> }
                  @case ('project') { <app-slide-project [slide]="$any(sl)" [index]="i" /> }
                  @case ('wrapup') { <app-slide-wrapup [slide]="$any(sl)" [lesson]="lesson" /> }
                }
              </div>
            </div>
          }
        </article>

        <footer class="ls-nav">
          <button type="button" class="ls-nav-btn" [disabled]="index() === 0" (click)="go(index() - 1)">◀ {{ t.back }}</button>
          <span class="ls-nav-info">{{ index() + 1 }} / {{ lesson.slides.length }} <small>{{ t.keys }}</small></span>
          @if (index() < lesson.slides.length - 1) {
            <button type="button" class="ls-nav-btn primary" (click)="go(index() + 1)">{{ t.next }} ▶</button>
          } @else {
            <span class="ls-nav-end">
              <button type="button" class="ls-nav-btn" (click)="restart()">↺ {{ t.again }}</button>
              <a routerLink="/lessons" class="ls-nav-btn primary">{{ t.finish }} ✓</a>
            </span>
          }
        </footer>
      </section>
    }
  `,
  host: { '(document:keydown)': 'onKey($event)' },
})
export class LessonPlayer {
  protected readonly ctx = inject(LessonContext);
  private readonly progress = inject(LessonProgressService);
  private readonly http = inject(HttpClient);

  protected readonly index = signal(0);
  protected readonly direction = signal<'next' | 'prev'>('next');

  protected readonly loaded = toSignal(
    inject(ActivatedRoute).paramMap.pipe(
      map((p) => p.get('id') ?? ''),
      switchMap((id) =>
        this.http.get<Lesson>(`content/lessons/${id}/lesson.json`).pipe(
          map((lesson): Loaded => ({ lesson })),
          catchError(() => of<Loaded>({ error: true })),
        ),
      ),
    ),
    { initialValue: null as Loaded },
  );

  private readonly lesson = computed(() => {
    const d = this.loaded();
    return d && 'lesson' in d ? d.lesson : null;
  });

  constructor() {
    // Continue where the learner left off
    effect(() => {
      const lesson = this.lesson();
      if (!lesson) return;
      untracked(() => {
        const saved = this.progress.get(lesson.id);
        if (saved && !saved.done && saved.slide < lesson.slides.length) this.index.set(saved.slide);
      });
    });
    inject(DestroyRef).onDestroy(() => this.ctx.stop());
  }

  protected go(i: number): void {
    const lesson = this.lesson();
    if (!lesson || i < 0 || i >= lesson.slides.length || i === this.index()) return;
    this.ctx.stop();
    pauseAllPlayers();
    this.direction.set(i > this.index() ? 'next' : 'prev');
    this.index.set(i);
    this.progress.visit(lesson.id, i);
    if (i === lesson.slides.length - 1) this.saveResult(lesson);
  }

  protected restart(): void {
    const lesson = this.lesson();
    if (!lesson) return;
    this.saveResult(lesson);
    this.ctx.resetScores();
    this.direction.set('prev');
    this.index.set(0);
    this.progress.visit(lesson.id, 0);
  }

  protected onKey(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
    if (event.key === 'ArrowRight') this.go(this.index() + 1);
    else if (event.key === 'ArrowLeft') this.go(this.index() - 1);
  }

  private saveResult(lesson: Lesson): void {
    const scores = Object.values(this.ctx.scores());
    const total = scores.reduce((n, s) => n + s.total, 0);
    const got = scores.reduce((n, s) => n + s.got, 0);
    if (total) this.progress.finish(lesson.id, Math.round((got / total) * 100));
  }
}
