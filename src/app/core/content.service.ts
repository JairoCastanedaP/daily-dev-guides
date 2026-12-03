import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Observable, shareReplay } from 'rxjs';
import { Catalog, Quiz, Section, Topic } from './models';

/**
 * Loads the study content from /public/content.
 *
 * Folder convention:
 *   content/catalog.json                      -> sections and topics
 *   content/<section>/<topic>/guide.md        -> the guide (Markdown)
 *   content/<section>/<topic>/quiz.json       -> 10-question quiz
 */
@Injectable({ providedIn: 'root' })
export class ContentService {
  private readonly http = inject(HttpClient);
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

  getGuide(sectionId: string, topicId: string): Observable<string> {
    return this.http.get(`${this.base}/${sectionId}/${topicId}/guide.md`, {
      responseType: 'text',
    });
  }

  getQuiz(sectionId: string, topicId: string): Observable<Quiz> {
    return this.http.get<Quiz>(`${this.base}/${sectionId}/${topicId}/quiz.json`);
  }
}
