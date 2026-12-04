import { Component, HostListener, computed, effect, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { Observable, catchError, combineLatest, forkJoin, map, of, switchMap } from 'rxjs';
import { ContentService } from '../core/content.service';
import { Lang, LanguageService, TextKey } from '../core/language.service';
import { FlashcardDeck, PhraseBook, PracticeKind, Section, Topic } from '../core/models';
import { sectionMeta } from '../core/section-meta';
import { GamesHub } from './games/games';
import { ListeningPractice } from './listening/listening';
import { PracticeProgressService } from './practice-progress.service';
import {
  ListeningBook,
  PracticeCard,
  PracticeFix,
  PracticeGuided,
  PracticeListening,
  PracticePhrase,
  SpeakingBook,
  SpeakingLevel,
  Subtopic,
  WritingBook,
} from './practice.models';
import { SpeakingTrainer } from './speaking/speaking';
import { WritingPractice } from './writing/writing';

type Tab = 'speaking' | 'listening' | 'games' | 'writing';
const TABS: Tab[] = ['speaking', 'listening', 'games', 'writing'];

type LeveledText = PracticePhrase & { level: SpeakingLevel; id: string };

/** Everything one topic offers for English practice. */
interface TopicMaterial {
  phrases: PracticePhrase[];
  texts: LeveledText[];
  cards: PracticeCard[];
  fixes: PracticeFix[];
  guided: PracticeGuided[];
  listening: PracticeListening[];
  /** Subtopic titles per topic id (the topic's phrase groups). */
  subtopics: Record<string, string[]>;
}

const EMPTY: TopicMaterial = { phrases: [], texts: [], cards: [], fixes: [], guided: [], listening: [], subtopics: {} };

/**
 * English Practice hub. It collects the practice material of EVERY ready topic in the
 * catalog that declares it (topic.practice), so each new technical topic can bring its
 * own phrases, texts, vocabulary, writing and listening exercises.
 */
@Component({
  selector: 'app-practice',
  imports: [SpeakingTrainer, GamesHub, WritingPractice, ListeningPractice],
  templateUrl: './practice.html',
})
export class PracticePage {
  /** Optional ?topic=… and ?tab=… query params. */
  readonly topic = input<string | undefined>();
  readonly tabParam = input<string | undefined>(undefined, { alias: 'tab' });
  readonly subParam = input<string | undefined>(undefined, { alias: 'sub' });

  protected readonly content = inject(ContentService);
  protected readonly i18n = inject(LanguageService);
  protected readonly progress = inject(PracticeProgressService);
  private readonly router = inject(Router);

  protected readonly tabs: { id: Tab; icon: string; label: TextKey }[] = [
    { id: 'speaking', icon: '🎤', label: 'practiceSpeaking' },
    { id: 'listening', icon: '🎧', label: 'practiceListening' },
    { id: 'games', icon: '🎮', label: 'practiceGames' },
    { id: 'writing', icon: '✍️', label: 'practiceWriting' },
  ];
  protected readonly tab = signal<Tab>('speaking');
  protected readonly filter = signal<string>('all');
  /** Selected subtopics of the selected topic (empty = all of them). */
  protected readonly subs = signal<number[]>([]);
  /** Topic whose subtopic box is open. */
  protected readonly popover = signal<string | null>(null);
  /** Sections expanded in the filter (the one with the selected topic opens by default). */
  protected readonly openSections = signal<Set<string>>(new Set());
  protected readonly meta = sectionMeta;

  /** Sections with at least one ready topic that has practice material. */
  protected readonly groups = computed(() =>
    this.content
      .catalog()
      .sections.map((section) => ({
        section,
        topics: section.topics.filter((t) => t.status === 'ready' && t.practice?.length),
      }))
      .filter((g) => g.topics.length),
  );

  private readonly material = toSignal(
    combineLatest([toObservable(this.groups), toObservable(this.i18n.lang)]).pipe(
      switchMap(([groups, lang]) => {
        const loads = groups.flatMap((g) => g.topics.map((t) => this.loadTopic(g.section, t, lang)));
        return loads.length ? forkJoin(loads) : of([] as TopicMaterial[]);
      }),
      map((list) => list.reduce((all, m) => this.merge(all, m), EMPTY)),
    ),
    { initialValue: EMPTY },
  );

  protected readonly phrases = computed(() => this.byTopic(this.material().phrases));
  protected readonly cards = computed(() => this.byTopic(this.material().cards));
  protected readonly mediumTexts = computed(() => this.byTopic(this.material().texts).filter((t) => t.level === 'medium'));
  protected readonly hardTexts = computed(() => this.byTopic(this.material().texts).filter((t) => t.level === 'hard'));
  protected readonly fixes = computed(() => this.byTopic(this.material().fixes));
  protected readonly guided = computed(() => this.byTopic(this.material().guided));
  protected readonly listening = computed(() => this.byTopic(this.material().listening));
  protected readonly subtopics = computed(() => this.material().subtopics);
  /** Title of the selected topic, for the collapsed box summary. */
  protected readonly selectedTitle = computed(() => {
    const id = this.filter();
    for (const g of this.groups()) {
      const topic = g.topics.find((t) => t.id === id);
      if (topic) return { section: g.section.id, title: this.content.text(topic, 'title') };
    }
    return null;
  });

  constructor() {
    inject(Title).setTitle('English Practice · Daily Dev Guides');
    effect(() => {
      const topic = this.topic();
      if (topic) this.filter.set(topic);
      const subs = (this.subParam() ?? '').split(',').filter((v) => /^\d+$/.test(v)).map(Number);
      this.subs.set(topic ? subs : []);
    });
    // Open the box of the section that contains the selected topic
    effect(() => {
      const section = this.selectedTitle()?.section;
      if (section) this.openSections.update((s) => new Set(s).add(section));
    });
    effect(() => {
      const tab = this.tabParam() as Tab;
      if (TABS.includes(tab)) this.tab.set(tab);
    });
  }

  protected selectTopic(id: string): void {
    if (id !== 'all' && this.filter() === id) {
      // Clicking the selected topic again opens/closes its subtopics
      this.popover.update((p) => (p === id ? null : this.subtopics()[id]?.length ? id : null));
      return;
    }
    this.filter.set(id);
    this.subs.set([]);
    this.popover.set(id !== 'all' && this.subtopics()[id]?.length ? id : null);
    this.updateUrl();
  }

  protected toggleSection(id: string): void {
    this.openSections.update((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  protected toggleSub(index: number): void {
    this.subs.update((s) => (s.includes(index) ? s.filter((i) => i !== index) : [...s, index].sort((a, b) => a - b)));
    this.updateUrl();
  }

  protected clearSubs(): void {
    this.subs.set([]);
    this.updateUrl();
  }

  /** Close the subtopic box with Escape or a click outside it. */
  @HostListener('document:keydown.escape')
  protected closePopover(): void {
    this.popover.set(null);
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    if (this.popover() && !target?.closest('.sub-pop, .topic-row')) this.popover.set(null);
  }

  protected selectTab(tab: Tab): void {
    this.tab.set(tab);
    this.updateUrl();
  }

  private updateUrl(): void {
    const filter = this.filter();
    this.router.navigate([], {
      queryParams: {
        topic: filter === 'all' ? null : filter,
        sub: filter !== 'all' && this.subs().length ? this.subs().join(',') : null,
        tab: this.tab() === 'speaking' ? null : this.tab(),
      },
      replaceUrl: true,
    });
  }

  /** Items of the selected topic and subtopics. Items without a subtopic belong to the whole topic. */
  private byTopic<T extends { topicId: string; sub?: Subtopic }>(items: T[]): T[] {
    const filter = this.filter();
    if (filter === 'all') return items;
    const subs = this.subs();
    const inSubs = (sub?: Subtopic) =>
      !subs.length || sub === undefined || (Array.isArray(sub) ? sub : [sub]).some((s) => subs.includes(s));
    return items.filter((i) => i.topicId === filter && inSubs(i.sub));
  }

  private merge(a: TopicMaterial, b: TopicMaterial): TopicMaterial {
    return {
      phrases: [...a.phrases, ...b.phrases],
      texts: [...a.texts, ...b.texts],
      cards: [...a.cards, ...b.cards],
      fixes: [...a.fixes, ...b.fixes],
      guided: [...a.guided, ...b.guided],
      listening: [...a.listening, ...b.listening],
      subtopics: { ...a.subtopics, ...b.subtopics },
    };
  }

  /** Loads only the files the topic declares in catalog.json (topic.practice). */
  private loadTopic(section: Section, topic: Topic, lang: Lang): Observable<TopicMaterial> {
    const kinds = new Set<PracticeKind>(topic.practice ?? []);
    const base = this.content.topicPath(section.id, topic.id);
    const topicTitle = this.content.text(topic, 'title');
    const get = <T>(kind: PracticeKind, file: string): Observable<T | null> =>
      kinds.has(kind)
        ? this.content.getJson<T>(base + file, lang).pipe(
            map((r) => r.data),
            catchError(() => of(null)),
          )
        : of(null);

    return forkJoin({
      phrases: get<PhraseBook>('phrases', 'phrases.json'),
      speaking: get<SpeakingBook>('speaking', 'speaking.json'),
      vocabulary: get<FlashcardDeck>('vocabulary', 'vocabulary.json'),
      writing: get<WritingBook>('writing', 'writing.json'),
      listening: get<ListeningBook>('listening', 'listening.json'),
    }).pipe(
      map(({ phrases, speaking, vocabulary, writing, listening }) => {
        const audio = (file?: string) => (file ? base + file : undefined);
        const texts: LeveledText[] = (['medium', 'hard'] as const).flatMap((level) =>
          (speaking?.[level] ?? []).map((t) => ({
            id: t.id,
            level,
            topicId: topic.id,
            topicTitle,
            en: t.en,
            es: t.es,
            title: lang === 'es' ? (t.titleEs ?? t.title) : t.title,
            audioUrl: audio(t.audio),
            sub: t.sub,
          })),
        );
        return {
          phrases: (phrases?.groups ?? []).flatMap((g, sub) =>
            g.phrases.map<PracticePhrase>((p) => ({
              sub,
              topicId: topic.id,
              topicTitle,
              en: p.en,
              es: p.es,
              note: p.note,
              audioUrl: audio(p.audio),
            })),
          ),
          texts,
          cards: (vocabulary?.cards ?? []).map<PracticeCard>((c) => ({
            key: `${topic.id}/${c.front}`,
            topicId: topic.id,
            front: c.front,
            back: c.back,
            example: c.example,
          })),
          fixes: (writing?.fix ?? []).map((f) => ({ ...f, topicId: topic.id, topicTitle })),
          guided: (writing?.guided ?? []).map((g) => ({ ...g, topicId: topic.id, topicTitle })),
          listening: (listening?.items ?? []).flatMap<PracticeListening>((item) => {
            const text = texts.find((t) => t.id === item.textId);
            return text
              ? [{ id: item.id, topicId: topic.id, topicTitle, title: text.title, en: text.en, es: text.es, audioUrl: text.audioUrl, questions: item.questions, sub: item.sub ?? text.sub }]
              : [];
          }),
          subtopics: kinds.has('phrases') && phrases?.groups.length ? { [topic.id]: phrases.groups.map((g) => g.title) } : {},
        };
      }),
      catchError(() => of(EMPTY)),
    );
  }
}
