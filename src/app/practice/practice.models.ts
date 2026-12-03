/** A phrase ready to be practiced, with its topic and resolved audio URL. */
export interface PracticePhrase {
  topicId: string;
  topicTitle: string;
  en: string;
  es: string;
  note?: string;
  /** Absolute URL of the model recording, if any. */
  audioUrl?: string;
}
