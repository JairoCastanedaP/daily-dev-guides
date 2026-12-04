import { Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, map, of, switchMap } from 'rxjs';
import { ContentService } from '../../core/content.service';
import { LanguageService } from '../../core/language.service';
import { HttpDiagram, HttpMessage } from '../../core/models';

interface Line {
  key: string;
  text: string;
  kind: 'start' | 'header' | 'blank' | 'body';
  /** For the start line: the colored part (method or status) and the rest. */
  badge?: string;
  rest?: string;
  name?: string;
  value?: string;
}

const AUTOPLAY_MS = 3200;

/**
 * Animated HTTP exchange: a request travels from the client to the server and the response
 * comes back. Each step highlights lines of the raw messages and explains them.
 */
@Component({
  selector: 'app-http-exchange',
  templateUrl: './http-exchange.html',
})
export class HttpExchangeWidget {
  readonly src = input.required<string>();

  private readonly content = inject(ContentService);
  protected readonly i18n = inject(LanguageService);

  protected readonly diagram = toSignal(
    combineLatest([toObservable(this.src), toObservable(this.i18n.lang)]).pipe(
      switchMap(([src, lang]) =>
        this.content.getJson<HttpDiagram>(src, lang).pipe(
          map((r) => r.data),
          catchError(() => of(null)),
        ),
      ),
    ),
    { initialValue: undefined },
  );

  protected readonly tab = signal(0);
  protected readonly step = signal(0);
  protected readonly playing = signal(false);

  protected readonly exchange = computed(() => this.diagram()?.exchanges[this.tab()]);
  protected readonly current = computed(() => this.exchange()?.steps[this.step()]);
  protected readonly total = computed(() => this.exchange()?.steps.length ?? 0);
  protected readonly isLast = computed(() => this.step() >= this.total() - 1);

  protected readonly requestLines = computed(() => {
    const r = this.exchange()?.request;
    return r ? this.lines(r, true) : [];
  });
  protected readonly responseLines = computed(() => {
    const r = this.exchange()?.response;
    return r ? this.lines(r, false) : [];
  });

  /** The envelope is on the server side while a request step is shown, back on the client for a response. */
  protected readonly side = computed(() => this.current()?.side ?? 'request');

  private readonly targets = computed(() => {
    const t = this.current()?.target;
    return new Set((Array.isArray(t) ? t : t ? [t] : []).map((k) => k.toLowerCase()));
  });

  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    // A new tab starts from its first step
    effect(() => {
      this.tab();
      untracked(() => this.step.set(0));
    });
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  protected lineState(side: 'request' | 'response', line: Line): string {
    const current = this.current();
    if (!current || current.side !== side) return 'dim';
    const targets = this.targets();
    if (!targets.size) return 'hl';
    if (line.kind === 'blank') return '';
    const key = line.key.toLowerCase();
    return targets.has(key) || (line.kind === 'body' && targets.has('body')) ? 'hl' : '';
  }

  protected methodClass(method?: string): string {
    return 'm-' + (method ?? 'get').toLowerCase();
  }

  protected statusClass(status?: number): string {
    return 's-' + Math.floor((status ?? 200) / 100) + 'xx';
  }

  protected selectTab(index: number): void {
    this.stop();
    this.tab.set(index);
  }

  protected next(): void {
    if (!this.isLast()) this.step.update((s) => s + 1);
    else this.stop();
  }

  protected prev(): void {
    this.stop();
    if (this.step() > 0) this.step.update((s) => s - 1);
  }

  protected goTo(index: number): void {
    this.stop();
    this.step.set(index);
  }

  protected togglePlay(): void {
    if (this.playing()) {
      this.stop();
      return;
    }
    if (this.isLast()) this.step.set(0);
    this.playing.set(true);
    this.timer = setInterval(() => this.next(), AUTOPLAY_MS);
  }

  private stop(): void {
    this.playing.set(false);
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private lines(m: HttpMessage, isRequest: boolean): Line[] {
    const out: Line[] = [];
    if (isRequest) {
      out.push({ key: 'start', kind: 'start', text: '', badge: m.method ?? 'GET', rest: ` ${m.url ?? '/'} HTTP/1.1` });
    } else {
      out.push({ key: 'start', kind: 'start', text: '', badge: `${m.status ?? 200} ${m.statusText ?? ''}`.trim(), rest: '' });
    }
    for (const [name, value] of Object.entries(m.headers ?? {})) {
      out.push({ key: 'header:' + name, kind: 'header', text: '', name, value });
    }
    if (m.body) {
      out.push({ key: 'blank', kind: 'blank', text: '' });
      m.body.split('\n').forEach((text) => out.push({ key: 'body', kind: 'body', text }));
    }
    return out;
  }
}
