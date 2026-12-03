import { Injectable, computed, signal } from '@angular/core';

const STORAGE_KEY = 'ddg.practice.v1';

/** Daily XP target. */
export const DAILY_GOAL = 50;

/** Days until the next review for each Leitner box (box 1 = 1 day … box 6 = 30 days). */
const BOX_INTERVALS = [0, 1, 2, 4, 7, 15, 30];

export interface SrsCard {
  /** Leitner box, 1 (new / failed) to 6 (well known). */
  box: number;
  /** Next review date, YYYY-MM-DD. */
  due: string;
  /** Day the card was studied for the first time (limits new cards per day). */
  since?: string;
}

interface PracticeState {
  xp: number;
  /** XP earned per day (YYYY-MM-DD). */
  days: Record<string, number>;
  /** Spaced repetition state per vocabulary card key. */
  srs: Record<string, SrsCard>;
  /** Best result per game id. */
  best: Record<string, number>;
}

export function today(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** XP needed to reach a level: 0, 100, 300, 600, 1000, … */
function xpForLevel(level: number): number {
  return 50 * level * (level - 1);
}

/**
 * Gamification shared by all English Practice activities:
 * XP, levels, daily goal, day streak and spaced-repetition boxes.
 * Everything is stored in the browser (localStorage).
 */
@Injectable({ providedIn: 'root' })
export class PracticeProgressService {
  private readonly state = signal<PracticeState>(this.load());

  readonly xp = computed(() => this.state().xp);
  readonly todayXp = computed(() => this.state().days[today()] ?? 0);
  readonly dailyGoal = DAILY_GOAL;

  readonly level = computed(() => {
    const xp = this.xp();
    let level = 1;
    while (xp >= xpForLevel(level + 1)) level++;
    const from = xpForLevel(level);
    const to = xpForLevel(level + 1);
    return { level, progress: (xp - from) / (to - from), toNext: to - xp };
  });

  /** Consecutive days with practice, counting today or (if not yet) yesterday. */
  readonly streak = computed(() => {
    const days = this.state().days;
    let offset = days[today()] ? 0 : -1;
    let count = 0;
    while (days[today(offset)]) {
      count++;
      offset--;
    }
    return count;
  });

  addXp(amount: number): void {
    if (amount <= 0) return;
    const day = today();
    this.update((s) => ({
      ...s,
      xp: s.xp + amount,
      days: { ...s.days, [day]: (s.days[day] ?? 0) + amount },
    }));
  }

  best(gameId: string): number | undefined {
    return this.state().best[gameId];
  }

  saveBest(gameId: string, value: number): void {
    if ((this.state().best[gameId] ?? -1) >= value) return;
    this.update((s) => ({ ...s, best: { ...s.best, [gameId]: value } }));
  }

  // ---------- Spaced repetition (Leitner boxes) ----------

  srs(key: string): SrsCard | undefined {
    return this.state().srs[key];
  }

  /** Keys that are due today (or never reviewed). */
  dueKeys(keys: string[]): string[] {
    const t = today();
    return keys.filter((k) => {
      const card = this.state().srs[k];
      return !card || card.due <= t;
    });
  }

  /** How many of these cards were studied for the first time today. */
  newToday(keys: string[]): number {
    const t = today();
    return keys.filter((k) => this.state().srs[k]?.since === t).length;
  }

  /** Records a review: known → next box, forgotten → back to box 1 (review tomorrow). */
  review(key: string, known: boolean): void {
    const previous = this.state().srs[key];
    const current = previous?.box ?? 0;
    const box = known ? Math.min(current + 1, BOX_INTERVALS.length - 1) : 1;
    const card: SrsCard = { box, due: today(BOX_INTERVALS[box]), since: previous?.since ?? today() };
    this.update((s) => ({ ...s, srs: { ...s.srs, [key]: card } }));
  }

  private update(fn: (s: PracticeState) => PracticeState): void {
    this.state.update(fn);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state()));
    } catch {
      // storage unavailable: progress lives in memory only
    }
  }

  private load(): PracticeState {
    const empty: PracticeState = { xp: 0, days: {}, srs: {}, best: {} };
    try {
      return { ...empty, ...JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') };
    } catch {
      return empty;
    }
  }
}
