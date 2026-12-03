import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContentService } from '../../core/content.service';
import { LanguageService } from '../../core/language.service';
import { Section, Topic } from '../../core/models';
import { ProgressService } from '../../core/progress.service';

interface TodayPick {
  section: Section;
  topic: Topic;
  /** 'next' = first topic not done yet; 'review' = every topic done, lowest score first. */
  kind: 'next' | 'review';
}

@Component({
  selector: 'app-home',
  imports: [RouterLink],
  templateUrl: './home.html',
})
export class Home {
  protected readonly content = inject(ContentService);
  protected readonly progress = inject(ProgressService);
  protected readonly i18n = inject(LanguageService);

  /** Suggests what to study today, following the catalog order. */
  protected readonly today = computed<TodayPick | null>(() => {
    const all = this.progress.all();
    const ready = this.content
      .catalog()
      .sections.flatMap((section) =>
        section.topics.filter((t) => t.status === 'ready').map((topic) => ({ section, topic })),
      );
    if (!ready.length) return null;

    const next = ready.find(({ section, topic }) => !all[`${section.id}/${topic.id}`]);
    if (next) return { ...next, kind: 'next' };

    const ratio = (p: { section: Section; topic: Topic }) => {
      const best = all[`${p.section.id}/${p.topic.id}`]!.best;
      return best.score / best.total;
    };
    const weakest = [...ready].sort((a, b) => ratio(a) - ratio(b))[0];
    return { ...weakest, kind: 'review' };
  });

  protected ready(section: Section): Topic[] {
    return section.topics.filter((t) => t.status === 'ready');
  }

  protected soon(section: Section): Topic[] {
    return section.topics.filter((t) => t.status !== 'ready');
  }

  protected completedCount(section: Section): number {
    return section.topics.filter((t) => this.progress.get(section.id, t.id)).length;
  }
}
