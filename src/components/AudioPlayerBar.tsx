import React from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAudioPlayer } from '../contexts/AudioPlayerContext';
import { formatDuration } from '../lib/validation';
import { ArtworkImage } from './ArtworkImage';

export const AudioPlayerBar: React.FC = () => {
  const {
    currentTrack,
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
    togglePlayPause,
    seekTo,
    setVolume,
    toggleMute,
    playNext,
    playPrevious,
    cycleRepeat,
    toggleShuffle,
    setExpanded,
    clearTrack,
  } = useAudioPlayer();

  if (!currentTrack) return null;

  const effectiveDuration = duration || currentTrack.durationSeconds || 1;
  const progressPercent = Math.min(100, Math.max(0, (currentTime / effectiveDuration) * 100));

  return (
    <>
      {/* Persistent Mini-Player: sits above Mobile Bottom Nav on mobile, bottom bar on desktop */}
      <div
        className="fixed left-0 right-0 bottom-14 lg:bottom-0 lg:left-64 z-30 border-t border-black/10 dark:border-white/10 bg-white/95 dark:bg-[#181818]/95 backdrop-blur-md transition-colors"
        role="region"
        aria-label="Global audio player"
      >
        {/* Top thin interactive progress hairline */}
        <div className="w-full h-1 bg-black/10 dark:bg-white/10 relative">
          <div
            className="h-full bg-[#FACC15] transition-all duration-100"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="px-3 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Left: Track artwork & info (tapping opens Full-Screen Player) */}
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="flex items-center gap-3 min-w-0 flex-1 text-left group"
            aria-label="Open full-screen audio player"
          >
            <div className="w-11 h-11 rounded-lg overflow-hidden shrink-0 border border-black/10 dark:border-white/10">
              <ArtworkImage
                src={currentTrack.artworkUrl}
                alt={currentTrack.title}
                title={currentTrack.title}
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold truncate text-[#101010] dark:text-white group-hover:text-[#CA8A04] dark:group-hover:text-[#FACC15] transition-colors">
                  {currentTrack.title}
                </p>
                {currentTrack.isSample && (
                  <span className="text-[11px] font-medium text-[#777777] shrink-0">
                    · Sample
                  </span>
                )}
              </div>
              <p className="text-xs text-[#777777] dark:text-neutral-400 truncate">
                {audioError || `${currentTrack.credits} · ${currentTrack.category}`}
              </p>
            </div>
          </button>

          {/* Center: Transport Controls */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleShuffle}
              aria-label={isShuffle ? 'Disable shuffle' : 'Enable shuffle'}
              className={`hidden md:flex items-center justify-center w-9 h-9 rounded-lg transition-colors ${
                isShuffle
                  ? 'text-[#CA8A04] dark:text-[#FACC15] bg-[#FACC15]/10'
                  : 'text-[#777777] hover:text-[#101010] dark:hover:text-white'
              }`}
            >
              <Shuffle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={playPrevious}
              aria-label="Previous track"
              className="hidden sm:flex items-center justify-center w-10 h-10 rounded-lg text-[#4A4A48] dark:text-neutral-300 hover:text-[#101010] dark:hover:text-white transition-colors"
            >
              <SkipBack className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-11 h-11 rounded-full bg-[#FACC15] text-[#101010] flex items-center justify-center hover:bg-[#EAB308] active:scale-95 transition-all shrink-0"
            >
              {isBuffering ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={playNext}
              aria-label="Next track"
              className="hidden sm:flex items-center justify-center w-10 h-10 rounded-lg text-[#4A4A48] dark:text-neutral-300 hover:text-[#101010] dark:hover:text-white transition-colors"
            >
              <SkipForward className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={cycleRepeat}
              aria-label={`Repeat mode: ${repeatMode}`}
              className={`hidden md:flex items-center justify-center w-9 h-9 rounded-lg transition-colors ${
                repeatMode !== 'off'
                  ? 'text-[#CA8A04] dark:text-[#FACC15] bg-[#FACC15]/10'
                  : 'text-[#777777] hover:text-[#101010] dark:hover:text-white'
              }`}
            >
              {repeatMode === 'one' ? (
                <Repeat1 className="w-4 h-4" />
              ) : (
                <Repeat className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Right: Time, Seek (Desktop), Volume, Expand & Close */}
          <div className="hidden lg:flex items-center gap-4 flex-1 justify-end max-w-md">
            <div className="flex items-center gap-2 flex-1">
              <span className="text-[11px] font-mono tabular-nums text-[#777777] w-10 text-right">
                {formatDuration(currentTime)}
              </span>
              <input
                type="range"
                min={0}
                max={effectiveDuration}
                step={0.1}
                value={currentTime}
                onChange={(e) => seekTo(Number(e.target.value))}
                aria-label="Seek track position"
                className="kulz-range w-full h-1.5 rounded-full bg-black/15 dark:bg-white/15 accent-[#FACC15]"
                style={{
                  background: `linear-gradient(to right, #FACC15 ${progressPercent}%, rgba(120,120,120,0.25) ${progressPercent}%)`,
                }}
              />
              <span className="text-[11px] font-mono tabular-nums text-[#777777] w-10">
                {formatDuration(effectiveDuration)}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? 'Unmute' : 'Mute'}
                className="p-2 rounded-lg text-[#777777] hover:text-[#101010] dark:hover:text-white"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={isMuted ? 0 : volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                aria-label="Volume"
                className="kulz-range w-20 h-1.5 rounded-full accent-[#FACC15]"
                style={{
                  background: `linear-gradient(to right, #FACC15 ${(isMuted ? 0 : volume) * 100}%, rgba(120,120,120,0.25) ${(isMuted ? 0 : volume) * 100}%)`,
                }}
              />
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setExpanded(true)}
              aria-label="Expand full-screen player"
              className="w-10 h-10 flex items-center justify-center rounded-lg text-[#777777] hover:text-[#101010] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            >
              <ChevronUp className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={clearTrack}
              aria-label="Close audio player"
              className="w-10 h-10 flex items-center justify-center rounded-lg text-[#777777] hover:text-[#101010] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Full-Screen Expanded Music Player */}
      {isExpanded && (
        <div
          className="fixed inset-0 z-50 bg-[#F5F5F2] dark:bg-[#101010] text-[#101010] dark:text-white flex flex-col overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Full-screen music player"
        >
          {/* Top Bar */}
          <div className="flex items-center justify-between px-4 sm:px-8 py-4 border-b border-black/10 dark:border-white/10">
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-sm font-medium min-h-[44px]"
            >
              <ChevronDown className="w-5 h-5" />
              <span>Minimize</span>
            </button>

            <span className="text-xs font-mono tracking-wider uppercase text-[#777777]">
              Kulzbeat Sound Player
            </span>

            <Link
              to={`/catalogue/${currentTrack.id}`}
              onClick={() => setExpanded(false)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-black/5 dark:bg-white/10 hover:bg-[#FACC15] hover:text-[#101010] transition-colors min-h-[44px]"
            >
              <span>Track Details</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Main Player Content */}
          <div className="flex-1 max-w-4xl w-full mx-auto px-6 py-8 sm:py-12 grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12 items-center">
            {/* Large Artwork */}
            <div className="aspect-square w-full max-w-md mx-auto rounded-2xl overflow-hidden border border-black/10 dark:border-white/10 shadow-2xl">
              <ArtworkImage
                src={currentTrack.artworkUrl}
                alt={currentTrack.title}
                title={currentTrack.title}
              />
            </div>

            {/* Track Info & Controls */}
            <div className="flex flex-col justify-center">
              <div className="text-xs font-medium text-[#777777] dark:text-neutral-400 flex items-center flex-wrap gap-2 mb-2">
                <span>{currentTrack.category}</span>
                <span aria-hidden="true">·</span>
                <span>{currentTrack.genre}</span>
                {currentTrack.isSample && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#CA8A04] dark:text-[#FACC15]">Sample Preview</span>
                  </>
                )}
              </div>

              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mb-2">
                {currentTrack.title}
              </h2>
              <p className="text-sm sm:text-base text-[#4A4A48] dark:text-neutral-300 mb-6">
                {currentTrack.credits}
              </p>

              {/* Progress Bar */}
              <div className="mb-6">
                <input
                  type="range"
                  min={0}
                  max={effectiveDuration}
                  step={0.1}
                  value={currentTime}
                  onChange={(e) => seekTo(Number(e.target.value))}
                  aria-label="Seek track progress"
                  className="kulz-range w-full h-2 rounded-full accent-[#FACC15]"
                  style={{
                    background: `linear-gradient(to right, #FACC15 ${progressPercent}%, rgba(120,120,120,0.25) ${progressPercent}%)`,
                  }}
                />
                <div className="flex justify-between text-xs font-mono tabular-nums text-[#777777] mt-2">
                  <span>{formatDuration(currentTime)}</span>
                  <span>{formatDuration(effectiveDuration)}</span>
                </div>
              </div>

              {audioError && (
                <p className="text-xs text-amber-600 dark:text-[#FACC15] mb-4">{audioError}</p>
              )}

              {/* Primary Playback Controls */}
              <div className="flex items-center justify-between mb-8">
                <button
                  type="button"
                  onClick={toggleShuffle}
                  aria-label="Toggle shuffle"
                  className={`w-11 h-11 rounded-xl flex items-center justify-center transition-colors ${
                    isShuffle
                      ? 'bg-[#FACC15]/15 text-[#CA8A04] dark:text-[#FACC15]'
                      : 'text-[#777777] hover:text-[#101010] dark:hover:text-white'
                  }`}
                >
                  <Shuffle className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={playPrevious}
                  aria-label="Previous track"
                  className="w-12 h-12 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                >
                  <SkipBack className="w-6 h-6" />
                </button>

                <button
                  type="button"
                  onClick={togglePlayPause}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="w-16 h-16 rounded-full bg-[#FACC15] text-[#101010] flex items-center justify-center hover:bg-[#EAB308] active:scale-95 transition-all shadow-lg"
                >
                  {isBuffering ? (
                    <Loader2 className="w-7 h-7 animate-spin" />
                  ) : isPlaying ? (
                    <Pause className="w-7 h-7 fill-current" />
                  ) : (
                    <Play className="w-7 h-7 fill-current ml-0.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={playNext}
                  aria-label="Next track"
                  className="w-12 h-12 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                >
                  <SkipForward className="w-6 h-6" />
                </button>

                <button
                  type="button"
                  onClick={cycleRepeat}
                  aria-label={`Repeat: ${repeatMode}`}
                  className={`w-11 h-11 rounded-xl flex items-center justify-center transition-colors ${
                    repeatMode !== 'off'
                      ? 'bg-[#FACC15]/15 text-[#CA8A04] dark:text-[#FACC15]'
                      : 'text-[#777777] hover:text-[#101010] dark:hover:text-white'
                  }`}
                >
                  {repeatMode === 'one' ? (
                    <Repeat1 className="w-5 h-5" />
                  ) : (
                    <Repeat className="w-5 h-5" />
                  )}
                </button>
              </div>

              {/* Volume Control */}
              <div className="flex items-center gap-3 mb-6 pb-6 border-b border-black/10 dark:border-white/10">
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={isMuted ? 'Unmute' : 'Mute'}
                  className="p-2 rounded-lg text-[#777777] hover:text-[#101010] dark:hover:text-white"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="w-5 h-5" />
                  ) : (
                    <Volume2 className="w-5 h-5" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={isMuted ? 0 : volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  aria-label="Volume"
                  className="kulz-range flex-1 h-1.5 rounded-full accent-[#FACC15]"
                  style={{
                    background: `linear-gradient(to right, #FACC15 ${(isMuted ? 0 : volume) * 100}%, rgba(120,120,120,0.25) ${(isMuted ? 0 : volume) * 100}%)`,
                  }}
                />
              </div>

              {/* Track Technical Metadata */}
              <div className="grid grid-cols-3 gap-4 text-xs">
                <div>
                  <span className="block text-[#777777]">BPM</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {currentTrack.bpm || '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-[#777777]">Key</span>
                  <span className="font-semibold">{currentTrack.musicalKey}</span>
                </div>
                <div>
                  <span className="block text-[#777777]">Mood</span>
                  <span className="font-semibold">{currentTrack.mood}</span>
                </div>
              </div>
              {currentTrack.productionInfo && (
                <p className="mt-4 text-xs text-[#777777] dark:text-neutral-400">
                  {currentTrack.productionInfo}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
