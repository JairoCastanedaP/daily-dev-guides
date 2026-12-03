/**
 * Compares what the learner said (Whisper transcript) with the target phrase
 * and produces a 0–100 score plus a status for every word of the phrase.
 */

export type WordStatus = 'ok' | 'close' | 'missed';

export interface WordResult {
  /** The word as written in the original phrase (with punctuation). */
  text: string;
  status: WordStatus;
  /** Paragraph index (texts can have several paragraphs separated by a blank line). */
  para: number;
}

export interface SpeakingResult {
  score: number;
  words: WordResult[];
  /** Words the learner said that are not in the phrase. */
  extra: string[];
}

const CONTRACTIONS: Record<string, string> = {
  "let's": 'let us', "i'm": 'i am', "i've": 'i have', "i'll": 'i will', "i'd": 'i would',
  "you're": 'you are', "you've": 'you have', "you'll": 'you will', "you'd": 'you would',
  "we're": 'we are', "we've": 'we have', "we'll": 'we will', "we'd": 'we would',
  "they're": 'they are', "they've": 'they have', "they'll": 'they will',
  "it's": 'it is', "it'll": 'it will', "that's": 'that is', "there's": 'there is',
  "what's": 'what is', "here's": 'here is', "he's": 'he is', "she's": 'she is',
  "don't": 'do not', "doesn't": 'does not', "didn't": 'did not', "can't": 'can not',
  "couldn't": 'could not', "won't": 'will not', "wouldn't": 'would not',
  "shouldn't": 'should not', "isn't": 'is not', "aren't": 'are not', "wasn't": 'was not',
  "weren't": 'were not', "haven't": 'have not', "hasn't": 'has not', "hadn't": 'had not',
  cannot: 'can not', "yesterday's": 'yesterday s',
};

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

/** 0–999 999 → English words ("120" → "one hundred twenty"). */
export function numberToWords(n: number): string {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '');
  if (n < 1000) {
    return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + numberToWords(n % 100) : '');
  }
  return numberToWords(Math.floor(n / 1000)) + ' thousand' + (n % 1000 ? ' ' + numberToWords(n % 1000) : '');
}

