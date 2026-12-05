import { Component, computed, effect, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { catchError, combineLatest, map, of, switchMap } from 'rxjs';
import { ContentService } from '../../core/content.service';
import { LanguageService } from '../../core/language.service';
import { MarkdownService } from '../../core/markdown.service';
import { GuideSegment } from '../../core/models';
import { FlashcardsWidget } from '../../widgets/flashcards/flashcards';
import { FlowDiagramWidget } from '../../widgets/flow-diagram/flow-diagram';
import { PhrasesWidget } from '../../widgets/phrases/phrases';
import { UmlDiagramWidget } from '../../widgets/uml-diagram/uml-diagram';
import { HttpExchangeWidget } from '../../widgets/http-exchange/http-exchange';
import { SqlQueryWidget } from '../../widgets/sql-query/sql-query';
import { InterviewWidget } from '../../widgets/interview/interview';

type GuideState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; segments: GuideSegment[]; translated: boolean };

@Component({
  selector: 'app-guide',
  imports: [RouterLink, FlowDiagramWidget, FlashcardsWidget, PhrasesWidget, UmlDiagramWidget, HttpExchangeWidget, SqlQueryWidget, InterviewWidget],
  templateUrl: './guide.html',
})
export class Guide {
  /** Bound from the route params thanks to withComponentInputBinding(). */
  readonly section = input.required<string>();
  readonly topic = input.required<string>();

  protected readonly content = inject(ContentService);
  private readonly markdown = inject(MarkdownService);
  private readonly title = inject(Title);
  protected readonly i18n = inject(LanguageService);

  protected readonly meta = computed(() => this.content.findTopic(this.section(), this.topic()));

  protected readonly state = toSignal(
    combineLatest([
      toObservable(this.section),
      toObservable(this.topic),
      toObservable(this.i18n.lang),
    ]).pipe(
      switchMap(([section, topic, lang]) =>
        this.content.getGuide(section, topic, lang).pipe(
          map(
            ({ data, translated }): GuideState => ({
              status: 'ready',
              translated,
              segments: this.markdown.toSegments(data, this.content.topicPath(section, topic)),
            }),
          ),
          catchError(() => of<GuideState>({ status: 'error' })),
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as GuideState },
  );

  constructor() {
    effect(() => {
      const m = this.meta();
      if (m) this.title.setTitle(`${this.content.text(m.topic, 'title')} · Daily Dev Guides`);
    });
  }
}
