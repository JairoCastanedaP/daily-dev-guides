import { Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { LanguageService } from '../../core/language.service';
import { WordTiming, splitWords, wordTimings } from './word-timing';

const RATES = [1, 0.75, 1.25];
const SKIP = 5;

/** Only one player sounds at a time. */
const players = new Set<AudioPlayer>();
let stopShortAudio: (() => void) | null = null;

/** Lets the short-phrase helper (game-utils) stop the players and be stopped by them. */
export function registerShortAudio(stop: () => void): void {
  stopShortAudio = stop;
}

export function pauseAllPlayers(): void {
  players.forEach((p) => p.pause());
}

/**
 * Playback bar: play/pause, restart, ±5 s, stop, seek and speed.
 * While it plays it emits the index of the word being spoken (`word`), so the parent
 * can highlight it; -1 when nothing is playing.
 */
@Component({
  selector: 'app-audio-player',
  template: `
    @let t = i18n.t();
    <div class="audio-player" [class.playing]="playing()" role="group" [attr.aria-label]="label() || t.apLabel">
      <button type="button" class="ap-play" [attr.aria-label]="playing() ? t.apPause : t.apPlay" (click)="toggle()">
        {{ playing() ? '❚❚' : '▶' }}
      </button>
      <div class="ap-buttons">
        <button type="button" class="ap-btn" [title]="t.apRestart" [attr.aria-label]="t.apRestart" (click)="restart()">⏮</button>
        <button type="button" class="ap-btn" [title]="t.apBack" [attr.aria-label]="t.apBack" [disabled]="!src()" (click)="skip(-skipSeconds)">↺5</button>
        <button type="button" class="ap-btn" [title]="t.apForward" [attr.aria-label]="t.apForward" [disabled]="!src()" (click)="skip(skipSeconds)">5↻</button>
        <button type="button" class="ap-btn" [title]="t.apStop" [attr.aria-label]="t.apStop" (click)="stop()">⏹</button>
      </div>
      <input
        class="ap-seek"
        type="range"
        min="0"
        step="0.05"
        [max]="duration() || 0"
        [value]="time()"
        [disabled]="!src() || !duration()"
        [attr.aria-label]="t.apSeek"
        [style.--pct.%]="duration() ? (time() / duration()) * 100 : 0"
        (input)="seek(+$any($event.target).value)"
      />
      <span class="ap-time">{{ format(time()) }} / {{ format(duration()) }}</span>
      <button type="button" class="ap-rate" [title]="t.apSpeed" [disabled]="!src()" (click)="nextRate()">{{ rate() }}×</button>
    </div>
  `,
})
export class AudioPlayer {
  /** MP3 URL. Without it, the browser voice reads `text` (play/stop only). */
  readonly src = input<string | undefined>();
  /** The text that is spoken (for the word highlight and the browser voice). */
  readonly text = input<string>('');
  readonly label = input<string>('');
  /** Compute word timings for the highlight. */
  readonly highlight = input(true);
  readonly word = output<number>();

  protected readonly i18n = inject(LanguageService);
  protected readonly skipSeconds = SKIP;
  protected readonly playing = signal(false);
  protected readonly time = signal(0);
  protected readonly duration = signal(0);
  protected readonly rate = signal(1);
  private readonly timings = signal<WordTiming[] | null>(null);
  /** Word spoken by the browser voice (fallback without MP3). */
  private readonly ttsWord = signal(-1);

  private audio: HTMLAudioElement | null = null;
  private frame = 0;

  /** Current word: the last one that has started. */
  private readonly current = computed(() => {
    if (!this.src()) return this.ttsWord();
    const timings = this.timings();
    const time = this.time();
    if (!timings || (!this.playing() && time === 0)) return -1;
    let index = -1;
    for (let i = 0; i < timings.length && timings[i].start <= time + 0.04; i++) index = i;
    return index;
  });

  constructor() {
    players.add(this);
    // A new source: stop the old audio and prepare the new one
    effect(() => {
      const src = this.src();
      const text = this.text();
      const highlight = this.highlight();
      untracked(() => this.load(src, text, highlight));
    });
    effect(() => {
      const index = this.current();
      untracked(() => this.word.emit(index));
    });
    inject(DestroyRef).onDestroy(() => {
      this.stop();
      this.audio = null;
      players.delete(this);
    });
  }

  protected toggle(): void {
    if (this.playing()) this.pause();
    else this.play();
  }

  play(): void {
    players.forEach((p) => p !== this && p.pause());
    stopShortAudio?.();
    if (!this.src()) {
      this.speak();
      return;
    }
    const audio = this.audio;
    if (!audio) return;
    if (audio.ended) audio.currentTime = 0;
    audio.playbackRate = this.rate();
    audio.play().catch(() => this.playing.set(false));
  }

  pause(): void {
    if (!this.src()) {
      this.stopSpeech();
      return;
    }
    this.audio?.pause();
  }

  protected stop(): void {
    this.pause();
    if (this.audio) this.audio.currentTime = 0;
    this.time.set(0);
  }

  protected restart(): void {
    if (this.audio) this.audio.currentTime = 0;
    this.time.set(0);
    this.play();
  }

  protected skip(seconds: number): void {
    if (!this.audio) return;
    this.seek(Math.min(Math.max(0, this.audio.currentTime + seconds), this.duration()));
  }

  protected seek(seconds: number): void {
    if (!this.audio) return;
    this.audio.currentTime = seconds;
    this.time.set(seconds);
  }

  protected nextRate(): void {
    const rate = RATES[(RATES.indexOf(this.rate()) + 1) % RATES.length];
    this.rate.set(rate);
    if (this.audio) this.audio.playbackRate = rate;
  }

  protected format(seconds: number): string {
    const s = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds || 0)) : 0;
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  private load(src: string | undefined, text: string, highlight: boolean): void {
    this.audio?.pause();
    this.stopSpeech();
    cancelAnimationFrame(this.frame);
    this.playing.set(false);
    this.time.set(0);
    this.duration.set(0);
    this.timings.set(null);
    this.audio = null;
    if (!src) return;

    const audio = new Audio(src);
    audio.preload = 'metadata';
    audio.preservesPitch = true;
    audio.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(audio.duration)) this.duration.set(audio.duration);
      // Recorded WebM has no duration until it is read: jump to the end to make the browser compute it
      else audio.currentTime = 1e9;
    });
    audio.addEventListener('durationchange', () => {
      if (!Number.isFinite(audio.duration)) return;
      this.duration.set(audio.duration);
      if (audio.paused && audio.currentTime >= audio.duration - 0.01) audio.currentTime = 0;
    });
    audio.addEventListener('play', () => {
      this.playing.set(true);
      this.tick();
    });
    audio.addEventListener('pause', () => {
      this.playing.set(false);
      cancelAnimationFrame(this.frame);
      this.time.set(audio.currentTime);
    });
    audio.addEventListener('ended', () => {
      this.playing.set(false);
      this.time.set(0);
    });
    audio.addEventListener('seeked', () => this.time.set(audio.currentTime));
    this.audio = audio;

    if (highlight && text) {
      wordTimings(src, text).then((t) => {
        if (this.audio === audio) this.timings.set(t);
      });
    }
  }

  /** Smooth time updates (timeupdate only fires ~4 times per second). */
  private tick(): void {
    const audio = this.audio;
    if (!audio || audio.paused) return;
    this.time.set(audio.currentTime);
    this.frame = requestAnimationFrame(() => this.tick());
  }

  /** Fallback: the browser voice, with word boundaries for the highlight. */
  private speak(): void {
    if (typeof speechSynthesis === 'undefined') return;
    speechSynthesis.cancel();
    const text = this.text();
    // Start offset of every word, to map the voice's charIndex to a word index
    const starts: number[] = [];
    const flat = splitWords(text).map((w) => w.text).join(' ');
    let offset = 0;
    for (const w of flat.split(' ')) {
      starts.push(offset);
      offset += w.length + 1;
    }
    const u = new SpeechSynthesisUtterance(flat);
    u.lang = 'en-US';
    u.rate = 0.95 * this.rate();
    u.onboundary = (e) => {
      let index = 0;
      while (index + 1 < starts.length && starts[index + 1] <= e.charIndex) index++;
      this.ttsWord.set(index);
    };
    u.onend = () => {
      this.playing.set(false);
      this.ttsWord.set(-1);
    };
    this.playing.set(true);
    speechSynthesis.speak(u);
  }

  private stopSpeech(): void {
    if (!this.src() && this.playing() && typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    if (!this.src()) this.playing.set(false);
    this.ttsWord.set(-1);
  }
}
