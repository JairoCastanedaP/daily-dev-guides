import { Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { catchError, combineLatest, map, of, switchMap } from 'rxjs';
import { ContentService } from '../../core/content.service';
import { MarkdownService } from '../../core/markdown.service';

type GuideState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; html: string };

@Component({
  selector: 'app-guide',
  imports: [RouterLink],
  templateUrl: './guide.html',
})
export class Guide {
  /** Bound from the route params thanks to withComponentInputBinding(). */
  readonly section = input.required<string>();
  readonly topic = input.required<string>();

  private readonly content = inject(ContentService);
  private readonly markdown = inject(MarkdownService);
  private readonly title = inject(Title);

  protected readonly meta = computed(() => this.content.findTopic(this.section(), this.topic()));

  protected readonly state = toSignal(
    combineLatest([toObservable(this.section), toObservable(this.topic)]).pipe(
      switchMap(([section, topic]) =>
        this.content.getGuide(section, topic).pipe(
          map((md): GuideState => ({ status: 'ready', html: this.markdown.toHtml(md) })),
          catchError(() => of<GuideState>({ status: 'error' })),
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as GuideState },
  );

  constructor() {
    toObservable(this.meta).subscribe((m) => {
      if (m) this.title.setTitle(`${m.topic.title} · Daily Dev Guides`);
    });
  }
}
