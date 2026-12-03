import { Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, map, of, switchMap } from 'rxjs';
import { ContentService } from '../../core/content.service';
import { LanguageService } from '../../core/language.service';
import { MarkdownService } from '../../core/markdown.service';
import { FlowDiagram, FlowNode } from '../../core/models';

interface Box {
  node: FlowNode;
  cx: number;
  cy: number;
  w: number;
  h: number;
}

interface Edge {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  lx: number;
  ly: number;
}

const WIDTH = 600;
const NODE_W = 230;
const NODE_H = 58;
const V_GAP = 104;
const PAD = 24;
const AUTOPLAY_MS = 2800;

/**
 * Step-by-step animated diagram. A "packet" travels between boxes while
 * a caption explains each step. Configured with a JSON file (FlowDiagram).
 */
@Component({
  selector: 'app-flow-diagram',
  templateUrl: './flow-diagram.html',
})
export class FlowDiagramWidget {
  readonly src = input.required<string>();

  private readonly content = inject(ContentService);
  private readonly markdown = inject(MarkdownService);

  protected readonly i18n = inject(LanguageService);

  /** Reloads on language change; the current step is kept. */
  protected readonly diagram = toSignal(
    combineLatest([toObservable(this.src), toObservable(this.i18n.lang)]).pipe(
      switchMap(([src, lang]) =>
        this.content.getJson<FlowDiagram>(src, lang).pipe(
          map((r) => r.data),
          catchError(() => of(null)),
        ),
      ),
    ),
    { initialValue: undefined },
  );

  protected readonly step = signal(0);
  protected readonly playing = signal(false);
  /** Packet position; `instant` disables the CSS transition to jump to a start point. */
  protected readonly packet = signal({ x: 0, y: 0, instant: true });

  protected readonly boxes = computed<Box[]>(() => {
    const d = this.diagram();
    if (!d) return [];
    const n = d.nodes.length;
    const horizontal = d.layout === 'horizontal';
    const w = d.nodeWidth ?? (horizontal ? Math.min(NODE_W, WIDTH / n - 16) : NODE_W);
    return d.nodes.map((node, i) => ({
      node,
      w,
      h: NODE_H,
      cx: node.x ?? (horizontal ? (WIDTH / n) * (i + 0.5) : WIDTH / 2),
      cy: node.y ?? (horizontal ? PAD + NODE_H / 2 : PAD + NODE_H / 2 + i * V_GAP),
    }));
  });

  protected readonly height = computed(() => {
    const boxes = this.boxes();
    const bands = this.diagram()?.bands ?? [];
    const fromBoxes = boxes.length ? Math.max(...boxes.map((b) => b.cy + b.h / 2)) + PAD : 100;
    return Math.max(fromBoxes, ...bands.map((b) => b.to));
  });

  protected readonly edges = computed<Edge[]>(() => {
    const d = this.diagram();
    if (!d) return [];
    return d.steps.map((s) => this.edgeBetween(s.from, s.to));
  });

  protected readonly current = computed(() => this.diagram()?.steps[this.step()]);
  protected readonly total = computed(() => this.diagram()?.steps.length ?? 0);
  protected readonly isLast = computed(() => this.step() >= this.total() - 1);

  /** Nodes already reached (to highlight the path travelled so far). */
  protected readonly visited = computed(() => {
    const d = this.diagram();
    const set = new Set<string>();
    d?.steps.slice(0, this.step() + 1).forEach((s) => {
      set.add(s.from);
      set.add(s.to);
    });
    return set;
  });

  protected readonly codeHtml = computed(() => {
    const code = this.current()?.code;
    return code ? this.markdown.highlight(code, 'java') : '';
  });

  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    // Animate the packet along the active edge every time the step changes.
    effect(() => {
      const edge = this.edges()[this.step()];
      if (!edge) return;
      this.packet.set({ x: edge.x1, y: edge.y1, instant: true });
      setTimeout(() => this.packet.set({ x: edge.x2, y: edge.y2, instant: false }), 30);
    });

    inject(DestroyRef).onDestroy(() => this.stop());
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

  private edgeBetween(fromId: string, toId: string): Edge {
    const boxes = this.boxes();
    const a = boxes.find((b) => b.node.id === fromId);
    const b = boxes.find((b) => b.node.id === toId);
    if (!a || !b) return { x1: 0, y1: 0, x2: 0, y2: 0, lx: 0, ly: 0 };

    const dx = b.cx - a.cx;
    const dy = b.cy - a.cy;
    const len = Math.hypot(dx, dy) || 1;
    // Offset arrows sideways so that "request" and "response" arrows don't overlap.
    const forward = boxes.indexOf(a) < boxes.indexOf(b);
    const off = forward ? -18 : 18;
    const ox = (-dy / len) * off;
    const oy = (dx / len) * off;

    const start = this.exitPoint(a, dx, dy);
    const end = this.exitPoint(b, -dx, -dy);
    const x1 = a.cx + start.x + ox;
    const y1 = a.cy + start.y + oy;
    const x2 = b.cx + end.x + ox;
    const y2 = b.cy + end.y + oy;

    return { x1, y1, x2, y2, lx: (x1 + x2) / 2 + ox * 0.6, ly: (y1 + y2) / 2 + oy * 0.6 };
  }

  /** Point where a ray from the box center in direction (dx, dy) leaves the box. */
  private exitPoint(box: Box, dx: number, dy: number): { x: number; y: number } {
    const hw = box.w / 2 + 6;
    const hh = box.h / 2 + 6;
    const t = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
    return { x: dx * t, y: dy * t };
  }
}
