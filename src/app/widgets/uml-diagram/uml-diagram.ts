import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, map, of, switchMap } from 'rxjs';
import { ContentService } from '../../core/content.service';
import { LanguageService } from '../../core/language.service';
import { MarkdownService } from '../../core/markdown.service';
import { UmlClass, UmlDiagram, UmlRelation } from '../../core/models';

const ROW = 16;
const NAME_H = 26;
const STEREO_H = 14;
const PAD = 6;
const AUTOPLAY_MS = 3600;

interface Box {
  cls: UmlClass;
  x: number;
  y: number;
  w: number;
  h: number;
  stereotype: string;
  /** y of the line under the name, and under the fields. */
  sep1: number;
  sep2: number | null;
}

interface Link {
  rel: UmlRelation;
  key: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  lx: number;
  ly: number;
  dashed: boolean;
  start: string | null;
  end: string | null;
}

const STEREOTYPES: Record<string, string> = {
  interface: '«interface»',
  abstract: '«abstract»',
  enum: '«enum»',
  client: '',
  class: '',
};

/**
 * Animated UML class diagram: classes, interfaces and relations drawn in SVG.
 * Each step highlights some classes and arrows and explains them, with optional code.
 */
@Component({
  selector: 'app-uml-diagram',
  templateUrl: './uml-diagram.html',
})
export class UmlDiagramWidget {
  readonly src = input.required<string>();

  private readonly content = inject(ContentService);
  private readonly markdown = inject(MarkdownService);
  protected readonly i18n = inject(LanguageService);

  protected readonly diagram = toSignal(
    combineLatest([toObservable(this.src), toObservable(this.i18n.lang)]).pipe(
      switchMap(([src, lang]) =>
        this.content.getJson<UmlDiagram>(src, lang).pipe(
          map((r) => r.data),
          catchError(() => of(null)),
        ),
      ),
    ),
    { initialValue: undefined },
  );

  protected readonly step = signal(0);
  protected readonly playing = signal(false);

  protected readonly width = computed(() => this.diagram()?.width ?? 600);

  protected readonly boxes = computed<Box[]>(() =>
    (this.diagram()?.classes ?? []).map((cls) => {
      const stereotype = STEREOTYPES[cls.kind ?? 'class'] ?? '';
      const fields = cls.fields ?? [];
      const methods = cls.methods ?? [];
      const longest = Math.max(0, ...[...fields, ...methods].map((m) => m.length));
      const w = cls.w ?? Math.max(118, cls.name.length * 8.4 + 28, longest * 6.6 + 18);
      const head = NAME_H + (stereotype ? STEREO_H : 0);
      const fieldsH = fields.length ? fields.length * ROW + PAD * 2 : 0;
      const methodsH = methods.length ? methods.length * ROW + PAD * 2 : 0;
      return {
        cls,
        x: cls.x,
        y: cls.y,
        w,
        h: head + fieldsH + methodsH,
        stereotype,
        sep1: cls.y + head,
        sep2: fields.length && methods.length ? cls.y + head + fieldsH : null,
      };
    }),
  );

  protected readonly height = computed(() => {
    const boxes = this.boxes();
    return boxes.length ? Math.max(...boxes.map((b) => b.y + b.h)) + 24 : 100;
  });

  protected readonly links = computed<Link[]>(() => {
    const boxes = this.boxes();
    return (this.diagram()?.relations ?? []).flatMap((rel) => {
      const a = boxes.find((b) => b.cls.id === rel.from);
      const b = boxes.find((b) => b.cls.id === rel.to);
      if (!a || !b) return [];
      const ax = a.x + a.w / 2;
      const ay = a.y + a.h / 2;
      const bx = b.x + b.w / 2;
      const by = b.y + b.h / 2;
      const p1 = this.exit(a, bx - ax, by - ay);
      const p2 = this.exit(b, ax - bx, ay - by);
      if (rel.offset) {
        const len = Math.hypot(bx - ax, by - ay) || 1;
        const ox = (-(by - ay) / len) * rel.offset;
        const oy = ((bx - ax) / len) * rel.offset;
        p1.x += ox;
        p1.y += oy;
        p2.x += ox;
        p2.y += oy;
      }
      const diamond = rel.type === 'has' ? 'url(#uml-diamond)' : rel.type === 'composes' ? 'url(#uml-diamond-fill)' : null;
      const triangle = rel.type === 'extends' || rel.type === 'implements';
      return [
        {
          rel,
          key: `${rel.from}>${rel.to}`,
          x1: p1.x,
          y1: p1.y,
          x2: p2.x,
          y2: p2.y,
          lx: (p1.x + p2.x) / 2,
          ly: (p1.y + p2.y) / 2,
          dashed: rel.type === 'implements' || rel.type === 'uses' || rel.type === 'creates',
          start: diamond,
          end: triangle ? 'url(#uml-triangle)' : diamond ? null : 'url(#uml-open)',
        },
      ];
    });
  });

  protected readonly current = computed(() => this.diagram()?.steps[this.step()]);
  protected readonly total = computed(() => this.diagram()?.steps.length ?? 0);
  protected readonly isLast = computed(() => this.step() >= this.total() - 1);

  /** In build mode, only the classes focused so far are shown. */
  protected readonly visible = computed(() => {
    const d = this.diagram();
    if (!d?.build) return null;
    const set = new Set<string>();
    d.steps.slice(0, this.step() + 1).forEach((s) => s.focus?.forEach((id) => set.add(id)));
    return set;
  });

  protected readonly focus = computed(() => new Set(this.current()?.focus ?? []));
  protected readonly activeLinks = computed(() => new Set(this.current()?.links ?? []));
  /** Something is highlighted in this step, so the rest is dimmed. */
  protected readonly spotlight = computed(() => this.focus().size > 0 || this.activeLinks().size > 0);

  protected readonly codeHtml = computed(() => {
    const code = this.current()?.code;
    return code ? this.markdown.highlight(code, 'java') : '';
  });

  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  protected shown(id: string): boolean {
    const visible = this.visible();
    return !visible || visible.has(id);
  }

  protected linkShown(link: Link): boolean {
    return this.shown(link.rel.from) && this.shown(link.rel.to);
  }

  protected boxState(id: string): string {
    if (!this.spotlight()) return '';
    if (this.focus().has(id)) return 'focus';
    const touched = [...this.activeLinks()].some((k) => k.split('>').includes(id));
    return touched ? '' : 'dim';
  }

  protected linkState(link: Link): string {
    if (this.activeLinks().has(link.key)) return 'active';
    if (!this.spotlight()) return '';
    const touches = this.focus().has(link.rel.from) && this.focus().has(link.rel.to);
    return touches ? '' : 'dim';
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

  /** Point where the line from the box center towards (dx, dy) leaves the box (+ a small gap). */
  private exit(box: Box, dx: number, dy: number): { x: number; y: number } {
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    const hw = box.w / 2 + 3;
    const hh = box.h / 2 + 3;
    const t = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
    return { x: cx + dx * t, y: cy + dy * t };
  }
}
