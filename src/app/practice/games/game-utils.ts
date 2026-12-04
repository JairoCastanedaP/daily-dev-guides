/** Small helpers shared by the English games. */
import { pauseAllPlayers, registerShortAudio } from '../audio/audio-player';

export function shuffle<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function sample<T>(items: readonly T[], count: number): T[] {
  return shuffle(items).slice(0, count);
}

/** Lowercase word without surrounding punctuation ("Let's," → "let's"). */
export function cleanWord(word: string): string {
  return word.toLowerCase().replace(/^[^a-z0-9']+|[^a-z0-9']+$/gi, '');
}

/** Words that are too common to be good "fill the gap" targets. */
export const STOPWORDS = new Set([
  'the', 'and', 'but', 'for', 'with', 'this', 'that', 'there', 'from', 'into', 'about', 'your', 'you',
  'have', 'has', 'was', 'were', 'are', 'can', 'could', 'would', 'should', 'will', 'what', 'when',
  'then', 'than', 'they', 'them', 'their', 'here', 'just', 'some', 'like', 'very', 'it\'s', 'let\'s',
  'i\'m', 'i\'ll', 'i\'ve', 'i\'d', 'we\'re', 'it', 'is', 'to', 'of', 'in', 'on', 'a', 'an', 'my',
]);

let player: HTMLAudioElement | null = null;

/** Plays a phrase: its MP3 if available, otherwise the browser voice. */
export function playPhrase(text: string, audioUrl?: string, slow = false): void {
  stopPhrase();
  pauseAllPlayers();
  if (audioUrl) {
    player = new Audio(audioUrl);
    player.playbackRate = slow ? 0.75 : 1;
    player.preservesPitch = true;
    player.play().catch(() => speak(text, slow));
  } else {
    speak(text, slow);
  }
}

export function stopPhrase(): void {
  player?.pause();
  player = null;
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
}

function speak(text: string, slow: boolean): void {
  if (typeof speechSynthesis === 'undefined') return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US';
  u.rate = slow ? 0.7 : 0.95;
  speechSynthesis.speak(u);
}

registerShortAudio(stopPhrase);
