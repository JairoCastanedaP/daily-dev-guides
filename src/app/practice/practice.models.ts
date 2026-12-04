/** Index (or indexes) of the topic's phrase groups an item belongs to. Without it: the whole topic. */
export type Subtopic = number | number[];

/** A phrase ready to be practiced, with its topic and resolved audio URL. */
export interface PracticePhrase {
  topicId: string;
  topicTitle: string;
  en: string;
  es: string;
  note?: string;
  /** Absolute URL of the model recording, if any. */
  audioUrl?: string;
  /** Title of longer texts (hard level). */
  title?: string;
  /** Subtopic: index of the topic's phrase group it belongs to. */
  sub?: Subtopic;
}

export type SpeakingLevel = 'easy' | 'medium' | 'hard';

/** speaking.json: longer texts for the medium and hard speaking levels. */
export interface SpeakingBook {
  medium: SpeakingText[];
  hard: SpeakingText[];
}

export interface SpeakingText {
  id: string;
  en: string;
  es: string;
  title?: string;
  titleEs?: string;
  audio?: string;
  /** Subtopic (index of the phrase group). */
  sub?: Subtopic;
}

/** A vocabulary card (from the topics' vocabulary.json), used by the games. */
export interface PracticeCard {
  /** Unique key: topicId/front. */
  key: string;
  topicId: string;
  /** The English word or expression. */
  front: string;
  /** Its meaning (English definition, or Spanish in the Spanish version). */
  back: string;
  example?: string;
}

export type GameId = 'quiz' | 'dictation' | 'builder' | 'gap' | 'memory' | 'review';

/* ---------- Writing (writing.json) ---------- */

/** "Fix the sentence": a typical mistake and its accepted corrections. */
export interface FixItem {
  id: string;
  wrong: string;
  /** Accepted answers (the first one is shown as the model). */
  correct: string[];
  explanation: string;
  explanationEs?: string;
  /** Subtopic (index of the phrase group). */
  sub?: Subtopic;
}

export interface ChecklistItem {
  label: string;
  labelEs?: string;
  /** Lowercase words/expressions; the item is ticked when the text contains any of them. */
  keywords: string[];
}

/** Guided writing: a real work situation, a checklist and a model answer. */
export interface GuidedPrompt {
  id: string;
  title: string;
  titleEs?: string;
  situation: string;
  situationEs?: string;
  minWords: number;
  checklist: ChecklistItem[];
  model: string;
  /** Subtopic (index of the phrase group). */
  sub?: Subtopic;
}

export interface WritingBook {
  fix: FixItem[];
  guided: GuidedPrompt[];
}

export interface PracticeFix extends FixItem {
  topicId: string;
  topicTitle: string;
}

export interface PracticeGuided extends GuidedPrompt {
  topicId: string;
  topicTitle: string;
}

/* ---------- Listening (listening.json) ---------- */

export interface ListeningQuestion {
  q: string;
  options: string[];
  /** Index of the correct option. */
  answer: number;
  explain?: string;
}

/** Comprehension questions about one of the topic's speaking texts (by id). */
export interface ListeningItem {
  id: string;
  textId: string;
  questions: ListeningQuestion[];
  /** Subtopic; defaults to the subtopic of its text. */
  sub?: Subtopic;
}

export interface ListeningBook {
  items: ListeningItem[];
}

/** A listening exercise ready to play: text + audio + questions. */
export interface PracticeListening {
  id: string;
  topicId: string;
  topicTitle: string;
  title?: string;
  en: string;
  es: string;
  audioUrl?: string;
  questions: ListeningQuestion[];
  sub?: Subtopic;
}
