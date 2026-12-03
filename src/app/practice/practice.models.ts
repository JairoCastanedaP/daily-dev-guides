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
