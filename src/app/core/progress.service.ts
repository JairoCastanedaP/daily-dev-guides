import { Injectable, signal } from '@angular/core';
import { QuizAttempt, TopicProgress } from './models';

const STORAGE_KEY = 'ddg.progress.v1';

/** Keeps quiz results in the browser (localStorage). */
@Injectable({ providedIn: 'root' })
export class ProgressService {
  private readonly state = signal<Record<string, TopicProgress>>(this.load());

  readonly all = this.state.asReadonly();

  get(sectionId: string, topicId: string): TopicProgress | undefined {
    return this.state()[this.key(sectionId, topicId)];
  }

  save(sectionId: string, topicId: string, attempt: QuizAttempt): void {
    const key = this.key(sectionId, topicId);
    const previous = this.state()[key];
    const best = !previous || attempt.score >= previous.best.score ? attempt : previous.best;
    this.state.update((s) => ({ ...s, [key]: { best, last: attempt } }));
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state()));
    } catch {
      // Storage unavailable (private mode): progress lives only in memory.
    }
  }

  private key(sectionId: string, topicId: string): string {
    return `${sectionId}/${topicId}`;
  }

  private load(): Record<string, TopicProgress> {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    } catch {
      return {};
    }
  }
}
