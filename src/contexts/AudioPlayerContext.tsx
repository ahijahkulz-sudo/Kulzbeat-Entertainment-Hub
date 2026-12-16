import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { CatalogueTrack } from '../types/kulzbeat';

export type RepeatMode = 'off' | 'all' | 'one';

interface AudioPlayerContextValue {
  currentTrack: CatalogueTrack | null;
  queue: CatalogueTrack[];
  isPlaying: boolean;
  isBuffering: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  repeatMode: RepeatMode;
  isShuffle: boolean;
  isExpanded: boolean;
  audioError: string | null;
  playTrack: (track: CatalogueTrack, queueList?: CatalogueTrack[]) => void;
  togglePlayPause: () => void;
  pauseForExternalAudio: () => void;
  seekTo: (seconds: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  playNext: () => void;
  playPrevious: () => void;
  cycleRepeat: () => void;
  toggleShuffle: () => void;
  setExpanded: (expanded: boolean) => void;
  clearTrack: () => void;
}

const AudioPlayerContext = createContext<AudioPlayerContextValue | undefined>(undefined);

export const AudioPlayerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [currentTrack, setCurrentTrack] = useState<CatalogueTrack | null>(null);
  const [queue, setQueue] = useState<CatalogueTrack[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [isShuffle, setIsShuffle] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  const repeatRef = useRef(repeatMode);
  const shuffleRef = useRef(isShuffle);
  const queueRef = useRef(queue);
  const currentTrackRef = useRef(currentTrack);

  useEffect(() => {
    repeatRef.current = repeatMode;
  }, [repeatMode]);

  useEffect(() => {
    shuffleRef.current = isShuffle;
  }, [isShuffle]);

  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  useEffect(() => {
    currentTrackRef.current = currentTrack;
  }, [currentTrack]);

  // Create single shared HTMLAudioElement instance
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'none';
    audio.volume = volume;
    audioRef.current = audio;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
    const onDurationChange = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const onWaiting = () => setIsBuffering(true);
    const onCanPlay = () => {
      setIsBuffering(false);
      setAudioError(null);
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onError = () => {
      setIsBuffering(false);
      setIsPlaying(false);
      setAudioError('Audio preview unavailable for this track.');
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('durationchange', onDurationChange);
    audio.addEventListener('loadedmetadata', onDurationChange);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('canplay', onCanPlay);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('error', onError);

    return () => {
      audio.pause();
      audio.src = '';
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('durationchange', onDurationChange);
      audio.removeEventListener('loadedmetadata', onDurationChange);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('canplay', onCanPlay);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('error', onError);
    };
  }, []);

  const playTrack = useCallback(
    (track: CatalogueTrack, queueList?: CatalogueTrack[]) => {
      const audio = audioRef.current;
      if (!audio) return;

      // Notify any standalone A/B comparator to pause
      window.dispatchEvent(new CustomEvent('kulzbeat-global-audio-start'));

      if (queueList && queueList.length > 0) {
        setQueue(queueList.filter((item) => Boolean(item.previewAudioUrl)));
      } else if (!queueRef.current.some((t) => t.id === track.id)) {
        setQueue((prev) => [track, ...prev]);
      }

      if (currentTrackRef.current?.id === track.id && audio.src) {
        if (audio.paused) {
          void audio.play().catch(() => {
            setAudioError('Playback blocked by browser policy. Tap play to continue.');
          });
        } else {
          audio.pause();
        }
        return;
      }

      setAudioError(null);
      setCurrentTime(0);
      setDuration(track.durationSeconds || 0);
      setCurrentTrack(track);

      if (!track.previewAudioUrl) {
        audio.pause();
        audio.removeAttribute('src');
        setIsPlaying(false);
        setAudioError('No audio preview URL configured for this item yet.');
        return;
      }

      setIsBuffering(true);
      audio.src = track.previewAudioUrl;
      audio.load();
      void audio
        .play()
        .then(() => {
          setIsBuffering(false);
        })
        .catch(() => {
          setIsBuffering(false);
          setIsPlaying(false);
          setAudioError('Unable to start audio playback.');
        });
    },
    [],
  );

  const playNext = useCallback(() => {
    const list = queueRef.current;
    const current = currentTrackRef.current;
    if (!current || list.length === 0) return;

    if (shuffleRef.current && list.length > 1) {
      const candidates = list.filter((t) => t.id !== current.id);
      const next = candidates[Math.floor(Math.random() * candidates.length)];
      if (next) playTrack(next);
      return;
    }

    const idx = list.findIndex((t) => t.id === current.id);
    if (idx === -1) {
      playTrack(list[0]);
      return;
    }
    const nextIdx = idx + 1;
    if (nextIdx < list.length) {
      playTrack(list[nextIdx]);
    } else if (repeatRef.current === 'all') {
      playTrack(list[0]);
    } else {
      setIsPlaying(false);
    }
  }, [playTrack]);

  const playPrevious = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }

