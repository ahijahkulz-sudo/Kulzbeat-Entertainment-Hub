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
      className={`group rounded-2xl fluent-card fluent-card-hover p-3.5 flex flex-col ${
        isActive ? 'ring-1 ring-[#0078D4] dark:ring-[#50B0F0]' : ''
      }`}
    >
      {/* Artwork + Play Overlay */}
      <div className="relative aspect-square rounded-xl overflow-hidden mb-3.5 bg-[#252525]">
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
          className={`absolute bottom-3 right-3 w-11 h-11 rounded-full fluent-btn-primary flex items-center justify-center transition-all duration-200 ${
            isTrackPlaying
              ? 'opacity-100 scale-100'
              : 'opacity-95 sm:opacity-0 sm:translate-y-1 sm:group-hover:opacity-100 sm:group-hover:translate-y-0'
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
      <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] dark:text-slate-400 mb-1">
        <span className="truncate font-medium">
          {track.category}
          {track.isSample ? ' · Sample' : ''}
        </span>
        <span className="font-mono tabular-nums shrink-0">{track.duration}</span>
      </div>

      <Link
        to={`/catalogue/${track.id}`}
        className="font-display font-semibold text-base tracking-tight text-[#1A1A1A] dark:text-[#F5F5F5] hover:text-[#0078D4] dark:hover:text-[#50B0F0] transition-colors line-clamp-1 mb-0.5"
      >
        {track.title}
      </Link>

      <p className="text-xs text-[#475569] dark:text-slate-400 truncate mb-3">
        {track.credits}
      </p>

      {/* Bottom Technical Line */}
      <div className="mt-auto pt-2.5 border-t border-slate-900/6 dark:border-white/8 flex items-center justify-between text-[11px] text-[#64748B] dark:text-slate-400">
        <span className="truncate font-mono tabular-nums">
          {track.genre} · {track.bpm} BPM · {track.musicalKey}
        </span>
        <Link
          to={`/catalogue/${track.id}`}
          aria-label={`View details for ${track.title}`}
          className="inline-flex items-center gap-0.5 font-semibold text-[#0078D4] dark:text-[#50B0F0] hover:underline shrink-0 ml-2"
        >
          <span>Details</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </article>
  );
};
