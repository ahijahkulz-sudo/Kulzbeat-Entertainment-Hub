import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { TrackCard } from '../components/TrackCard';
import { useSiteData } from '../contexts/SiteDataContext';
import { CATALOGUE_CATEGORIES } from '../data/defaults';

const PAGE_SIZE = 12;

export const CataloguePage: React.FC = () => {
  const { catalogue, usingSampleCatalogue, loading } = useSiteData();
  const [searchParams, setSearchParams] = useSearchParams();

  const [queryText, setQueryText] = useState(searchParams.get('q') || '');
  const [categoryFilter, setCategoryFilter] = useState(searchParams.get('category') || 'All');
  const [genreFilter, setGenreFilter] = useState(searchParams.get('genre') || 'All');
  const [moodFilter, setMoodFilter] = useState(searchParams.get('mood') || 'All');
  const [keyFilter, setKeyFilter] = useState('All');
  const [instrumentationFilter, setInstrumentationFilter] = useState('');
  const [bpmRange, setBpmRange] = useState<'all' | 'slow' | 'mid' | 'fast'>('all');
  const [durationRange, setDurationRange] = useState<'all' | 'short' | 'medium' | 'long'>('all');
  const [licensingFilter, setLicensingFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'newest' | 'title' | 'bpm_asc' | 'bpm_desc'>('newest');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const uniqueGenres = useMemo(
    () => Array.from(new Set(catalogue.map((t) => t.genre).filter(Boolean))).sort(),
    [catalogue],
  );
  const uniqueMoods = useMemo(
    () => Array.from(new Set(catalogue.map((t) => t.mood).filter(Boolean))).sort(),
    [catalogue],
  );
  const uniqueKeys = useMemo(
    () => Array.from(new Set(catalogue.map((t) => t.musicalKey).filter(Boolean))).sort(),
    [catalogue],
  );

  const filteredTracks = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    const instr = instrumentationFilter.trim().toLowerCase();

    const list = catalogue.filter((track) => {
      if (q) {
        const hay = [
          track.title,
          track.genre,
          track.category,
          track.mood,
          track.credits,
          track.instrumentation || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (categoryFilter !== 'All' && track.category !== categoryFilter) return false;
      if (genreFilter !== 'All' && track.genre.toLowerCase() !== genreFilter.toLowerCase()) {
        return false;
      }
      if (moodFilter !== 'All' && track.mood.toLowerCase() !== moodFilter.toLowerCase()) {
        return false;
      }
      if (keyFilter !== 'All' && track.musicalKey !== keyFilter) return false;
      if (instr && !(track.instrumentation || '').toLowerCase().includes(instr)) return false;

      if (bpmRange === 'slow' && track.bpm >= 90) return false;
      if (bpmRange === 'mid' && (track.bpm < 90 || track.bpm > 120)) return false;
      if (bpmRange === 'fast' && track.bpm <= 120) return false;

      if (durationRange === 'short' && track.durationSeconds >= 60) return false;
      if (durationRange === 'medium' && (track.durationSeconds < 60 || track.durationSeconds > 180)) {
        return false;
      }
      if (durationRange === 'long' && track.durationSeconds <= 180) return false;

      if (licensingFilter !== 'All') {
        if (licensingFilter === 'Available') {
          if (track.licensingStatus === 'Unavailable') return false;
        } else if (!track.licensingOptions.includes(licensingFilter as never)) {
          return false;
        }
      }

      return true;
    });

    if (sortBy === 'title') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    if (sortBy === 'bpm_asc') {
      return [...list].sort((a, b) => a.bpm - b.bpm);
    }
    if (sortBy === 'bpm_desc') {
      return [...list].sort((a, b) => b.bpm - a.bpm);
    }
    return list;
  }, [
    catalogue,
    queryText,
    categoryFilter,
    genreFilter,
    moodFilter,
    keyFilter,
    instrumentationFilter,
    bpmRange,
    durationRange,
    licensingFilter,
    sortBy,
  ]);

  const clearFilters = () => {
    setQueryText('');
    setCategoryFilter('All');
    setGenreFilter('All');
    setMoodFilter('All');
    setKeyFilter('All');
    setInstrumentationFilter('');
    setBpmRange('all');
    setDurationRange('all');
    setLicensingFilter('All');
    setSortBy('newest');
    setSearchParams({});
  };

  const paginated = filteredTracks.slice(0, visibleCount);

  const FilterControls = () => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      <div>
        <label className="block text-[11px] font-medium text-[#64748B] dark:text-slate-400 mb-1">
          Audio Category
        </label>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="w-full px-3 py-2.5 rounded-lg text-xs bg-white dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
        >
          <option value="All">All Categories</option>
          {CATALOGUE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-[11px] font-medium text-[#64748B] dark:text-slate-400 mb-1">Genre</label>
        <select
          value={genreFilter}
          onChange={(e) => setGenreFilter(e.target.value)}
          className="w-full px-3 py-2.5 rounded-lg text-xs bg-white dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
        >
          <option value="All">All Genres</option>
          {uniqueGenres.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-[11px] font-medium text-[#64748B] dark:text-slate-400 mb-1">BPM Tempo</label>
        <select
          value={bpmRange}
          onChange={(e) => setBpmRange(e.target.value as typeof bpmRange)}
          className="w-full px-3 py-2.5 rounded-lg text-xs bg-white dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
        >
          <option value="all">Any Tempo</option>
          <option value="slow">Under 90 BPM</option>
          <option value="mid">90 – 120 BPM</option>
          <option value="fast">Over 120 BPM</option>
        </select>
      </div>

      <div>
        <label className="block text-[11px] font-medium text-[#64748B] dark:text-slate-400 mb-1">Musical Key</label>
        <select
          value={keyFilter}
          onChange={(e) => setKeyFilter(e.target.value)}
          className="w-full px-3 py-2.5 rounded-lg text-xs bg-white dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
        >
          <option value="All">All Keys</option>
          {uniqueKeys.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-[11px] font-medium text-[#64748B] dark:text-slate-400 mb-1">Mood</label>
        <select
          value={moodFilter}
          onChange={(e) => setMoodFilter(e.target.value)}
          className="w-full px-3 py-2.5 rounded-lg text-xs bg-white dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
        >
          <option value="All">All Moods</option>
          {uniqueMoods.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-[11px] font-medium text-[#64748B] dark:text-slate-400 mb-1">
          Instrumentation
        </label>
        <input
          type="text"
          value={instrumentationFilter}
          onChange={(e) => setInstrumentationFilter(e.target.value)}
          placeholder="e.g. Bass, Organ, Percussion"
          className="w-full px-3 py-2.5 rounded-lg text-xs bg-white dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
        />
      </div>

      <div>
        <label className="block text-[11px] font-medium text-[#64748B] dark:text-slate-400 mb-1">Duration</label>
        <select
          value={durationRange}
          onChange={(e) => setDurationRange(e.target.value as typeof durationRange)}
          className="w-full px-3 py-2.5 rounded-lg text-xs bg-white dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
        >
          <option value="all">Any Length</option>
          <option value="short">Under 1 min</option>
          <option value="medium">1 – 3 min</option>
          <option value="long">Over 3 min</option>
        </select>
      </div>

      <div>
        <label className="block text-[11px] font-medium text-[#64748B] dark:text-slate-400 mb-1">
          Licensing Availability
        </label>
        <select
          value={licensingFilter}
          onChange={(e) => setLicensingFilter(e.target.value)}
          className="w-full px-3 py-2.5 rounded-lg text-xs bg-white dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
        >
          <option value="All">All Licensing States</option>
          <option value="Available">Enquiry Available</option>
          <option value="Personal Use">Personal Use</option>
          <option value="Non-Exclusive Commercial Use">Non-Exclusive Commercial</option>
          <option value="Exclusive Licensing">Exclusive Licensing</option>
          <option value="Custom Licensing">Custom Licensing</option>
        </select>
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-8">
      {/* Header */}
      <header className="border-b border-slate-900/8 dark:border-white/10 pb-6">
        <p className="text-xs font-mono uppercase tracking-widest text-[#0078D4] dark:text-[#50B0F0] font-semibold mb-2">
          Music Discovery & Licensing Foundation
        </p>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight">
              Kulzbeat Catalogue
            </h1>
            <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1">
              {usingSampleCatalogue
                ? 'Showing clearly labelled sample audio previews. Master files remain private and protected.'
                : 'Searchable original songs, instrumentals, beats, jingles, and production works. Public audio is preview-only.'}
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#64748B] dark:text-slate-400">
            {filteredTracks.length} {filteredTracks.length === 1 ? 'result' : 'results'}
          </span>
        </div>
      </header>

      {/* Search, Sort & Filter Toolbar */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search by title, genre, category, mood, or credit..."
              aria-label="Search catalogue"
              className="w-full pl-10 pr-4 py-3 rounded-xl text-sm bg-white dark:bg-[#252525] border border-slate-900/10 dark:border-white/10 focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(true)}
              className="lg:hidden inline-flex items-center gap-2 px-4 py-3 rounded-xl fluent-card text-xs font-semibold min-h-[44px]"
            >
              <SlidersHorizontal className="w-4 h-4 text-[#0078D4] dark:text-[#50B0F0]" />
              <span>Filters</span>
            </button>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="Sort results"
              className="px-3.5 py-3 rounded-xl text-xs font-medium bg-white dark:bg-[#252525] border border-slate-900/10 dark:border-white/10 focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none min-h-[44px]"
            >
              <option value="newest">Sort: Latest</option>
              <option value="title">Sort: Title A–Z</option>
              <option value="bpm_asc">Sort: BPM Low–High</option>
              <option value="bpm_desc">Sort: BPM High–Low</option>
            </select>

            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1.5 px-3.5 py-3 rounded-xl fluent-card hover:border-[#0078D4]/50 dark:hover:border-[#50B0F0]/50 text-xs font-medium min-h-[44px] whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Clear</span>
            </button>
          </div>
        </div>

        {/* Desktop Filter Matrix */}
        <div className="hidden lg:block p-4 rounded-2xl fluent-card">
          <FilterControls />
        </div>
      </div>

      {/* Mobile Slide-Up Filter Sheet */}
      {mobileFiltersOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/55 backdrop-blur-sm">
          <div className="bg-[#F3F6FA] dark:bg-[#252525] rounded-t-3xl border-t border-slate-900/10 dark:border-white/10 p-6 max-h-[85vh] overflow-y-auto">
            <div className="w-10 h-1.5 bg-slate-900/15 dark:bg-white/20 rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display font-bold text-base">Filter Catalogue</h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
                className="w-11 h-11 flex items-center justify-center rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <FilterControls />
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={clearFilters}
                className="flex-1 py-3 rounded-xl border border-slate-900/15 dark:border-white/15 bg-white dark:bg-[#1C1C1C] text-sm font-semibold"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="flex-1 py-3 rounded-xl fluent-btn-primary text-sm font-semibold"
              >
                Show {filteredTracks.length} Results
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-72 rounded-2xl bg-slate-900/5 dark:bg-white/5 animate-pulse" />
          ))}
        </div>
      ) : paginated.length === 0 ? (
        <div className="rounded-2xl fluent-card p-10 text-center">
          <p className="font-display font-semibold text-lg mb-2">
            No matching productions found
          </p>
          <p className="text-sm text-[#64748B] dark:text-slate-400 mb-5">
            Try clearing or broadening your search terms and filter selections.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="px-5 py-2.5 rounded-xl fluent-btn-primary text-sm font-semibold"
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {paginated.map((track) => (
              <TrackCard key={track.id} track={track} queueList={filteredTracks} />
            ))}
          </div>

          {filteredTracks.length > visibleCount && (
            <div className="flex justify-center pt-4">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="px-6 py-3 rounded-xl fluent-card hover:border-[#0078D4] dark:hover:border-[#50B0F0] text-sm font-semibold"
              >
                Load More ({filteredTracks.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
