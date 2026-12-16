import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Pause, Play } from 'lucide-react';
import { useAudioPlayer } from '../contexts/AudioPlayerContext';
import type { CatalogueTrack } from '../types/kulzbeat';
import { ArtworkImage } from './ArtworkImage';

interface TrackCardProps {
  track: CatalogueTrack;
  queueList?: CatalogueTrack[];
}

export const TrackCard: React.FC<TrackCardProps> = ({ track, queueList }) => {
  const { currentTrack, isPlaying, playTrack } = useAudioPlayer();
  const isActive = currentTrack?.id === track.id;
  const isTrackPlaying = isActive && isPlaying;

  return (
    <article
      className={`group rounded-2xl border transition-colors bg-white dark:bg-[#202020] ${
        isActive
          ? 'border-[#FACC15]'
          : 'border-black/10 dark:border-white/10 hover:border-black/25 dark:hover:border-white/25'
      } p-3.5 flex flex-col`}
    >
      {/* Artwork + Play Overlay */}
      <div className="relative aspect-square rounded-xl overflow-hidden mb-3.5 bg-[#181818]">
        <ArtworkImage
          src={track.artworkUrl}
          alt={`${track.title} artwork`}
          title={track.title}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />

        <button
          type="button"
          onClick={() => playTrack(track, queueList)}
          aria-label={isTrackPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
          className={`absolute bottom-3 right-3 w-11 h-11 rounded-full flex items-center justify-center shadow-lg transition-all duration-200 ${
            isTrackPlaying
              ? 'bg-[#FACC15] text-[#101010] opacity-100 scale-100'
              : 'bg-[#FACC15] text-[#101010] opacity-95 sm:opacity-0 sm:translate-y-1 sm:group-hover:opacity-100 sm:group-hover:translate-y-0 hover:bg-[#EAB308]'
          }`}
        >
          {isTrackPlaying ? (
            <Pause className="w-5 h-5 fill-current" />
          ) : (
            <Play className="w-5 h-5 fill-current ml-0.5" />
          )}
        </button>
      </div>

      {/* Unboxed Clean Metadata */}
      <div className="flex items-center justify-between gap-2 text-xs text-[#777777] dark:text-neutral-400 mb-1">
        <span className="truncate font-medium">
          {track.category}
          {track.isSample ? ' · Sample' : ''}
        </span>
        <span className="font-mono tabular-nums shrink-0">{track.duration}</span>
      </div>

      <Link
        to={`/catalogue/${track.id}`}
        className="font-display font-semibold text-base tracking-tight text-[#101010] dark:text-white hover:text-[#CA8A04] dark:hover:text-[#FACC15] transition-colors line-clamp-1 mb-0.5"
      >
        {track.title}
      </Link>

      <p className="text-xs text-[#4A4A48] dark:text-neutral-400 truncate mb-3">
        {track.credits}
      </p>

      {/* Bottom Technical Line */}
      <div className="mt-auto pt-2.5 border-t border-black/5 dark:border-white/5 flex items-center justify-between text-[11px] text-[#777777]">
        <span className="truncate font-mono tabular-nums">
          {track.genre} · {track.bpm} BPM · {track.musicalKey}
        </span>
        <Link
          to={`/catalogue/${track.id}`}
          aria-label={`View details for ${track.title}`}
          className="inline-flex items-center gap-0.5 font-medium text-[#101010] dark:text-white hover:text-[#CA8A04] dark:hover:text-[#FACC15] shrink-0 ml-2"
        >
          <span>Details</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </article>
  );
};
