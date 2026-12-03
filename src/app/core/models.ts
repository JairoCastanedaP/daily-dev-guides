export type TopicStatus = 'ready' | 'soon';

export interface Topic {
  id: string;
  title: string;
  summary: string;
  status: TopicStatus;
}

export interface Section {
  id: string;
  title: string;
  description: string;
  topics: Topic[];
}

export interface Catalog {
  sections: Section[];
}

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
