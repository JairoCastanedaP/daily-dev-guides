import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { Observable, catchError, combineLatest, forkJoin, map, of, switchMap } from 'rxjs';
import { ContentService } from '../core/content.service';
import { Lang, LanguageService } from '../core/language.service';
import { FlashcardDeck, PhraseBook, Topic } from '../core/models';
import { GamesHub } from './games/games';
import { PracticeProgressService } from './practice-progress.service';
import { PracticeCard, PracticePhrase, SpeakingBook, SpeakingLevel } from './practice.models';
import { SpeakingTrainer } from './speaking/speaking';

const ENGLISH_SECTION = 'english-for-devs';

type Tab = 'speaking' | 'games' | 'writing';

/** English Practice hub: speaking, games and (soon) writing. */
@Component({
  selector: 'app-practice',
  imports: [SpeakingTrainer, GamesHub],
  templateUrl: './practice.html',
})
export class PracticePage {
  /** Optional ?topic=… and ?tab=… query params. */
  readonly topic = input<string | undefined>();
  readonly tabParam = input<string | undefined>(undefined, { alias: 'tab' });

  protected readonly content = inject(ContentService);
  protected readonly i18n = inject(LanguageService);
  protected readonly progress = inject(PracticeProgressService);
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

  private readonly source = combineLatest([toObservable(this.topics), toObservable(this.i18n.lang)]);

  /** Every phrase of every ready English topic, in the current language. */
  private readonly allPhrases = toSignal(
    this.source.pipe(switchMap(([topics, lang]) => this.loadAll(topics, (t) => this.loadPhrases(t, lang)))),
    { initialValue: [] as PracticePhrase[] },
  );

  /** Every vocabulary card of every ready English topic. */
  private readonly allCards = toSignal(
    this.source.pipe(switchMap(([topics, lang]) => this.loadAll(topics, (t) => this.loadCards(t, lang)))),
    { initialValue: [] as PracticeCard[] },
  );

  /** Longer speaking texts (medium and hard levels) of every ready English topic. */
  private readonly allTexts = toSignal(
    this.source.pipe(switchMap(([topics, lang]) => this.loadAll(topics, (t) => this.loadTexts(t, lang)))),
    { initialValue: [] as (PracticePhrase & { level: SpeakingLevel })[] },
  );

  protected readonly phrases = computed(() => this.byTopic(this.allPhrases()));
  protected readonly cards = computed(() => this.byTopic(this.allCards()));
  protected readonly mediumTexts = computed(() => this.byTopic(this.allTexts()).filter((t) => t.level === 'medium'));
  protected readonly hardTexts = computed(() => this.byTopic(this.allTexts()).filter((t) => t.level === 'hard'));

  constructor() {
    inject(Title).setTitle('English Practice · Daily Dev Guides');
    effect(() => {
      const topic = this.topic();
      if (topic) this.filter.set(topic);
    });
    effect(() => {
      const tab = this.tabParam();
      if (tab === 'games' || tab === 'speaking') this.tab.set(tab);
    });
  }

  protected selectTopic(id: string): void {
    this.filter.set(id);
    this.updateUrl();
  }

  protected selectTab(tab: Tab): void {
    this.tab.set(tab);
    this.updateUrl();
  }

  private updateUrl(): void {
    const filter = this.filter();
    this.router.navigate([], {
      queryParams: { topic: filter === 'all' ? null : filter, tab: this.tab() === 'speaking' ? null : this.tab() },
      replaceUrl: true,
    });
  }

  private byTopic<T extends { topicId: string }>(items: T[]): T[] {
    const filter = this.filter();
    return filter === 'all' ? items : items.filter((i) => i.topicId === filter);
  }

  private loadAll<T>(topics: Topic[], load: (topic: Topic) => Observable<T[]>): Observable<T[]> {
    if (!topics.length) return of([]);
    return forkJoin(topics.map((t) => load(t).pipe(catchError(() => of<T[]>([]))))).pipe(
      map((lists) => lists.flat()),
    );
  }

  private loadPhrases(topic: Topic, lang: Lang): Observable<PracticePhrase[]> {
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
    );
  }

  private loadTexts(topic: Topic, lang: Lang): Observable<(PracticePhrase & { level: SpeakingLevel })[]> {
    const base = this.content.topicPath(ENGLISH_SECTION, topic.id);
    const topicTitle = this.content.text(topic, 'title');
    return this.content.getJson<SpeakingBook>(`${base}speaking.json`, lang).pipe(
      map(({ data }) =>
        (['medium', 'hard'] as const).flatMap((level) =>
          (data[level] ?? []).map((t) => ({
            level,
            topicId: topic.id,
            topicTitle,
            en: t.en,
            es: t.es,
            title: lang === 'es' ? (t.titleEs ?? t.title) : t.title,
            audioUrl: t.audio ? base + t.audio : undefined,
          })),
        ),
      ),
    );
  }

  private loadCards(topic: Topic, lang: Lang): Observable<PracticeCard[]> {
    const base = this.content.topicPath(ENGLISH_SECTION, topic.id);
    return this.content.getJson<FlashcardDeck>(`${base}vocabulary.json`, lang).pipe(
      map(({ data }) =>
        data.cards.map<PracticeCard>((c) => ({
          key: `${topic.id}/${c.front}`,
          topicId: topic.id,
          front: c.front,
          back: c.back,
          example: c.example,
        })),
      ),
    );
  }
}
