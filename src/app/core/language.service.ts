import { Injectable, computed, signal } from '@angular/core';

export type Lang = 'en' | 'es';

const STORAGE_KEY = 'ddg.lang';

/** UI texts. Study content (guides, quizzes, widgets) lives in /public/content. */
const TEXTS = {
  en: {
    switchTo: 'Español',
    switchToLabel: 'Switch to Spanish',
    soon: 'soon',
    roadmap: 'Roadmap',
    published: 'published',
    done: 'done',
    toggleNav: 'Toggle navigation',
    toggleTheme: 'Toggle theme',
    // Home
    eyebrow: 'One topic a day',
    intro:
      'Short study guides on systems engineering, written in English. Read the guide, check the examples, then take the 10-question quiz to test what you learned.',
    bestScore: 'Best score',
    notStarted: 'Not started',
    comingSoon: 'Coming soon',
    todayTopic: "Today's topic",
    todayNext: 'Your next topic is ready.',
    todayReview: 'You have finished every available topic. Review the one with the lowest score:',
    start: 'Start →',
    available: 'available',
    completed: 'completed',
    topicsWord: 'topics',
    basic: 'Basic',
    intermediate: 'Intermediate',
    advanced: 'Advanced',
    // Guide
    loadingGuide: 'Loading guide…',
    guideNotFound: 'Guide not found',
    guideNotFoundText: 'This topic does not have a guide yet.',
    backToTopics: 'Back to all topics',
    takeQuiz: 'Take the quiz (10 questions) →',
    allTopics: 'All topics',
    notTranslated: 'This content is not available in Spanish yet, so it is shown in English.',
    // Quiz
    quiz: 'Quiz',
    loadingQuiz: 'Loading quiz…',
    noQuiz: 'This topic does not have a quiz yet.',
    quizIntro:
      'Choose one answer per question. You will get your score and an explanation for every answer at the end.',
    bestSoFar: 'Your best score so far:',
    correctPct: '% correct',
    reviewBelow: 'Review every answer and its justification below.',
    question: 'Question',
    of: 'of',
    correct: 'Correct',
    incorrect: 'Incorrect',
    correctAnswer: 'Correct answer:',
    youChose: 'you chose',
    tryAgain: 'Try again',
    backToGuide: 'Back to the guide',
    submit: 'Submit answers',
    gradeExcellent: 'Excellent',
    gradeExcellentMsg: 'You master this topic. Great job!',
    gradeGood: 'Good',
    gradeGoodMsg: 'Solid understanding. Review the explanations of the questions you missed.',
    gradeFair: 'Fair',
    gradeFairMsg: 'You are getting there. Re-read the guide and try again tomorrow.',
    gradeLow: 'Keep practicing',
    gradeLowMsg: 'Read the guide again slowly, focusing on the examples, and retake the quiz.',
    // Widgets
    animation: 'Animation',
    step: 'Step',
    back: '◀ Back',
    next: 'Next ▶',
    play: '▶ Play',
    pause: '❚❚ Pause',
    replay: '↺ Replay',
    goToStep: 'Go to step',
    loadError: 'Could not load this content.',
    flashcards: 'Flashcards',
    flashcardsHint: 'Read the word, try to say its meaning out loud, then click to check.',
    tapToFlip: 'tap to flip',
    shuffle: '⤮ Shuffle',
    showAll: 'Show all',
    hideAll: 'Hide all',
    revealed: 'revealed',
    phrases: 'Phrases',
    phrasesHint: 'Press 🔊 to hear each phrase, repeat it out loud, then check the meaning.',
    listen: 'Listen',
    slow: 'Slow',
    normal: 'Normal',
    speed: 'Speed:',
    meaning: 'Meaning',
    showAllMeanings: 'Show all meanings',
    hideAllMeanings: 'Hide all meanings',
    noAudio: 'Your browser does not support speech, but you can still read the phrases.',
    audioFailed:
      'This browser has no English voice installed, so the audio cannot play. Try Chrome, Edge, Firefox or your phone.',
  },
  es: {
    switchTo: 'English',
    switchToLabel: 'Cambiar a inglés',
    soon: 'pronto',
    roadmap: 'Ruta de estudio',
    published: 'publicados',
    done: 'hechos',
    toggleNav: 'Abrir o cerrar navegación',
    toggleTheme: 'Cambiar tema',
    eyebrow: 'Un tema al día',
    intro:
      'Guías cortas de ingeniería de sistemas. Lee la guía, revisa los ejemplos y luego responde el quiz de 10 preguntas para comprobar lo que aprendiste.',
    bestScore: 'Mejor puntaje',
    notStarted: 'Sin empezar',
    comingSoon: 'Próximamente',
    todayTopic: 'Tema de hoy',
    todayNext: 'Tu siguiente tema está listo.',
    todayReview: 'Terminaste todos los temas disponibles. Repasa el de menor puntaje:',
    start: 'Empezar →',
    available: 'disponibles',
    completed: 'completados',
    topicsWord: 'temas',
    basic: 'Básico',
    intermediate: 'Intermedio',
    advanced: 'Avanzado',
    loadingGuide: 'Cargando guía…',
    guideNotFound: 'Guía no encontrada',
    guideNotFoundText: 'Este tema todavía no tiene guía.',
    backToTopics: 'Volver a todos los temas',
    takeQuiz: 'Responder el quiz (10 preguntas) →',
    allTopics: 'Todos los temas',
    notTranslated: 'Este contenido aún no está traducido al español, por eso se muestra en inglés.',
    quiz: 'Quiz',
    loadingQuiz: 'Cargando quiz…',
    noQuiz: 'Este tema todavía no tiene quiz.',
    quizIntro:
      'Elige una respuesta por pregunta. Al final verás tu puntaje y la justificación de cada respuesta.',
    bestSoFar: 'Tu mejor puntaje hasta ahora:',
    correctPct: '% de aciertos',
    reviewBelow: 'Revisa abajo cada respuesta y su justificación.',
    question: 'Pregunta',
    of: 'de',
    correct: 'Correcta',
    incorrect: 'Incorrecta',
    correctAnswer: 'Respuesta correcta:',
    youChose: 'elegiste',
    tryAgain: 'Intentar de nuevo',
    backToGuide: 'Volver a la guía',
    submit: 'Enviar respuestas',
    gradeExcellent: 'Excelente',
    gradeExcellentMsg: 'Dominas este tema. ¡Muy bien!',
    gradeGood: 'Bien',
    gradeGoodMsg: 'Buen nivel. Revisa la explicación de las preguntas que fallaste.',
    gradeFair: 'Regular',
    gradeFairMsg: 'Vas por buen camino. Vuelve a leer la guía e inténtalo mañana.',
    gradeLow: 'Sigue practicando',
    gradeLowMsg: 'Lee la guía otra vez con calma, fijándote en los ejemplos, y repite el quiz.',
    animation: 'Animación',
    step: 'Paso',
    back: '◀ Atrás',
    next: 'Siguiente ▶',
    play: '▶ Reproducir',
    pause: '❚❚ Pausa',
    replay: '↺ Repetir',
    goToStep: 'Ir al paso',
    loadError: 'No se pudo cargar este contenido.',
    flashcards: 'Tarjetas',
    flashcardsHint:
      'Lee la palabra en inglés, intenta decir su significado en voz alta y haz clic para comprobar.',
    tapToFlip: 'clic para voltear',
    shuffle: '⤮ Barajar',
    showAll: 'Mostrar todas',
    hideAll: 'Ocultar todas',
    revealed: 'reveladas',
    phrases: 'Frases',
    phrasesHint: 'Presiona 🔊 para escuchar cada frase, repítela en voz alta y luego revisa el significado.',
    listen: 'Escuchar',
    slow: 'Lento',
    normal: 'Normal',
    speed: 'Velocidad:',
    meaning: 'Significado',
    showAllMeanings: 'Mostrar todos los significados',
    hideAllMeanings: 'Ocultar todos los significados',
    noAudio: 'Tu navegador no soporta audio de voz, pero igual puedes leer las frases.',
    audioFailed:
      'Este navegador no tiene una voz en inglés instalada, así que el audio no puede sonar. Prueba con Chrome, Edge, Firefox o tu celular.',
  },
} as const;

export type TextKey = keyof (typeof TEXTS)['en'];

@Injectable({ providedIn: 'root' })
export class LanguageService {
  readonly lang = signal<Lang>(this.load());

  /** Current UI dictionary: use as `i18n.t().takeQuiz`. */
  readonly t = computed(() => TEXTS[this.lang()]);

  constructor() {
    document.documentElement.lang = this.lang();
  }

  toggle(): void {
    const next: Lang = this.lang() === 'en' ? 'es' : 'en';
    this.lang.set(next);
    document.documentElement.lang = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }

  private load(): Lang {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'es' ? 'es' : 'en';
    } catch {
      return 'en';
    }
  }
}
