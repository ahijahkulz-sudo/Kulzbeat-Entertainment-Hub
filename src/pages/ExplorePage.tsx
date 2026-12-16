import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Play } from 'lucide-react';
import { TrackCard } from '../components/TrackCard';
import { useAudioPlayer } from '../contexts/AudioPlayerContext';
import { useSiteData } from '../contexts/SiteDataContext';

const MOOD_HIGHLIGHTS = ['Energetic', 'Uplifting', 'Calm', 'Focused', 'Cinematic', 'Reflective'];

export const ExplorePage: React.FC = () => {
  const { catalogue, categories, usingSampleCatalogue } = useSiteData();
  const { playTrack } = useAudioPlayer();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-12">
      <header className="border-b border-black/10 dark:border-white/10 pb-8">
        <p className="text-xs font-mono uppercase tracking-widest text-[#CA8A04] dark:text-[#FACC15] mb-2">
          Discovery Hub
        </p>
        <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight mb-3">
          Explore Kulzbeat Sounds
        </h1>
        <p className="text-sm sm:text-base text-[#4A4A48] dark:text-neutral-400 max-w-2xl">
          Browse by sonic mood, genre territory, or category. Tap any production to preview immediately in the persistent studio player.
        </p>
      </header>

      {/* Mood Explorer */}
      <section>
        <h2 className="font-display font-bold text-xl tracking-tight mb-4">
          Browse by Mood
        </h2>
        <div className="flex flex-wrap gap-2.5">
          {MOOD_HIGHLIGHTS.map((mood) => (
            <Link
              key={mood}
              to={`/catalogue?mood=${encodeURIComponent(mood)}`}
              className="px-4 py-2.5 rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#202020] hover:border-[#FACC15] hover:bg-[#FACC15] hover:text-[#101010] text-sm font-medium transition-colors min-h-[44px] inline-flex items-center"
            >
              {mood}
            </Link>
          ))}
        </div>
      </section>

      {/* Sound Universe Grid */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display font-bold text-xl tracking-tight">
            Sound Universe
          </h2>
          <Link
            to="/catalogue"
            className="text-xs font-semibold text-[#CA8A04] dark:text-[#FACC15] hover:underline"
          >
            Open Full Filter View
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {categories.map((cat) => {
            const href = cat.catalogueCategory
              ? `/catalogue?category=${encodeURIComponent(cat.catalogueCategory)}`
              : cat.genreFilter
                ? `/catalogue?genre=${encodeURIComponent(cat.genreFilter)}`
                : `/catalogue?q=${encodeURIComponent(cat.name)}`;
            return (
              <Link
                key={cat.id}
                to={href}
                className="group rounded-2xl p-5 border border-black/10 dark:border-white/10 bg-white dark:bg-[#181818] hover:border-[#FACC15] transition-colors flex flex-col justify-between"
              >
                <div>
                  <h3 className="font-display font-bold text-base mb-1.5 group-hover:text-[#CA8A04] dark:group-hover:text-[#FACC15] transition-colors">
                    {cat.name}
                  </h3>
                  <p className="text-xs text-[#4A4A48] dark:text-neutral-400 leading-relaxed">
                    {cat.description}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#101010] dark:text-white">
                  Filter Sounds <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Quick Listen Showcase */}
      <section>
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display font-bold text-xl tracking-tight">
              {usingSampleCatalogue ? 'Sample Audio Previews' : 'Curated Catalogue Highlights'}
            </h2>
            <p className="text-xs text-[#777777] mt-0.5">
              {usingSampleCatalogue
                ? 'Clearly labelled sample audio previews—replaceable in the Admin Dashboard.'
                : 'Ready to audition and enquire for licensing.'}
            </p>
          </div>
          {catalogue.length > 0 && (
            <button
              type="button"
              onClick={() => playTrack(catalogue[0], catalogue)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FACC15] text-[#101010] font-semibold text-xs hover:bg-[#EAB308] transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Play All</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {catalogue.slice(0, 8).map((track) => (
            <TrackCard key={track.id} track={track} queueList={catalogue} />
          ))}
        </div>
      </section>
    </div>
  );
};
