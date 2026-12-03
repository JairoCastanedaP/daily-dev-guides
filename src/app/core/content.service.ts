import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Observable, catchError, map, shareReplay } from 'rxjs';
import { Lang, LanguageService } from './language.service';
import { Catalog, Localized, Quiz, Section, Topic } from './models';

/** Content plus a flag telling whether it is in the requested language. */
export interface LocalizedContent<T> {
  data: T;
  translated: boolean;
}

/**
 * Loads the study content from /public/content.
 *
 * Folder convention:
 *   content/catalog.json                      -> sections and topics
 *   content/<section>/<topic>/guide.md        -> the guide (English)
 *   content/<section>/<topic>/guide.es.md     -> the guide (Spanish, optional)
 *   content/<section>/<topic>/quiz.json       -> 10-question quiz (+ quiz.es.json)
 *
 * Any file can have a `.es` twin. If it is missing, the English file is used.
 */
@Injectable({ providedIn: 'root' })
export class ContentService {
  private readonly http = inject(HttpClient);
  private readonly i18n = inject(LanguageService);
  private readonly base = 'content';

  private readonly catalog$ = this.http
    .get<Catalog>(`${this.base}/catalog.json`)
    .pipe(shareReplay(1));

  readonly catalog = toSignal(this.catalog$, { initialValue: { sections: [] } as Catalog });

  findTopic(sectionId: string, topicId: string): { section: Section; topic: Topic } | null {
    const section = this.catalog().sections.find((s) => s.id === sectionId);
    const topic = section?.topics.find((t) => t.id === topicId);
    return section && topic ? { section, topic } : null;
  }

  /** Text of a catalog field in the current language (falls back to English). */
  text<T extends Localized>(item: T, field: 'title' | 'summary' | 'description'): string {
    const translated = this.i18n.lang() === 'es' ? item.es?.[field] : undefined;
    return translated ?? (item as unknown as Record<string, string>)[field] ?? '';
  }

  topicPath(sectionId: string, topicId: string): string {
    return `${this.base}/${sectionId}/${topicId}/`;
  }

  getGuide(sectionId: string, topicId: string, lang: Lang): Observable<LocalizedContent<string>> {
    return this.localized(`${this.topicPath(sectionId, topicId)}guide.md`, lang, (path) =>
      this.http.get(path, { responseType: 'text' }),
    );
  }

  getQuiz(sectionId: string, topicId: string, lang: Lang): Observable<LocalizedContent<Quiz>> {
    return this.localized(`${this.topicPath(sectionId, topicId)}quiz.json`, lang, (path) =>
      this.http.get<Quiz>(path),
    );
  }

  getJson<T>(path: string, lang: Lang): Observable<LocalizedContent<T>> {
    return this.localized(path, lang, (p) => this.http.get<T>(p));
  }

  /** Tries the `.es` version first (when Spanish is selected) and falls back to English. */
  private localized<T>(
    path: string,
    lang: Lang,
    load: (path: string) => Observable<T>,
  ): Observable<LocalizedContent<T>> {
    const english$ = load(path).pipe(map((data) => ({ data, translated: lang === 'en' })));
    if (lang === 'en') return english$;
    return load(path.replace(/(\.[a-z0-9]+)$/i, `.${lang}$1`)).pipe(
      map((data) => ({ data, translated: true })),
      catchError(() => english$),
    );
  }
}
