/** Data model of the English lessons (public/content/lessons). */

/** A text with its Spanish translation. `say` marks it as spoken: then it has an `audio` path. */
export interface Line {
  en: string;
  es?: string;
  say?: boolean;
  /** MP3 path relative to the content folder. */
  audio?: string;
}

interface BaseSlide {
  kicker: Line;
  instruction?: Line;
}

export interface IntroSlide extends BaseSlide {
  type: 'intro';
  title: Line;
  art: string;
  objectivesTitle: Line;
  objectives: Line[];
}

export interface WarmupSlide extends BaseSlide {
  type: 'warmup';
  question: Line;
  pictures: { art: string; label: Line }[];
  frames: Line[];
  model: Line & { title: Line };
}

export interface MatchSlide extends BaseSlide {
  type: 'match';
  pairs: { word: Line; def: Line }[];
  /** Display order of the definitions (indexes into `pairs`). */
  order: number[];
}

export interface FillSlide extends BaseSlide {
  type: 'fill';
  bank: string[];
  items: { before: string; answer: string; after: string; line: Line }[];
  question: Line;
}

export interface GrammarSlide extends BaseSlide {
  type: 'grammar';
  explain: Line;
  examples: Line[];
  exercises: { prompt: Line; answers: string[]; hint: Line }[];
  free: Line;
}

export interface IdiomSlide extends BaseSlide {
  type: 'idiom';
  idiom: Line;
  art: string;
  choices: Line[];
  answer: number;
  example: Line;
  question: Line;
}

export interface ReadingSlide extends BaseSlide {
  type: 'reading';
  art: string;
  text: Line;
  glossary: { w: string; es: string }[];
  checks: { q: Line; answer: boolean }[];
  discuss: Line[];
}

export interface ListeningSlide extends BaseSlide {
  type: 'listening';
  art: string;
  audio: Line;
  questions: { q: Line; options: Line[]; answer: number }[];
}

export interface ProjectSlide extends BaseSlide {
  type: 'project';
  art: string;
  situation: Line;
  guide: Line[];
  phrases: Line[];
  minWords: number;
  checklist: { label: Line; keywords: string[] }[];
  model: Line;
}

export interface WrapupSlide extends BaseSlide {
  type: 'wrapup';
  prompts: Line[];
}

export type Slide =
  | IntroSlide
  | WarmupSlide
  | MatchSlide
  | FillSlide
  | GrammarSlide
  | IdiomSlide
  | ReadingSlide
  | ListeningSlide
  | ProjectSlide
  | WrapupSlide;

export interface Lesson {
  id: string;
  title: Line;
  level: string;
  minutes: number;
  slides: Slide[];
}

export interface LessonCard {
  id: string;
  icon: string;
  color: string;
  title: Line;
  subtitle: Line;
  level: string;
  status: 'ready' | 'soon';
  slides?: number;
}

/** Score of one interactive slide. */
export interface SlideScore {
  got: number;
  total: number;
}
