'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Moon, Music2, Pause, Play, SkipForward, Snowflake, Volume2, VolumeX } from 'lucide-react';
import { audioEngine, type AudioTrackInfo } from '@/lib/audio-engine';
import { useLanguage } from '@/lib/i18n';

interface AudioPlayerProps {
  musicEnabledDefault: boolean;
  customAudioUrl: string | null;
  animationsEnabled: boolean;
  onToggleAnimations: (enabled: boolean) => void;
}

const PREF_KEY = 'mls_ui_prefs_v1';

export function AudioPlayer({
  musicEnabledDefault,
  customAudioUrl,
  animationsEnabled,
  onToggleAnimations,
}: AudioPlayerProps) {
  const { locale } = useLanguage();
  const isEn = locale === 'en';
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.45);
  const [volumeOpen, setVolumeOpen] = useState(false);
  const [currentTrack, setCurrentTrack] = useState<AudioTrackInfo>(() =>
    audioEngine.getCurrentTrack()
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const volumeControlRef = useRef<HTMLDivElement | null>(null);
  const userPausedRef = useRef(false);

  const shouldAutoStart = (): boolean => {
    if (!musicEnabledDefault || userPausedRef.current) return false;
    try {
      const raw = localStorage.getItem(PREF_KEY);
      const prefs = raw ? (JSON.parse(raw) as { musicWanted?: boolean; muted?: boolean }) : {};
      if (prefs.musicWanted === false || prefs.muted === true) return false;
    } catch {
      // Ignore storage errors in restricted webviews
    }
    return true;
  };

  useEffect(() => {
    audioEngine.setCustomAudioUrl(customAudioUrl);
    setCurrentTrack(audioEngine.getCurrentTrack());
  }, [customAudioUrl]);

  useEffect(() => {
    return audioEngine.subscribeTrackChange(setCurrentTrack);
  }, []);

  useEffect(() => {
    if (!volumeOpen) return;

    const handleOutsidePointerDown = (e: PointerEvent) => {
      if (
        volumeControlRef.current &&
        e.target instanceof Node &&
        !volumeControlRef.current.contains(e.target)
      ) {
        setVolumeOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setVolumeOpen(false);
      }
    };

    window.addEventListener('pointerdown', handleOutsidePointerDown, { capture: true });
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handleOutsidePointerDown, { capture: true });
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [volumeOpen]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PREF_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          muted?: boolean;
          volume?: number;
          musicWanted?: boolean;
        };
        if (typeof parsed.muted === 'boolean') {
          setIsMuted(parsed.muted);
          audioEngine.setMuted(parsed.muted);
        }
        if (typeof parsed.volume === 'number') {
          setVolume(parsed.volume);
          audioEngine.setVolume(parsed.volume);
        }
      }
    } catch {
      // Ignore storage errors in restricted webviews
    }
  }, []);

  useEffect(() => {
    if (!shouldAutoStart()) return;

    let cancelled = false;
    let gestureInFlight = false;
    const events = ['click', 'touchend', 'keydown'] as const;

    const removeListeners = () => {
      events.forEach((evt) => {
        window.removeEventListener(evt, handleGesture, { capture: true });
      });
    };

    const attemptStart = async (fromGesture: boolean) => {
      if (cancelled || !shouldAutoStart()) return;
      if (fromGesture && gestureInFlight) return;
      if (fromGesture) gestureInFlight = true;
      let started = false;
      try {
        started = await audioEngine.tryAutoStartMusic();
      } finally {
        if (fromGesture) gestureInFlight = false;
      }
      if (cancelled) {
        if (started && userPausedRef.current) {
          audioEngine.stopMusic();
        }
        return;
      }
      if (started) {
        setIsPlaying(true);
        removeListeners();
      }
    };

    const handleGesture = (e: Event) => {
      if (
        containerRef.current &&
        e.target instanceof Node &&
        containerRef.current.contains(e.target)
      ) {
        return;
      }
      void attemptStart(true);
    };

    events.forEach((evt) => {
      window.addEventListener(evt, handleGesture, { capture: true, passive: true });
    });

    void attemptStart(false);

    return () => {
      cancelled = true;
      removeListeners();
    };
  }, [musicEnabledDefault, customAudioUrl]);

  const savePrefs = (patch: { muted?: boolean; volume?: number; musicWanted?: boolean }) => {
    try {
      const raw = localStorage.getItem(PREF_KEY);
      const curr = raw ? JSON.parse(raw) : {};
      localStorage.setItem(PREF_KEY, JSON.stringify({ ...curr, ...patch }));
    } catch {
      // Ignore
    }
  };

  const togglePlay = () => {
    if (isPlaying) {
      userPausedRef.current = true;
      audioEngine.stopMusic();
      setIsPlaying(false);
      savePrefs({ musicWanted: false });
    } else {
      userPausedRef.current = false;
      const ok = audioEngine.startMusic();
      setIsPlaying(ok);
      savePrefs({ musicWanted: true });
    }
  };

  const handleNextTrack = () => {
    userPausedRef.current = false;
    const ok = audioEngine.nextTrack();
    if (ok) {
      setIsPlaying(true);
      savePrefs({ musicWanted: true });
    }
  };

  const applyVolumeLevel = (next: number) => {
    const clamped = Math.max(0, Math.min(1, next));
    if (clamped <= 0) {
      setVolume(0);
      setIsMuted(true);
      audioEngine.setVolume(0);
      audioEngine.setMuted(true);
      savePrefs({ volume: 0, muted: true });
    } else {
      setVolume(clamped);
      setIsMuted(false);
      audioEngine.setVolume(clamped);
      audioEngine.setMuted(false);
      savePrefs({ volume: clamped, muted: false });
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    applyVolumeLevel(Number(e.target.value));
  };

  const trackLabel = currentTrack.artist
    ? `${currentTrack.title} - ${currentTrack.artist}`
    : currentTrack.title;
  const fullTrackText = `${isEn ? 'Now playing' : 'Đang phát'}: ${trackLabel}`;
  const canSkipTrack = audioEngine.hasMultipleTracks();

  return (
    <div
      ref={containerRef}
      className="sticky bottom-3 z-40 ml-auto mr-3 mt-4 w-fit max-w-[calc(100vw-1.5rem)] safe-pb sm:mr-5"
      role="region"
      aria-label={isEn ? 'Christmas music and visual effects controls' : 'Điều khiển nhạc Giáng sinh và hiệu ứng'}
    >
      <div className="flex items-center gap-1 rounded-full border border-[#C7A66B]/45 bg-[#FAF6EF]/92 px-2 py-1.5 shadow-[0_12px_30px_-10px_rgba(107,81,68,0.28)] backdrop-blur-md sm:gap-1.5 sm:px-2.5">
        <button
          type="button"
          onClick={togglePlay}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#234D3C] text-[#FAF6EF] transition hover:bg-[#31644F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234D3C]"
          aria-label={
            isPlaying
              ? isEn
                ? 'Pause Christmas music'
                : 'Tạm dừng nhạc Giáng sinh'
              : isEn
              ? 'Play Christmas music'
              : 'Phát nhạc Giáng sinh'
          }
          title={
            isPlaying
              ? isEn
                ? 'Pause music'
                : 'Tạm dừng nhạc'
              : isEn
              ? 'Play Christmas music'
              : 'Phát nhạc Giáng sinh'
          }
        >
          {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />}
        </button>

        {canSkipTrack && (
          <button
            type="button"
            onClick={handleNextTrack}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#6B5144] transition hover:bg-[#F3ECE0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234D3C]"
            aria-label={isEn ? 'Skip to next track' : 'Chuyển sang bản nhạc tiếp theo'}
            title={isEn ? 'Next track' : 'Chuyển bài tiếp theo'}
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
        )}

        <div
          className="flex flex-col justify-center leading-tight"
          title={fullTrackText}
        >
          <div className="flex items-center gap-1 text-[#B08A45]">
            <Music2 className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
            <span className="text-[9.5px] font-normal tracking-wide sm:text-[10px]">
              {isEn ? 'Now playing' : 'Đang phát'}
            </span>
          </div>
          <div className="mls-marquee-viewport w-[128px] sm:w-[215px]">
            <div
              key={trackLabel}
              className="mls-marquee-track text-[11px] font-semibold text-[#234D3C] sm:text-xs"
            >
              <span data-testid="audio-track-label" className="inline-block pr-8">
                {trackLabel}
              </span>
              <span className="mls-marquee-dup inline-block pr-8" aria-hidden="true">
                {trackLabel}
              </span>
            </div>
          </div>
        </div>

        <div ref={volumeControlRef} className="relative flex items-center">
          <button
            type="button"
            onClick={() => setVolumeOpen((prev) => !prev)}
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234D3C] ${
              volumeOpen ? 'bg-[#F3ECE0] text-[#234D3C]' : 'text-[#6B5144] hover:bg-[#F3ECE0]'
            }`}
            aria-label={isEn ? 'Adjust volume' : 'Điều chỉnh âm lượng'}
            aria-expanded={volumeOpen}
            title={isEn ? 'Adjust volume' : 'Điều chỉnh âm lượng'}
          >
            {isMuted || volume === 0 ? (
              <VolumeX className="h-4 w-4 text-[#9E3545]" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>

          {volumeOpen && (
            <div
              role="group"
              aria-label={isEn ? 'Volume slider' : 'Thanh trượt âm lượng'}
              className="absolute bottom-full right-0 z-50 mb-2 flex items-center gap-2 rounded-full border border-[#C7A66B]/45 bg-[#FAF6EF]/96 px-3 py-2 shadow-[0_12px_30px_-10px_rgba(107,81,68,0.32)] backdrop-blur-md"
            >
              <button
                type="button"
                onClick={() => applyVolumeLevel(0)}
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[#9E3545] transition hover:bg-[#9E3545]/10"
                aria-label={isEn ? 'Mute' : 'Tắt tiếng'}
                title={isEn ? 'Drag left or click to mute' : 'Kéo hết sang trái hoặc nhấn để tắt tiếng'}
              >
                <VolumeX className="h-3.5 w-3.5" />
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                aria-label={isEn ? 'Background music volume' : 'Âm lượng nhạc nền'}
                className="h-2 w-28 cursor-pointer touch-none accent-[#234D3C]"
              />
              <span className="w-8 shrink-0 text-right text-[11px] font-semibold tabular-nums text-[#6B5144]">
                {isMuted || volume === 0 ? (isEn ? 'Off' : 'Tắt') : `${Math.round(volume * 100)}%`}
              </span>
            </div>
          )}
        </div>

        <span className="h-4 w-px shrink-0 bg-[#C7A66B]/35" aria-hidden="true" />

        <button
          type="button"
          onClick={() => onToggleAnimations(!animationsEnabled)}
          className={`flex h-8 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234D3C] sm:px-3 sm:text-xs ${
            animationsEnabled
              ? 'bg-[#234D3C]/12 text-[#234D3C] ring-1 ring-[#234D3C]/25 hover:bg-[#234D3C]/20'
              : 'bg-[#F3ECE0] text-[#6B5144] ring-1 ring-[#6B5144]/20 hover:bg-[#E8DFD1]'
          }`}
          title={
            animationsEnabled
              ? isEn
                ? 'Switch to Calm mode'
                : 'Chuyển sang chế độ Tĩnh lặng'
              : isEn
              ? 'Enable Snowfall mode'
              : 'Bật chế độ Tuyết rơi'
          }
        >
          {animationsEnabled ? (
            <Snowflake className="h-3.5 w-3.5 text-[#234D3C]" />
          ) : (
            <Moon className="h-3.5 w-3.5 text-[#6B5144]" />
          )}
          <span>
            {animationsEnabled ? (isEn ? 'Snowfall' : 'Tuyết rơi') : isEn ? 'Calm' : 'Tĩnh lặng'}
          </span>
        </button>
      </div>
    </div>
  );
}
