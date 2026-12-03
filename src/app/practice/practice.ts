import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { catchError, combineLatest, forkJoin, map, of, switchMap } from 'rxjs';
import { ContentService } from '../core/content.service';
import { LanguageService } from '../core/language.service';
import { PhraseBook, Topic } from '../core/models';
import { PracticePhrase } from './practice.models';
import { SpeakingTrainer } from './speaking/speaking';

const ENGLISH_SECTION = 'english-for-devs';

type Tab = 'speaking' | 'games' | 'writing';

/** English Practice hub: speaking now; games and writing coming next. */
@Component({
  selector: 'app-practice',
  imports: [SpeakingTrainer],
  templateUrl: './practice.html',
})
export class PracticePage {
  /** Optional ?topic=… query param to start filtered. */
  readonly topic = input<string | undefined>();

  protected readonly content = inject(ContentService);
  protected readonly i18n = inject(LanguageService);
  private readonly router = inject(Router);

  protected readonly tab = signal<Tab>('speaking');
  protected readonly filter = signal<string>('all');

  protected readonly topics = computed<Topic[]>(
    () =>
      this.content
        .catalog()
        .sections.find((s) => s.id === ENGLISH_SECTION)
        ?.topics.filter((t) => t.status === 'ready') ?? [],
  );

  /** Every phrase of every ready English topic, in the current language. */
  private readonly allPhrases = toSignal(
    combineLatest([toObservable(this.topics), toObservable(this.i18n.lang)]).pipe(
      switchMap(([topics, lang]) => {
        if (!topics.length) return of<PracticePhrase[]>([]);
        return forkJoin(
          topics.map((topic) => {
            const base = this.content.topicPath(ENGLISH_SECTION, topic.id);
            return this.content.getJson<PhraseBook>(`${base}phrases.json`, lang).pipe(
              map(({ data }) =>
                data.groups.flatMap((g) =>
                  g.phrases.map<PracticePhrase>((p) => ({
                    topicId: topic.id,
                    topicTitle: this.content.text(topic, 'title'),
                    en: p.en,
                    es: p.es,
                    note: p.note,
                    audioUrl: p.audio ? base + p.audio : undefined,
                  })),
                ),
              ),
              catchError(() => of<PracticePhrase[]>([])),
            );
          }),
        ).pipe(map((lists) => lists.flat()));
      }),
    ),
    { initialValue: [] as PracticePhrase[] },
  );

  protected readonly phrases = computed(() => {
    const filter = this.filter();
    const all = this.allPhrases();
    return filter === 'all' ? all : all.filter((p) => p.topicId === filter);
  });

  constructor() {
    inject(Title).setTitle('English Practice · Daily Dev Guides');
    effect(() => {
      const topic = this.topic();
      if (topic) this.filter.set(topic);
    });
  }

  protected selectTopic(id: string): void {
    this.filter.set(id);
    this.router.navigate([], { queryParams: { topic: id === 'all' ? null : id }, replaceUrl: true });
  }
}
