export type TopicStatus = 'ready' | 'soon';

/** Optional Spanish texts for catalog entries. */
export interface Localized {
  es?: { title?: string; summary?: string; description?: string };
}

export type TopicLevel = 'basic' | 'intermediate' | 'advanced';

/** English practice material a topic provides (files in its folder). */
export type PracticeKind = 'phrases' | 'speaking' | 'vocabulary' | 'writing' | 'listening';

export interface Topic extends Localized {
  id: string;
  title: string;
  summary: string;
  status: TopicStatus;
  level?: TopicLevel;
  /** Files available for English Practice: phrases.json, speaking.json, vocabulary.json… */
  practice?: PracticeKind[];
}

export interface Section extends Localized {
  id: string;
  title: string;
  description: string;
  topics: Topic[];
}

export interface Catalog {
  sections: Section[];
}

/* ---------- Guide segments and widgets ---------- */

export type WidgetType = 'flow' | 'flashcards' | 'phrases';

export type GuideSegment =
  | { kind: 'html'; html: string }
  | { kind: 'widget'; type: WidgetType; src: string };

/** A box in a flow diagram. x/y are optional coordinates in a 600-wide canvas. */
export interface FlowNode {
  id: string;
  label: string;
  sub?: string;
  x?: number;
  y?: number;
}

export interface FlowStep {
  from: string;
  to: string;
  /** Short label drawn next to the arrow, e.g. a method call. */
  label?: string;
  /** Explanation shown under the diagram. */
  text: string;
  code?: string;
}

/** Horizontal colored stripe behind the nodes, e.g. a layer or a ring. */
export interface FlowBand {
  label: string;
  from: number;
  to: number;
  tone?: 'blue' | 'green' | 'red' | 'yellow';
}

export interface FlowDiagram {
  title: string;
  layout?: 'vertical' | 'horizontal';
  /** Box width in canvas units (default 230). */
  nodeWidth?: number;
  bands?: FlowBand[];
  nodes: FlowNode[];
  steps: FlowStep[];
}

export interface Flashcard {
  front: string;
  back: string;
  example?: string;
}

export interface FlashcardDeck {
  title: string;
  cards: Flashcard[];
}

/** A useful English phrase with its meaning, for the phrases widget. */
export interface Phrase {
  en: string;
  es: string;
  /** Optional grammar or usage note. */
  note?: string;
  /** Optional pre-generated audio file, relative to the topic folder (e.g. "audio/x.mp3"). */
  audio?: string;
}

export interface PhraseGroup {
  title: string;
  phrases: Phrase[];
}

export interface PhraseBook {
  title: string;
  groups: PhraseGroup[];
}

/* ---------- Quiz ---------- */

export interface QuizQuestion {
  id: number;
  question: string;
  /** Optional code snippet shown under the question. */
  code?: string;
  options: string[];
  /** Index (0-based) of the correct option. */
  answer: number;
  /** Why the correct answer is correct (and the others are not). */
  explanation: string;
}

export interface Quiz {
  title: string;
  questions: QuizQuestion[];
}

export interface QuizAttempt {
  score: number;
  total: number;
  date: string;
}

export interface TopicProgress {
  best: QuizAttempt;
  last: QuizAttempt;
}