/** Lowercase tokens without punctuation; contractions expanded, numbers spelled out. */
export function normalize(text: string): string[] {
  let t = text.toLowerCase().replace(/[’‘`]/g, "'");
  t = t.replace(/(\d),(?=\d{3}\b)/g, '$1');
  t = t.replace(/(\d+)\s*%/g, '$1 percent');
  t = t.replace(/[a-z]+'[a-z]+/g, (w) => CONTRACTIONS[w] ?? w.replace(/'/g, ''));
  t = t.replace(/\d+/g, (d) => (Number(d) < 1_000_000 ? numberToWords(Number(d)) : d));
  t = t.replace(/[^a-z\s]/g, ' ');
  return t.split(/\s+/).filter(Boolean).map((w) => (w === 'cannot' ? 'can not' : w)).join(' ').split(' ').filter(Boolean);
}

/** Similarity between two words, 0–1 (1 = identical). */
function similarity(a: string, b: string): number {
  if (a === b) return 1;
  const m = a.length;
  const n = b.length;
  const d: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return 1 - d[n] / Math.max(m, n);
}

/**
 * Words at least this similar count as 'close' (e.g. blocked/block, cause/course).
 * Speech recognition makes small mistakes with technical words, so we are a bit tolerant.
 */
const CLOSE_SIMILARITY = 0.65;

/** 0 = same word, 0.5 = close, 1 = different. */
function pairCost(a: string, b: string): number {
  const sim = similarity(a, b);
  return sim === 1 ? 0 : sim >= CLOSE_SIMILARITY ? 0.5 : 1;
}

/** Extra cost of joining words, so a merge is only used when it explains the transcript better. */
const MERGE_PENALTY = 0.6;

/** One alignment step: how many target/spoken tokens it consumes and the result. */
interface Step {
  t: number;
  s: number;
  cost: number;
}

/**
 * Word-level alignment between target and spoken tokens (edit distance) with two
 * extra moves: one target word heard as two words ("endpoint" → "in point") and
 * two target words heard as one ("a backend" → "abakind").
 */
function align(target: string[], spoken: string[]): Step[] {
  const m = target.length;
  const n = spoken.length;
  const cost: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(Infinity));
  const back: (Step | null)[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(null));
  cost[0][0] = 0;
  for (let i = 0; i <= m; i++) {
    for (let j = 0; j <= n; j++) {
      if (i === 0 && j === 0) continue;
      const options: Step[] = [];
      if (i > 0 && j > 0) options.push({ t: 1, s: 1, cost: pairCost(target[i - 1], spoken[j - 1]) });
      if (i > 0) options.push({ t: 1, s: 0, cost: 1 });
      if (j > 0) options.push({ t: 0, s: 1, cost: 1 });
      if (i > 0 && j > 1) {
        const c = pairCost(target[i - 1], spoken[j - 2] + spoken[j - 1]);
        if (c < 1) options.push({ t: 1, s: 2, cost: c + MERGE_PENALTY });
      }
      if (i > 1 && j > 0) {
        const c = pairCost(target[i - 2] + target[i - 1], spoken[j - 1]);
        if (c < 1) options.push({ t: 2, s: 1, cost: c * 2 + MERGE_PENALTY });
      }
      for (const option of options) {
        const total = cost[i - option.t][j - option.s] + option.cost;
        if (total < cost[i][j]) {
          cost[i][j] = total;
          back[i][j] = option;
        }
      }
    }
  }
  const steps: Step[] = [];
  let i = m;
  let j = n;
  while (i > 0 || j > 0) {
    const step = back[i][j]!;
    steps.unshift(step);
    i -= step.t;
    j -= step.s;
  }
  return steps;
}

/** Pads audio with silence so the recognizer doesn't cut the first or last word. */
export function padWithSilence(samples: Float32Array, seconds = 0.4, rate = 16000): Float32Array {
  const pad = Math.round(seconds * rate);
  const out = new Float32Array(samples.length + pad * 2);
  out.set(samples, pad);
  return out;
}

export function scoreSpeaking(targetPhrase: string, transcript: string): SpeakingResult {
  // Keep the original words for display, and remember which normalized tokens belong to each one
  const displayWords: string[] = [];
  const paraOf: number[] = [];
  targetPhrase.split(/\n\s*\n/).forEach((paragraph, p) => {
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      displayWords.push(word);
      paraOf.push(p);
    }
  });
  const target: string[] = [];
  const owner: number[] = [];
  displayWords.forEach((word, index) => {
    for (const token of normalize(word)) {
      target.push(token);
      owner.push(index);
    }
  });
  const spoken = normalize(transcript);

  const tokenStatus: WordStatus[] = [];
  const extra: string[] = [];
  let ti = 0;
  let si = 0;
  for (const step of align(target, spoken)) {
    if (step.t === 0) {
      extra.push(spoken[si]);
    } else {
      const status: WordStatus =
        step.s === 0 ? 'missed' : step.cost === 0 ? 'ok' : step.cost < 1 || step.t + step.s > 2 ? 'close' : 'missed';
      for (let k = 0; k < step.t; k++) tokenStatus[ti + k] = status;
    }
    ti += step.t;
    si += step.s;
  }

  const words: WordResult[] = displayWords.map((text, index) => {
    const statuses = tokenStatus.filter((_, k) => owner[k] === index);
    const status: WordStatus = statuses.length === 0 || statuses.every((s) => s === 'ok')
      ? 'ok'
      : statuses.includes('missed') ? 'missed' : 'close';
    return { text, status, para: paraOf[index] };
  });

  const ok = tokenStatus.filter((s) => s === 'ok').length;
  const close = tokenStatus.filter((s) => s === 'close').length;
  const denominator = target.length + extra.length * 0.5;
  const score = denominator ? Math.round((100 * (ok + close * 0.5)) / denominator) : 0;
  return { score: Math.max(0, Math.min(100, score)), words, extra };
}
