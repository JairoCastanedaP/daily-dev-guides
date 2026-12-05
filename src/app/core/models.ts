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

export type WidgetType = 'flow' | 'flashcards' | 'phrases' | 'uml' | 'http' | 'interview' | 'sql';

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

/* ---------- UML class diagram widget ---------- */

export type UmlKind = 'class' | 'interface' | 'abstract' | 'enum' | 'client';

/** A class box. x/y are the top-left corner in the canvas (default width 600). */
export interface UmlClass {
  id: string;
  name: string;
  kind?: UmlKind;
  x: number;
  y: number;
  /** Fixed width; computed from the texts when missing. */
  w?: number;
  fields?: string[];
  methods?: string[];
}

/**
 * extends: solid line + hollow triangle · implements: dashed line + hollow triangle
 * uses / creates: dashed line + open arrow (dependency) · association: solid line + open arrow
 * has: hollow diamond at "from" (aggregation) · composes: filled diamond at "from" (composition)
 */
export type UmlRelationType = 'extends' | 'implements' | 'uses' | 'creates' | 'association' | 'has' | 'composes';

export interface UmlRelation {
  from: string;
  to: string;
  type: UmlRelationType;
  label?: string;
  /** Shifts the line sideways (px), to draw two relations between the same classes. */
  offset?: number;
}

export interface UmlStep {
  /** Classes highlighted in this step (the rest are dimmed). */
  focus?: string[];
  /** Relations highlighted in this step, written "from>to". */
  links?: string[];
  text: string;
  code?: string;
}

export interface UmlDiagram {
  title: string;
  width?: number;
  /** Build mode: a class appears the first time a step focuses it. */
  build?: boolean;
  classes: UmlClass[];
  relations: UmlRelation[];
  steps: UmlStep[];
}

/* ---------- HTTP exchange widget ---------- */

export interface HttpMessage {
  /** Request only. */
  method?: string;
  url?: string;
  /** Response only. */
  status?: number;
  statusText?: string;
  headers?: Record<string, string>;
  body?: string;
}

export interface HttpStep {
  side: 'request' | 'response';
  /** Line(s) to highlight: "start", "header:Content-Type", "body". Empty = the whole message. */
  target?: string | string[];
  text: string;
}

export interface HttpExchange {
  /** Tab label, e.g. "Create an order". */
  label: string;
  request: HttpMessage;
  response: HttpMessage;
  steps: HttpStep[];
}

export interface HttpDiagram {
  title: string;
  client?: string;
  server?: string;
  exchanges: HttpExchange[];
}

/** A table of data shown by the SQL widget. NULL is written as null. */
export interface SqlTable {
  name: string;
  columns: string[];
  rows: (string | number | null)[][];
}

/** One step of an animated SQL query. */
export interface SqlStep {
  /** Indexes of the query lines to highlight. */
  lines?: number[];
  text: string;
  /** Rows that pass (green) and rows that are filtered out (dimmed), per table name. */
  keep?: Record<string, number[]>;
  drop?: Record<string, number[]>;
  /** Colored groups of rows per table (GROUP BY, or matching rows of a JOIN): table -> [[rows of group 0], ...]. */
  groups?: Record<string, number[][]>;
  /** Cells to highlight: table -> [[row, column], ...]. */
  cells?: Record<string, [number, number][]>;
  /** Replaces the source tables from this step on (e.g. after an UPDATE). */
  tables?: SqlTable[];
  /** The (partial) result so far. */
  result?: SqlTable;
  /** Group color of each result row, matching "groups". */
  resultGroups?: (number | null)[];
}

export interface SqlQuery {
  /** Tab label, e.g. "Filter". */
  label: string;
  sql: string;
  /** Source tables for this query (names from the diagram), in order. */
  tables: string[];
  steps: SqlStep[];
}

export interface SqlDiagram {
  title: string;
  tables: SqlTable[];
  queries: SqlQuery[];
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
