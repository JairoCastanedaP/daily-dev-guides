import { Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, map, of, switchMap } from 'rxjs';
import { ContentService } from '../../core/content.service';
import { LanguageService } from '../../core/language.service';
import { SqlDiagram, SqlStep, SqlTable } from '../../core/models';

interface Token {
  text: string;
  kind: 'kw' | 'str' | 'num' | 'cm' | 'fn' | '';
}

const AUTOPLAY_MS = 3400;
const KEYWORDS = new Set(
  ('SELECT FROM WHERE AND OR NOT IN IS NULL AS ON JOIN INNER LEFT RIGHT FULL OUTER CROSS GROUP BY HAVING ORDER ASC DESC ' +
    'LIMIT OFFSET FETCH FIRST ROWS ONLY INSERT INTO VALUES UPDATE SET DELETE DISTINCT LIKE BETWEEN EXISTS UNION ALL CASE WHEN ' +
    'THEN ELSE END WITH CREATE INDEX TABLE PRIMARY KEY FOREIGN REFERENCES BEGIN COMMIT ROLLBACK EXPLAIN ANALYZE ' +
    'TRANSACTION ISOLATION LEVEL FOR SHARE').split(' '),
);
const FUNCTIONS = new Set(['COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'COALESCE', 'UPPER', 'LOWER', 'ROUND']);

/**
 * Animated SQL query: the source tables are shown next to the query, and each step highlights
 * a clause, marks the rows it keeps, drops or groups, and builds the result little by little.
 */
@Component({
  selector: 'app-sql-query',
  templateUrl: './sql-query.html',
})
export class SqlQueryWidget {
  readonly src = input.required<string>();

  private readonly content = inject(ContentService);
  protected readonly i18n = inject(LanguageService);

  protected readonly diagram = toSignal(
    combineLatest([toObservable(this.src), toObservable(this.i18n.lang)]).pipe(
      switchMap(([src, lang]) =>
        this.content.getJson<SqlDiagram>(src, lang).pipe(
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

  protected readonly query = computed(() => this.diagram()?.queries[this.tab()]);
  protected readonly current = computed<SqlStep | undefined>(() => this.query()?.steps[this.step()]);
  protected readonly total = computed(() => this.query()?.steps.length ?? 0);
  protected readonly isLast = computed(() => this.step() >= this.total() - 1);

  protected readonly sqlLines = computed(() => (this.query()?.sql ?? '').split('\n').map((l) => this.tokens(l)));
  private readonly activeLines = computed(() => new Set(this.current()?.lines ?? []));

  /** The source tables at this step: the latest "tables" override, or the diagram tables. */
  protected readonly tables = computed<SqlTable[]>(() => {
    const q = this.query();
    const d = this.diagram();
    if (!q || !d) return [];
    let source = d.tables;
    for (let i = 0; i <= this.step(); i++) {
      const override = q.steps[i]?.tables;
      if (override) source = override;
    }
    return q.tables.map((name) => source.find((t) => t.name === name)).filter((t): t is SqlTable => !!t);
  });

  /** The latest result at or before this step. */
  protected readonly result = computed(() => {
    const q = this.query();
    if (!q) return undefined;
    for (let i = this.step(); i >= 0; i--) {
      const s = q.steps[i];
      if (s?.result) return { table: s.result, groups: s.resultGroups ?? [], fresh: i === this.step() };
    }
    return undefined;
  });

  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    effect(() => {
      this.tab();
      untracked(() => this.step.set(0));
    });
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  protected lineClass(i: number): string {
    return this.activeLines().has(i) ? 'sql-line hl' : this.activeLines().size ? 'sql-line dim' : 'sql-line';
  }

  protected rowClass(table: string, row: number): string {
    const s = this.current();
    if (!s) return '';
    const out: string[] = [];
    if (s.keep?.[table]?.includes(row)) out.push('keep');
    if (s.drop?.[table]?.includes(row)) out.push('drop');
    const g = s.groups?.[table]?.findIndex((rows) => rows.includes(row)) ?? -1;
    if (g >= 0) out.push('g' + (g % 6));
    return out.join(' ');
  }

  protected cellOn(table: string, row: number, col: number): boolean {
    return !!this.current()?.cells?.[table]?.some(([r, c]) => r === row && c === col);
  }

  protected resultRowClass(i: number): string {
    const g = this.result()?.groups[i];
    return g === null || g === undefined ? '' : 'g' + (g % 6);
  }

  protected isNull(v: unknown): boolean {
    return v === null;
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

  /** A tiny SQL highlighter: keywords, functions, strings, numbers and -- comments. */
  private tokens(line: string): Token[] {
    const out: Token[] = [];
    const re = /(--.*$)|('(?:[^']|'')*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*)|(\s+)|(.)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(line))) {
      if (m[1]) out.push({ text: m[1], kind: 'cm' });
      else if (m[2]) out.push({ text: m[2], kind: 'str' });
      else if (m[3]) out.push({ text: m[3], kind: 'num' });
      else if (m[4]) {
        const up = m[4];
        out.push({ text: up, kind: KEYWORDS.has(up) ? 'kw' : FUNCTIONS.has(up) ? 'fn' : '' });
      } else out.push({ text: m[0], kind: '' });
    }
    return out.length ? out : [{ text: ' ', kind: '' }];
  }
}
