import { Component, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { ContentService } from './core/content.service';
import { LanguageService } from './core/language.service';
import { Section } from './core/models';

type Theme = 'light' | 'dark';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly content = inject(ContentService);
  protected readonly i18n = inject(LanguageService);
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
        const section = e.urlAfterRedirects.split(/[/?#]/)[1];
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
