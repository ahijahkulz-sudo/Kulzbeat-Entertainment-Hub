import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Disc3,
  Flame,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Users,
} from 'lucide-react';
import { MarketplaceBeatCard } from '../components/MarketplaceBeatCard';
import { useAuth } from '../contexts/AuthContext';
import { useMarketplace } from '../contexts/MarketplaceContext';
import { formatMoney, toMillisSafe } from '../lib/validation';

type SortOption = 'featured' | 'trending' | 'newest' | 'price_asc' | 'price_desc';

export const TrackMarketPage: React.FC = () => {
  const {
    loading,
    products,
    usingSampleMarketplace,
    producers,
    categories,
    licenceTemplates,
    cartItems,
  } = useMarketplace();
  const { isApprovedProducer, isProducer } = useAuth();

  const [searchParams, setSearchParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState(searchParams.get('q') || '');
  const [selectedGenre, setSelectedGenre] = useState(searchParams.get('genre') || 'All');
  const [selectedMood, setSelectedMood] = useState(searchParams.get('mood') || 'All');
  const [selectedKey, setSelectedKey] = useState('All');
  const [selectedLicenceName, setSelectedLicenceName] = useState('All');
  const [minBpm, setMinBpm] = useState('');
  const [maxBpm, setMaxBpm] = useState('');
  const [maxPriceDollars, setMaxPriceDollars] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [showFilters, setShowFilters] = useState(false);

  const genres = useMemo(() => {
    const set = new Set<string>();
    categories.filter((c) => c.kind === 'genre').forEach((c) => set.add(c.name));
    products.forEach((p) => set.add(p.genre));
    return ['All', ...Array.from(set)];
  }, [categories, products]);

  const moods = useMemo(() => {
    const set = new Set<string>();
    categories.filter((c) => c.kind === 'mood').forEach((c) => set.add(c.name));
    products.forEach((p) => set.add(p.mood));
    return ['All', ...Array.from(set)];
  }, [categories, products]);

  const keysList = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.musicalKey) set.add(p.musicalKey);
    });
    return ['All', ...Array.from(set)];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const minBpmVal = minBpm ? Number(minBpm) : null;
    const maxBpmVal = maxBpm ? Number(maxBpm) : null;
    const maxPriceCentsVal = maxPriceDollars ? Number(maxPriceDollars) * 100 : null;

    const list = products.filter((p) => {
      if (q) {
        const hay = `${p.title} ${p.producerName} ${p.genre} ${p.mood} ${p.musicalKey} ${p.instrumentation || ''} ${p.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (selectedGenre !== 'All' && p.genre.toLowerCase() !== selectedGenre.toLowerCase()) {
        return false;
      }
      if (selectedMood !== 'All' && p.mood.toLowerCase() !== selectedMood.toLowerCase()) {
        return false;
      }
      if (selectedKey !== 'All' && p.musicalKey !== selectedKey) {
        return false;
      }
      if (minBpmVal !== null && Number.isFinite(minBpmVal) && p.bpm < minBpmVal) {
        return false;
      }
      if (maxBpmVal !== null && Number.isFinite(maxBpmVal) && p.bpm > maxBpmVal) {
        return false;
      }
      if (selectedLicenceName !== 'All') {
        const hasTier = p.licenceOptions.some(
          (l) =>
            l.name === selectedLicenceName &&
            l.enabled !== false &&
            !(l.isExclusive && p.exclusiveSold),
        );
        if (!hasTier) return false;
      }
      if (maxPriceCentsVal !== null && Number.isFinite(maxPriceCentsVal)) {
        const lowest = Math.min(...p.licenceOptions.map((l) => l.priceCents));
        if (lowest > maxPriceCentsVal) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'featured') {
        if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
        return (b.salesCount || 0) - (a.salesCount || 0);
      }
      if (sortBy === 'trending') {
        const scoreA = (a.salesCount || 0) * 5 + (a.favouritesCount || 0) * 2 + (a.playsCount || 0);
        const scoreB = (b.salesCount || 0) * 5 + (b.favouritesCount || 0) * 2 + (b.playsCount || 0);
        return scoreB - scoreA;
      }
      if (sortBy === 'newest') {
        return toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt);
      }
      const priceA = Math.min(...a.licenceOptions.map((l) => l.priceCents));
      const priceB = Math.min(...b.licenceOptions.map((l) => l.priceCents));
      return sortBy === 'price_asc' ? priceA - priceB : priceB - priceA;
    });

    return sorted;
  }, [
    products,
    searchTerm,
    selectedGenre,
    selectedMood,
    selectedKey,
    minBpm,
    maxBpm,
    selectedLicenceName,
    maxPriceDollars,
    sortBy,
  ]);

  const featuredBeats = useMemo(
    () => products.filter((p) => p.isFeatured).slice(0, 4),
    [products],
  );

  const featuredProducers = useMemo(
    () => producers.slice(0, 4),
    [producers],
  );

  const resetFilters = () => {
    setSearchTerm('');
    setSelectedGenre('All');
    setSelectedMood('All');
    setSelectedKey('All');
    setSelectedLicenceName('All');
    setMinBpm('');
    setMaxBpm('');
    setMaxPriceDollars('');
    setSearchParams({});
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-14">
      {/* Marketplace Top Banner */}
      <section className="rounded-2xl border border-white/15 bg-gradient-to-br from-[#0F6CBD] via-[#0078D4] to-[#1C1C1C] p-6 text-white shadow-lg sm:p-10">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-8">
            <p className="text-xs font-mono font-semibold uppercase tracking-[0.22em] text-[#50B0F0]">
              KULZBEAT TRACK MARKET · MULTI-VENDOR BEAT MARKETPLACE
            </p>
            <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              Discover, Licence &amp; Download Beats From Independent Producers
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/80 sm:text-base">
              Preview studio-ready instrumentals across Afrobeat, Amapiano, Gospel, Trap, R&amp;B, and Cinematic scoring. Select transparent non-exclusive or exclusive licences and unlock instant master downloads.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to={isApprovedProducer ? '/producer' : isProducer ? '/producer' : '/auth?role=producer'}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-[#0F6CBD] shadow-sm transition hover:bg-[#F3F6FA]"
              >
                <Disc3 className="h-4 w-4" />
                {isApprovedProducer ? 'Go to Producer Dashboard' : 'Sell Beats as a Producer'}
              </Link>
              <Link
                to="/producers"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/20"
              >
                <Users className="h-4 w-4" />
                Browse Producers
              </Link>
              {cartItems.length > 0 && (
                <Link
                  to="/checkout"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#50B0F0]/50 bg-[#50B0F0]/20 px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#50B0F0]/30"
                >
                  <ShoppingBag className="h-4 w-4" />
                  Cart ({cartItems.length})
                </Link>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:col-span-4">
            <div className="rounded-xl border border-white/15 bg-black/25 p-4 backdrop-blur-md">
              <p className="text-xs uppercase tracking-wider text-white/70">Active Beats</p>
              <p className="mt-1 text-2xl font-bold text-[#50B0F0] tabular-nums">
                {products.length}
              </p>
            </div>
            <div className="rounded-xl border border-white/15 bg-black/25 p-4 backdrop-blur-md">
              <p className="text-xs uppercase tracking-wider text-white/70">Producers</p>
              <p className="mt-1 text-2xl font-bold text-white tabular-nums">
                {producers.length}
              </p>
            </div>
            <div className="rounded-xl border border-white/15 bg-black/25 p-4 backdrop-blur-md">
              <p className="text-xs uppercase tracking-wider text-white/70">Licences From</p>
              <p className="mt-1 text-2xl font-bold text-white tabular-nums">
                {formatMoney(
                  licenceTemplates.length > 0
                    ? Math.min(...licenceTemplates.map((l) => l.defaultPriceCents))
                    : 2900,
                )}
              </p>
            </div>
            <div className="rounded-xl border border-white/15 bg-black/25 p-4 backdrop-blur-md">
              <p className="text-xs uppercase tracking-wider text-white/70">Delivery</p>
              <p className="mt-1 text-sm font-semibold text-white/90">
                WAV / MP3 + Signed Licence
              </p>
            </div>
          </div>
        </div>
      </section>

      {usingSampleMarketplace && (
        <div className="mt-6 rounded-xl border border-[#0078D4]/30 bg-[#0078D4]/10 px-4 py-3 text-xs font-medium text-[#0F6CBD] dark:border-[#50B0F0]/35 dark:bg-[#50B0F0]/10 dark:text-[#50B0F0]">
          Showing labelled <strong>Sample Marketplace Demonstration Beats</strong> while no live approved vendor products have been published yet. Approve a producer and beat in Admin Dashboard or register as a producer to list live beats.
        </div>
      )}

      {/* Genre & Mood Collections Quick Filter */}
      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
            Explore Genre Collections
          </h2>
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-semibold text-[#0078D4] hover:underline dark:text-[#50B0F0]"
          >
            Reset Filters
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {categories
            .filter((c) => c.kind === 'genre')
            .slice(0, 6)
            .map((cat) => {
              const active = selectedGenre.toLowerCase() === cat.name.toLowerCase();
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedGenre(active ? 'All' : cat.name)}
                  className={`rounded-xl p-3.5 text-left transition ${
                    active
                      ? 'border border-[#0078D4] bg-[#0078D4]/10 ring-1 ring-[#0078D4]/30 dark:border-[#50B0F0] dark:bg-[#50B0F0]/15 dark:ring-[#50B0F0]/30'
                      : 'fluent-card fluent-card-hover'
                  }`}
                >
                  <p className="text-sm font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
                    {cat.name}
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs text-[#64748B] dark:text-slate-400">
                    {cat.description}
                  </p>
                </button>
              );
            })}
        </div>
      </section>

      {/* Featured Producers Showcase */}
      {featuredProducers.length > 0 && (
        <section className="mt-12">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#0078D4] dark:text-[#50B0F0]" />
              <h2 className="font-display text-lg font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
                Featured Producers
              </h2>
            </div>
            <Link
              to="/producers"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0078D4] hover:underline dark:text-[#50B0F0]"
            >
              All Producers <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {featuredProducers.map((prod) => (
              <Link
                key={prod.producerUid}
                to={`/producers/${prod.slug}`}
                className="flex items-center gap-3.5 rounded-xl fluent-card fluent-card-hover p-4"
              >
                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#1C1C1C]">
                  {prod.avatarUrl ? (
                    <img
                      src={prod.avatarUrl}
                      alt={prod.stageName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-sm font-bold text-[#50B0F0]">
                      {prod.stageName.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
                    {prod.stageName}
                  </p>
                  <p className="truncate text-xs text-[#64748B] dark:text-slate-400">
                    {prod.genres.join(' · ')}
                  </p>
                  {(prod.city || prod.country) && (
                    <p className="mt-0.5 truncate text-[11px] text-[#64748B] dark:text-slate-400">
                      {[prod.city, prod.country].filter(Boolean).join(', ')}
                    </p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Search, Filter & Sort Controls */}
      <section className="mt-12 rounded-2xl fluent-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search beats by title, producer name, genre, key, or instrumentation..."
              className="min-h-[44px] w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] pl-10 pr-4 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="min-h-[44px] rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3 text-sm font-medium text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
            >
              <option value="featured">Sort: Featured</option>
              <option value="trending">Sort: Trending (Real Engagement)</option>
              <option value="newest">Sort: Recently Uploaded</option>
              <option value="price_asc">Sort: Price Low to High</option>
              <option value="price_desc">Sort: Price High to Low</option>
            </select>

            <button
              type="button"
              onClick={() => setShowFilters((prev) => !prev)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-4 text-sm font-semibold text-[#1A1A1A] hover:border-[#0078D4]/40 dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:hover:border-[#50B0F0]/40"
            >
              <SlidersHorizontal className="h-4 w-4 text-[#0078D4] dark:text-[#50B0F0]" />
              {showFilters ? 'Hide Filters' : 'Advanced Filters'}
            </button>
          </div>
        </div>

        {showFilters && (
          <div className="mt-4 grid gap-3 border-t border-slate-900/10 pt-4 sm:grid-cols-2 lg:grid-cols-6 dark:border-white/10">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B] dark:text-slate-400">
                Genre
              </label>
              <select
                value={selectedGenre}
                onChange={(e) => setSelectedGenre(e.target.value)}
                className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3 py-2 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5]"
              >
                {genres.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B] dark:text-slate-400">
                Mood
              </label>
              <select
                value={selectedMood}
                onChange={(e) => setSelectedMood(e.target.value)}
                className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3 py-2 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5]"
              >
                {moods.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B] dark:text-slate-400">
                Musical Key
              </label>
              <select
                value={selectedKey}
                onChange={(e) => setSelectedKey(e.target.value)}
                className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3 py-2 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5]"
              >
                {keysList.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B] dark:text-slate-400">
                Licence Type
              </label>
              <select
                value={selectedLicenceName}
                onChange={(e) => setSelectedLicenceName(e.target.value)}
                className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3 py-2 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5]"
              >
                <option value="All">All Licences</option>
                {licenceTemplates.map((l) => (
                  <option key={l.id} value={l.name}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B] dark:text-slate-400">
                BPM Range
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  placeholder="Min"
                  value={minBpm}
                  onChange={(e) => setMinBpm(e.target.value)}
                  className="w-1/2 rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-2.5 py-2 text-sm tabular-nums text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5]"
                />
                <input
                  type="number"
                  placeholder="Max"
                  value={maxBpm}
                  onChange={(e) => setMaxBpm(e.target.value)}
                  className="w-1/2 rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-2.5 py-2 text-sm tabular-nums text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5]"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B] dark:text-slate-400">
                Max Base Price ($)
              </label>
              <input
                type="number"
                placeholder="e.g. 60"
                value={maxPriceDollars}
                onChange={(e) => setMaxPriceDollars(e.target.value)}
                className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3 py-2 text-sm tabular-nums text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5]"
              />
            </div>
          </div>
        )}
      </section>

      {/* Featured Row if unfiltered */}
      {featuredBeats.length > 0 && !searchTerm && selectedGenre === 'All' && selectedMood === 'All' && (
        <section className="mt-10">
          <div className="mb-4 flex items-center gap-2">
            <Flame className="h-5 w-5 text-[#0078D4] dark:text-[#50B0F0]" />
            <h2 className="font-display text-lg font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
              Featured Marketplace Beats
            </h2>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featuredBeats.map((beat) => (
              <MarketplaceBeatCard key={`feat-${beat.id}`} product={beat} queueList={featuredBeats} />
            ))}
          </div>
        </section>
      )}

      {/* Main Catalog Results */}
      <section className="mt-12">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
            All Marketplace Beats ({filteredProducts.length})
          </h2>
        </div>

        {loading && products.length === 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="h-80 animate-pulse rounded-2xl fluent-card"
              />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-2xl fluent-card p-12 text-center">
            <p className="text-base font-semibold text-[#1A1A1A] dark:text-[#F5F5F5]">
              No marketplace beats matched your active filters.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 rounded-xl fluent-btn-primary px-5 py-2.5 text-sm font-semibold min-h-[42px]"
            >
              Clear All Filters
            </button>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {filteredProducts.map((beat) => (
              <MarketplaceBeatCard key={beat.id} product={beat} queueList={filteredProducts} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
