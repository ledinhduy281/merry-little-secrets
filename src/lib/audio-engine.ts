'use client';

/**
 * Studio joyful piano instrumental playlist + Web Audio synthesizer fallback & SFX.
 * Plays upbeat warm piano pieces (~4 minutes 50 seconds total loop)
 * with optional admin customAudioUrl override and Web Audio gift/reveal chimes.
 */

export interface AudioTrackInfo {
  src: string;
  title: string;
  artist: string;
}

const DEFAULT_PLAYLIST: readonly AudioTrackInfo[] = [
  {
    src: '/audio/heartwarming-piano.m4a',
    title: 'Heartwarming',
    artist: 'Kevin MacLeod',
  },
  {
    src: '/audio/bright-wish-piano.m4a',
    title: 'Bright Wish',
    artist: 'Kevin MacLeod',
  },
  {
    src: '/audio/troika-tchaikovsky.m4a',
    title: 'Troika',
    artist: 'Tchaikovsky',
  },
];

const SYNTH_FALLBACK_TRACK: AudioTrackInfo = {
  src: '',
  title: 'Winter Waltz',
  artist: 'Piano',
};

class ChristmasAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private loopTimer: number | null = null;
  private trackAudio: HTMLAudioElement | null = null;
  private playlist: AudioTrackInfo[] = [...DEFAULT_PLAYLIST];
  private playlistIndex = 0;
  private activeSourceKey = 'default';
  private useSynthFallback = false;
  private trackListeners = new Set<(track: AudioTrackInfo) => void>();

  private isPlaying = false;
  private isMuted = false;
  private volume = 0.45;
  private step = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyVolume();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private notifyTrackChange(): void {
    const current = this.getCurrentTrack();
    this.trackListeners.forEach((listener) => listener(current));
  }

  public getCurrentTrack(): AudioTrackInfo {
    if (this.useSynthFallback) {
      return SYNTH_FALLBACK_TRACK;
    }
    return this.playlist[this.playlistIndex] ?? this.playlist[0] ?? DEFAULT_PLAYLIST[0];
  }

  public subscribeTrackChange(listener: (track: AudioTrackInfo) => void): () => void {
    this.trackListeners.add(listener);
    return () => {
      this.trackListeners.delete(listener);
    };
  }

  public hasMultipleTracks(): boolean {
    return this.playlist.length > 1 && !this.useSynthFallback;
  }

  public nextTrack(): boolean {
    if (this.playlist.length === 0) return false;
    this.playlistIndex = (this.playlistIndex + 1) % this.playlist.length;
    this.useSynthFallback = false;
    this.notifyTrackChange();

    const next = this.playlist[this.playlistIndex] ?? this.playlist[0];
    if (!next) return false;

    const audio = this.ensureTrackAudio();
    if (audio) {
      audio.src = next.src;
      audio.load();
      this.applyVolume();
      this.isPlaying = true;
      void audio.play().catch(() => {
        this.isPlaying = false;
      });
      return true;
    }

    return this.startMusic();
  }

  private ensureTrackAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || this.useSynthFallback) return null;
    if (!this.trackAudio) {
      const current = this.playlist[this.playlistIndex] ?? this.playlist[0];
      const audio = new Audio(current.src);
      audio.preload = 'auto';
      audio.loop = this.playlist.length === 1;
      audio.muted = this.isMuted;
      audio.volume = Math.max(0, Math.min(1, this.volume));

      audio.addEventListener('ended', () => {
        if (!this.isPlaying || this.playlist.length <= 1) return;
        this.playlistIndex = (this.playlistIndex + 1) % this.playlist.length;
        this.notifyTrackChange();
        const next = this.playlist[this.playlistIndex] ?? this.playlist[0];
        audio.src = next.src;
        audio.load();
        void audio.play().catch(() => {
          this.isPlaying = false;
        });
      });

      audio.addEventListener('error', () => {
        if (this.useSynthFallback) return;
        this.useSynthFallback = true;
        this.trackAudio = null;
        this.notifyTrackChange();
        if (this.isPlaying) {
          const ctx = this.ensureContext();
          if (ctx) {
            this.startSynthLoop();
          } else {
            this.isPlaying = false;
          }
        }
      });

      this.trackAudio = audio;
    }
    return this.trackAudio;
  }

  private applyVolume(): void {
    const effective = this.isMuted ? 0 : this.volume;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(effective, this.ctx.currentTime, 0.04);
    }
    if (this.trackAudio) {
      this.trackAudio.muted = this.isMuted;
      this.trackAudio.volume = Math.max(0, Math.min(1, this.volume));
    }
  }

  public setCustomAudioUrl(url: string | null): void {
    const clean = url?.trim() || null;
    const nextKey = clean ?? 'default';
    if (nextKey === this.activeSourceKey) return;

    this.activeSourceKey = nextKey;
    this.playlist = clean
      ? [{ src: clean, title: 'Event Soundtrack', artist: '' }]
      : [...DEFAULT_PLAYLIST];
    this.playlistIndex = 0;
    this.useSynthFallback = false;
    this.notifyTrackChange();

    if (this.trackAudio) {
      this.trackAudio.pause();
      this.trackAudio.src = '';
      this.trackAudio = null;
    }

    if (this.isPlaying) {
      const audio = this.ensureTrackAudio();
      if (audio) {
        this.applyVolume();
        void audio.play().catch(() => {
          this.isPlaying = false;
        });
      }
    }
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    this.applyVolume();
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    this.applyVolume();
  }

  public getState() {
    return {
      isPlaying: this.isPlaying,
      isMuted: this.isMuted,
      volume: this.volume,
    };
  }

  private startSynthLoop(): void {
    if (this.loopTimer !== null) return;
    if (!this.ctx || !this.musicGain) return;

    this.isPlaying = true;
    this.step = 0;

    // Warm winter waltz notes in F major (Hz): gentle felt-piano arpeggio + music box melody
    const progression: Array<{ bass: number; arp: number[]; melody?: number }> = [
      { bass: 174.61, arp: [261.63, 329.63, 349.23], melody: 523.25 }, // Fmaj7
      { bass: 174.61, arp: [261.63, 349.23, 440.0], melody: 587.33 },
      { bass: 146.83, arp: [220.0, 261.63, 349.23], melody: 659.25 }, // Dm7
      { bass: 146.83, arp: [220.0, 293.66, 349.23], melody: 523.25 },
      { bass: 116.54, arp: [233.08, 293.66, 349.23], melody: 440.0 }, // Bbmaj7
      { bass: 116.54, arp: [233.08, 293.66, 440.0], melody: 466.16 },
      { bass: 130.81, arp: [261.63, 329.63, 392.0], melody: 523.25 }, // C7/C6
      { bass: 130.81, arp: [233.08, 261.63, 329.63], melody: 392.0 },
    ];

    const playBar = () => {
      if (!this.isPlaying || !this.ctx || !this.musicGain || this.ctx.state !== 'running') {
        return;
      }
      const bar = progression[this.step % progression.length];
      const now = this.ctx.currentTime + 0.03;

      // Soft felt-piano bass
      this.playWarmNote(bar.bass, now, 1.45, 0.08, 'sine');
      // Arpeggio notes
      bar.arp.forEach((freq, idx) => {
        this.playWarmNote(freq, now + idx * 0.28, 0.9, 0.045, 'triangle');
      });
      // Delicate music-box sparkle
      if (bar.melody) {
        this.playWarmNote(bar.melody, now + 0.14, 1.15, 0.035, 'sine');
      }

      this.step += 1;
    };

    playBar();
    this.loopTimer = window.setInterval(playBar, 1650);
  }

  public startMusic(): boolean {
    if (this.isPlaying) {
      if (this.trackAudio && !this.trackAudio.paused) return true;
      if (this.useSynthFallback && this.ctx?.state === 'running') return true;
    }

    const audio = this.ensureTrackAudio();
    if (audio) {
      this.applyVolume();
      this.isPlaying = true;
      void audio.play().catch(() => {
        this.isPlaying = false;
      });
      return true;
    }

    const ctx = this.ensureContext();
    if (!ctx) return false;

    this.startSynthLoop();
    return true;
  }

  public async tryAutoStartMusic(): Promise<boolean> {
    const audio = this.ensureTrackAudio();
    if (audio) {
      if (!audio.paused && this.isPlaying) {
        return true;
      }
      this.applyVolume();
      try {
        await audio.play();
        this.isPlaying = true;
        return true;
      } catch {
        this.isPlaying = false;
        return false;
      }
    }

    if (this.ctx && this.ctx.state === 'running' && this.isPlaying) {
      return true;
    }

    const ctx = this.ensureContext();
    if (!ctx) return false;

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }

    if ((ctx.state as string) !== 'running') {
      return false;
    }

    this.startSynthLoop();
    return true;
  }

  public stopMusic(): void {
    this.isPlaying = false;
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    if (this.trackAudio) {
      this.trackAudio.pause();
    }
  }

  private playWarmNote(
    freq: number,
    startTime: number,
    duration: number,
    peakGain: number,
    type: OscillatorType
  ): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  public playSoftClick(): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.05);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.05, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playGiftShake(): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    [330, 392, 493.88].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.0001, now + i * 0.09);
      gain.gain.linearRampToValueAtTime(0.06, now + i * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.16);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.18);
    });
  }

  public playRevealChime(): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    // Sparkling Fmaj9 bell arpeggio
    const notes = [523.25, 659.25, 783.99, 880.0, 1046.5, 1318.5];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.08, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.35);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 1.4);
    });
  }
}

export const audioEngine = new ChristmasAudioEngine();