    const list = queueRef.current;
    const current = currentTrackRef.current;
    if (!current || list.length === 0) return;

    const idx = list.findIndex((t) => t.id === current.id);
    const prevIdx = idx <= 0 ? list.length - 1 : idx - 1;
    if (list[prevIdx]) {
      playTrack(list[prevIdx]);
    }
  }, [playTrack]);

  // Handle track completion
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleEnded = () => {
      if (repeatRef.current === 'one') {
        audio.currentTime = 0;
        void audio.play().catch(() => {});
        return;
      }
      playNext();
    };

    audio.addEventListener('ended', handleEnded);
    return () => audio.removeEventListener('ended', handleEnded);
  }, [playNext]);

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrackRef.current) return;

    if (audio.paused) {
      window.dispatchEvent(new CustomEvent('kulzbeat-global-audio-start'));
      if (!audio.src && currentTrackRef.current.previewAudioUrl) {
        audio.src = currentTrackRef.current.previewAudioUrl;
      }
      void audio.play().catch(() => {
        setAudioError('Tap play again to authorize browser audio.');
      });
    } else {
      audio.pause();
    }
  }, []);

  const pauseForExternalAudio = useCallback(() => {
    const audio = audioRef.current;
    if (audio && !audio.paused) {
      audio.pause();
    }
  }, []);

  const seekTo = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const clamped = Math.max(0, Math.min(seconds, audio.duration || seconds));
    audio.currentTime = clamped;
    setCurrentTime(clamped);
  }, []);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
      audioRef.current.muted = clamped === 0;
    }
    setIsMuted(clamped === 0);
  }, []);

  const toggleMute = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const nextMuted = !audio.muted;
    audio.muted = nextMuted;
    setIsMuted(nextMuted);
  }, []);

  const cycleRepeat = useCallback(() => {
    setRepeatMode((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  }, []);

  const toggleShuffle = useCallback(() => {
    setIsShuffle((prev) => !prev);
  }, []);

  const clearTrack = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
    }
    setCurrentTrack(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setIsExpanded(false);
  }, []);

  return (
    <AudioPlayerContext.Provider
      value={{
        currentTrack,
        queue,
        isPlaying,
        isBuffering,
        currentTime,
        duration,
        volume,
        isMuted,
        repeatMode,
        isShuffle,
        isExpanded,
        audioError,
        playTrack,
        togglePlayPause,
        pauseForExternalAudio,
        seekTo,
        setVolume,
        toggleMute,
        playNext,
        playPrevious,
        cycleRepeat,
        toggleShuffle,
        setExpanded: setIsExpanded,
        clearTrack,
      }}
    >
      {children}
    </AudioPlayerContext.Provider>
  );
};

export function useAudioPlayer() {
  const ctx = useContext(AudioPlayerContext);
  if (!ctx) throw new Error('useAudioPlayer must be used within AudioPlayerProvider');
  return ctx;
}
