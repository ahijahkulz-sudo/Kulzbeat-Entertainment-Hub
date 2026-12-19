import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Disc3, MapPin, Search, UserPlus } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useMarketplace } from '../contexts/MarketplaceContext';

export const ProducersDirectoryPage: React.FC = () => {
  const { producers, products, followerCounts, usingSampleProducers } = useMarketplace();
  const { isApprovedProducer } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('All');

  const allGenres = useMemo(() => {
    const set = new Set<string>();
    producers.forEach((p) => p.genres.forEach((g) => set.add(g)));
    return ['All', ...Array.from(set)];
  }, [producers]);

  const filteredProducers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return producers.filter((p) => {
      if (selectedGenre !== 'All' && !p.genres.includes(selectedGenre)) return false;
      if (q) {
        const hay = `${p.stageName} ${p.bio} ${p.city || ''} ${p.country || ''} ${p.genres.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [producers, searchTerm, selectedGenre]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-900/10 pb-8 md:flex-row md:items-end dark:border-white/10">
        <div>
          <p className="text-xs font-mono font-semibold uppercase tracking-[0.2em] text-[#0078D4] dark:text-[#50B0F0]">
            Track Market Vendors
          </p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#1A1A1A] sm:text-4xl dark:text-[#F5F5F5]">
            Producers &amp; Sound Creators
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#64748B] dark:text-slate-300">
            Explore individual producer storefronts, listen to their active catalogue, and follow creators whose sonic architecture matches your next release.
          </p>
        </div>

        <Link
          to={isApprovedProducer ? '/producer' : '/auth?role=producer'}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl fluent-btn-primary px-5 py-2.5 text-sm font-semibold"
        >
          <Disc3 className="h-4 w-4" />
          {isApprovedProducer ? 'Manage My Storefront' : 'Join as a Producer'}
        </Link>
      </div>

      {usingSampleProducers && (
        <div className="mt-6 rounded-xl border border-[#0078D4]/30 bg-[#0078D4]/10 px-4 py-3 text-xs font-medium text-[#0F6CBD] dark:border-[#50B0F0]/35 dark:bg-[#50B0F0]/10 dark:text-[#50B0F0]">
          Showing labelled <strong>Sample Demonstration Producer Storefronts</strong>. Approved marketplace producers appear here automatically upon verification.
        </div>
      )}

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search producers by stage name, city, country, or genre..."
            className="min-h-[44px] w-full rounded-xl border border-slate-900/10 bg-white pl-10 pr-4 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#252525] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
          />
        </div>
        <select
          value={selectedGenre}
          onChange={(e) => setSelectedGenre(e.target.value)}
          className="min-h-[44px] rounded-xl border border-slate-900/10 bg-white px-4 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#252525] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
        >
          {allGenres.map((g) => (
            <option key={g} value={g}>
              Genre: {g}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {filteredProducers.map((prod) => {
          const beatCount = products.filter((b) => b.producerUid === prod.producerUid).length;
          const followers = followerCounts[prod.producerUid] || 0;
          return (
            <Link
              key={prod.producerUid}
              to={`/producers/${prod.slug}`}
              className="group flex flex-col overflow-hidden rounded-2xl fluent-card fluent-card-hover"
            >
              <div className="relative h-32 w-full overflow-hidden bg-[#1C1C1C]">
                {prod.bannerUrl ? (
                  <img
                    src={prod.bannerUrl}
                    alt=""
                    className="h-full w-full object-cover opacity-80 transition duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="h-full w-full bg-gradient-to-br from-[#0F6CBD] via-[#0078D4] to-[#1C1C1C]" />
                )}
              </div>

              <div className="flex flex-1 flex-col px-5 pb-5">
                <div className="-mt-9 flex items-end justify-between gap-3">
                  <div className="h-18 w-18 overflow-hidden rounded-xl border-4 border-white bg-[#1C1C1C] shadow-sm dark:border-[#252525]">
                    {prod.avatarUrl ? (
                      <img
                        src={prod.avatarUrl}
                        alt={prod.stageName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-base font-bold text-[#50B0F0]">
                        {prod.stageName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <span className="pb-1 text-xs font-semibold text-[#64748B] tabular-nums dark:text-slate-400">
                    {beatCount} Beats · {followers} Followers
                  </span>
                </div>

                <h2 className="mt-3 font-display text-lg font-bold text-[#1A1A1A] group-hover:text-[#0078D4] dark:text-[#F5F5F5] dark:group-hover:text-[#50B0F0] transition-colors">
                  {prod.stageName}
                </h2>
                <p className="mt-0.5 text-xs font-semibold text-[#0078D4] dark:text-[#50B0F0]">
                  {prod.genres.join(' · ')}
                </p>

                {(prod.city || prod.country) && (
                  <p className="mt-2 flex items-center gap-1 text-xs text-[#64748B] dark:text-slate-400">
                    <MapPin className="h-3.5 w-3.5" />
                    {[prod.city, prod.country].filter(Boolean).join(', ')}
                  </p>
                )}

                <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[#475569] dark:text-slate-300">
                  {prod.bio}
                </p>

                <div className="mt-auto flex items-center justify-between border-t border-slate-900/5 pt-4 text-xs font-semibold text-[#1A1A1A] dark:border-white/10 dark:text-[#F5F5F5]">
                  <span>Visit Storefront</span>
                  <UserPlus className="h-4 w-4 text-[#0078D4] dark:text-[#50B0F0]" />
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
};
