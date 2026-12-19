import React from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Pause, Play } from 'lucide-react';
import { ArtworkImage } from '../components/ArtworkImage';
import { useAudioPlayer } from '../contexts/AudioPlayerContext';
import { useSiteData } from '../contexts/SiteDataContext';
import type { CatalogueTrack } from '../types/kulzbeat';

export const PortfolioPage: React.FC = () => {
  const { portfolio, loading } = useSiteData();
  const { currentTrack, isPlaying, playTrack } = useAudioPlayer();

  const playPortfolioPreview = (proj: (typeof portfolio)[number]) => {
    if (!proj.previewAudioUrl) return;
    const asTrack: CatalogueTrack = {
      id: `portfolio-${proj.id}`,
      title: proj.title,
      category: 'Production Works',
      genre: proj.category,
      bpm: 0,
      musicalKey: '—',
      mood: 'Portfolio',
      duration: 'Preview',
      durationSeconds: 0,
      credits: `${proj.clientOrArtist} · ${proj.credits}`,
      description: proj.description,
      artworkUrl: proj.artworkUrl,
      previewAudioUrl: proj.previewAudioUrl,
      licensingStatus: 'Unavailable',
      licensingOptions: [],
      isPublished: true,
      isFeatured: false,
      isSample: false,
      createdBy: 'admin',
    };
    playTrack(asTrack);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-10">
      <header className="border-b border-slate-900/10 dark:border-white/10 pb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-[#0078D4] dark:text-[#50B0F0] mb-2">
            Selected Works
          </p>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#1A1A1A] dark:text-[#F5F5F5] mb-2">
            Kulzbeat Portfolio
          </h1>
          <p className="text-sm sm:text-base text-[#64748B] dark:text-slate-300 max-w-2xl">
            Verified production credits and completed works published directly by the Kulzbeat administration.
          </p>
        </div>

        <Link
          to="/book"
          className="px-5 py-3 rounded-xl fluent-btn-primary text-xs font-semibold whitespace-nowrap shrink-0 min-h-[44px] inline-flex items-center justify-center"
        >
          Book Your Project
        </Link>
      </header>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-80 rounded-2xl bg-slate-900/5 dark:bg-white/5 animate-pulse" />
          ))}
        </div>
      ) : portfolio.length === 0 ? (
        <div className="rounded-2xl fluent-card p-10 text-center max-w-2xl mx-auto">
          <div className="w-12 h-12 rounded-xl bg-[#0078D4]/10 dark:bg-[#50B0F0]/15 flex items-center justify-center mx-auto mb-4">
            <Briefcase className="w-6 h-6 text-[#0078D4] dark:text-[#50B0F0]" />
          </div>
          <h2 className="font-display font-bold text-xl text-[#1A1A1A] dark:text-[#F5F5F5] mb-2">
            No Published Portfolio Entries Yet
          </h2>
          <p className="text-sm text-[#64748B] dark:text-slate-300 mb-6">
            Kulzbeat publishes only genuine completed client releases and approved production credits here. Administrators can add and publish verified portfolio projects from the Admin Dashboard.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              to="/catalogue"
              className="px-5 py-2.5 rounded-xl fluent-btn-primary text-sm font-semibold min-h-[42px] inline-flex items-center"
            >
              Explore Audio Previews
            </Link>
            <Link
              to="/admin"
              className="px-5 py-2.5 rounded-xl fluent-card text-sm font-semibold text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4]/40 dark:hover:border-[#50B0F0]/40 min-h-[42px] inline-flex items-center"
            >
              Admin Portfolio Manager
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {portfolio.map((proj) => {
            const isActive = currentTrack?.id === `portfolio-${proj.id}` && isPlaying;
            return (
              <article
                key={proj.id}
                className="rounded-2xl fluent-card fluent-card-hover overflow-hidden flex flex-col"
              >
                <div className="relative aspect-square bg-[#1C1C1C]">
                  <ArtworkImage
                    src={proj.artworkUrl}
                    alt={proj.title}
                    title={proj.title}
                  />
                  {proj.previewAudioUrl && (
                    <button
                      type="button"
                      onClick={() => playPortfolioPreview(proj)}
                      aria-label={isActive ? `Pause ${proj.title}` : `Play ${proj.title}`}
                      className="absolute bottom-3 right-3 w-11 h-11 rounded-full fluent-btn-primary flex items-center justify-center shadow-lg"
                    >
                      {isActive ? (
                        <Pause className="w-5 h-5 fill-current" />
                      ) : (
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      )}
                    </button>
                  )}
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="text-xs text-[#64748B] dark:text-slate-400 mb-1">
                    {proj.category}
                    {proj.releaseYear ? ` · ${proj.releaseYear}` : ''}
                  </div>
                  <h2 className="font-display font-bold text-lg text-[#1A1A1A] dark:text-[#F5F5F5] mb-1">
                    {proj.title}
                  </h2>
                  <p className="text-xs font-semibold text-[#0078D4] dark:text-[#50B0F0] mb-3">
                    {proj.clientOrArtist}
                  </p>
                  <p className="text-sm text-[#475569] dark:text-slate-300 leading-relaxed mb-4">
                    {proj.description}
                  </p>
                  <p className="mt-auto pt-3 border-t border-slate-900/5 dark:border-white/10 text-xs text-[#64748B] dark:text-slate-400">
                    Credits: {proj.credits}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
