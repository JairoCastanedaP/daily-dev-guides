import { Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { ContentService } from './core/content.service';
import { LanguageService } from './core/language.service';
import { Section, Topic } from './core/models';
import { ProgressService } from './core/progress.service';

type Theme = 'light' | 'dark';

/** Circumference of the sidebar progress rings (r = 9). */
const RING_LENGTH = 2 * Math.PI * 9;

/** Icon and accent color of each section in the sidebar. */
const SECTION_META: Record<string, { icon: string; color: string }> = {
  'java-core': { icon: '☕', color: '#e8a33d' },
  'design-patterns': { icon: '🧩', color: '#a371f7' },
  'spring-boot': { icon: '🌱', color: '#3fb950' },
  'rest-apis': { icon: '🔌', color: '#4f8cf7' },
  'java-architecture': { icon: '🏛️', color: '#2fb6a4' },
  databases: { icon: '🗄️', color: '#e5534b' },
  testing: { icon: '🧪', color: '#56b6f0' },
  security: { icon: '🔐', color: '#d29922' },
  devops: { icon: '🚀', color: '#f778ba' },
  messaging: { icon: '📨', color: '#ff9f5a' },
  'system-design': { icon: '🗺️', color: '#7ee787' },
  algorithms: { icon: '🧠', color: '#d2a8ff' },
  'english-for-devs': { icon: '💬', color: '#79c0ff' },
};

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly content = inject(ContentService);
  protected readonly i18n = inject(LanguageService);
  protected readonly progress = inject(ProgressService);
  protected readonly ringLength = RING_LENGTH;
  protected readonly menuOpen = signal(false);
  protected readonly theme = signal<Theme>(this.initialTheme());
  /** Sidebar sections that are expanded. The current section opens automatically. */
  protected readonly expanded = signal<Set<string>>(new Set());

  constructor() {
    this.applyTheme(this.theme());
    inject(Router)
      .events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => {
        this.menuOpen.set(false);
        const first = e.urlAfterRedirects.split(/[/?#]/)[1];
        // English Practice lives inside the English module
        const section = first === 'practice' ? 'english-for-devs' : first;
        if (section) this.expanded.update((s) => new Set(s).add(section));
      });
  }

  protected toggleSection(id: string): void {
    this.expanded.update((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  protected readyCount(section: Section): number {
    return section.topics.filter((t) => t.status === 'ready').length;
  }

  protected doneCount(section: Section): number {
    return section.topics.filter((t) => this.progress.get(section.id, t.id)).length;
  }

  protected isDone(section: Section, topic: Topic): boolean {
    return !!this.progress.get(section.id, topic.id);
  }

  protected meta(section: Section): { icon: string; color: string } {
    return SECTION_META[section.id] ?? { icon: '📘', color: '#4f7df3' };
  }

  /** stroke-dasharray for a progress ring arc covering `part` of `total`. */
  protected arc(part: number, total: number): string {
    const length = total ? (part / total) * RING_LENGTH : 0;
    return `${length} ${RING_LENGTH}`;
  }

  /** Totals for the sidebar header. */
  protected readonly totals = computed(() => {
    const sections = this.content.catalog().sections;
    this.progress.all(); // re-evaluate when progress changes
    return {
      topics: sections.reduce((n, s) => n + s.topics.length, 0),
      ready: sections.reduce((n, s) => n + this.readyCount(s), 0),
      done: sections.reduce((n, s) => n + this.doneCount(s), 0),
    };
  });

  protected toggleTheme(): void {
    const next: Theme = this.theme() === 'dark' ? 'light' : 'dark';
    this.theme.set(next);
    this.applyTheme(next);
    try {
      localStorage.setItem('ddg.theme', next);
    } catch {
      // ignore
    }
  }

  private applyTheme(theme: Theme): void {
    document.documentElement.dataset['theme'] = theme;
  }

  private initialTheme(): Theme {
    try {
      const saved = localStorage.getItem('ddg.theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
}
