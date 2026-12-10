'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Moon, Music2, Pause, Play, SkipForward, Snowflake, Volume2, VolumeX } from 'lucide-react';
import { audioEngine, type AudioTrackInfo } from '@/lib/audio-engine';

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
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.45);
  const [expanded, setExpanded] = useState(false);
  const [currentTrack, setCurrentTrack] = useState<AudioTrackInfo>(() =>
    audioEngine.getCurrentTrack()
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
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

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    audioEngine.setMuted(next);
    savePrefs({ muted: next });
  };

  const handleNextTrack = () => {
    userPausedRef.current = false;
    const ok = audioEngine.nextTrack();
    if (ok) {
      setIsPlaying(true);
      savePrefs({ musicWanted: true });
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = Number(e.target.value);
    setVolume(next);
    audioEngine.setVolume(next);
    if (next > 0 && isMuted) {
      setIsMuted(false);
      audioEngine.setMuted(false);
      savePrefs({ volume: next, muted: false });
    } else {
      savePrefs({ volume: next });
    }
  };

  const trackLabel = currentTrack.artist
    ? `${currentTrack.title} - ${currentTrack.artist}`
    : currentTrack.title;
  const canSkipTrack = audioEngine.hasMultipleTracks();

  return (
    <div
      ref={containerRef}
      className="sticky bottom-3 z-40 ml-auto mr-3 mt-4 w-fit max-w-[calc(100vw-1.5rem)] safe-pb sm:mr-5"
      role="region"
      aria-label="Điều khiển nhạc Giáng sinh và hiệu ứng"
    >
      <div className="flex items-center gap-1.5 rounded-full border border-[#C7A66B]/45 bg-[#FAF6EF]/92 px-2.5 py-1.5 shadow-[0_12px_30px_-10px_rgba(107,81,68,0.28)] backdrop-blur-md">
        <button
          type="button"
          onClick={togglePlay}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#234D3C] text-[#FAF6EF] transition hover:bg-[#31644F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234D3C]"
          aria-label={isPlaying ? 'Tạm dừng nhạc Giáng sinh' : 'Phát nhạc Giáng sinh'}
          title={isPlaying ? 'Tạm dừng nhạc' : 'Phát nhạc Giáng sinh'}
        >
          {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />}
        </button>

        {canSkipTrack && (
          <button
            type="button"
            onClick={handleNextTrack}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#6B5144] transition hover:bg-[#F3ECE0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234D3C]"
            aria-label="Chuyển sang bản nhạc tiếp theo"
            title="Chuyển bài tiếp theo"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
        )}

        <div className="flex min-w-0 items-center gap-1 px-1" title={trackLabel}>
          <Music2 className="hidden h-3 w-3 shrink-0 text-[#C7A66B] sm:inline" aria-hidden="true" />
          <span
            data-testid="audio-track-label"
            className="max-w-[115px] truncate text-[11px] font-medium text-[#234D3C] sm:max-w-[205px] sm:text-xs"
          >
            {trackLabel}
          </span>
        </div>

        <button
          type="button"
          onClick={toggleMute}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#6B5144] transition hover:bg-[#F3ECE0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234D3C]"
          aria-label={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          title={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
        >
          {isMuted || volume === 0 ? (
            <VolumeX className="h-4 w-4 text-[#9E3545]" />
          ) : (
            <Volume2 className="h-4 w-4" />
          )}
        </button>

        {expanded && (
          <div className="flex items-center gap-2 pr-1">
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={isMuted ? 0 : volume}
              onChange={handleVolumeChange}
              aria-label="Âm lượng nhạc nền"
              className="h-1.5 w-20 cursor-pointer accent-[#234D3C]"
            />
          </div>
        )}

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="hidden shrink-0 items-center rounded-full px-2 py-1 text-xs font-medium text-[#6B5144] transition hover:bg-[#F3ECE0] sm:inline-flex"
          aria-expanded={expanded}
        >
          {expanded ? 'Thu gọn' : 'Âm lượng'}
        </button>

        <span className="h-4 w-px shrink-0 bg-[#C7A66B]/35" aria-hidden="true" />

        <button
          type="button"
          onClick={() => onToggleAnimations(!animationsEnabled)}
          className={`flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[11px] font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234D3C] sm:text-xs ${
            animationsEnabled
              ? 'bg-[#234D3C]/12 text-[#234D3C] ring-1 ring-[#234D3C]/25 hover:bg-[#234D3C]/20'
              : 'bg-[#F3ECE0] text-[#6B5144] ring-1 ring-[#6B5144]/20 hover:bg-[#E8DFD1]'
          }`}
          title={animationsEnabled ? 'Chuyển sang chế độ Tĩnh lặng' : 'Bật chế độ Tuyết rơi'}
        >
          {animationsEnabled ? (
            <Snowflake className="h-3.5 w-3.5 text-[#234D3C]" />
          ) : (
            <Moon className="h-3.5 w-3.5 text-[#6B5144]" />
          )}
          <span>{animationsEnabled ? 'Tuyết rơi' : 'Tĩnh lặng'}</span>
        </button>
      </div>
    </div>
  );
}
