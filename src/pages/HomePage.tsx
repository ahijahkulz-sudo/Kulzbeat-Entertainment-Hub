import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, AudioWaveform, Briefcase, Disc3, Play, Sparkles } from 'lucide-react';
import { ArtworkImage } from '../components/ArtworkImage';
import { TrackCard } from '../components/TrackCard';
import { useSiteData } from '../contexts/SiteDataContext';

export const HomePage: React.FC = () => {
  const {
    homepage,
    catalogue,
    usingSampleCatalogue,
    categories,
    services,
    portfolio,
    loading,
  } = useSiteData();

  const featuredTracks = catalogue.filter((t) => t.isFeatured).slice(0, 4);
  const displayFeatured = featuredTracks.length > 0 ? featuredTracks : catalogue.slice(0, 4);
  const recentDatabaseTracks = usingSampleCatalogue ? [] : catalogue.slice(0, 4);
  const featuredServices = services.slice(0, 6);

  return (
    <div className="space-y-16 sm:space-y-20">
      {/* Section A: Fluent Windows 11 Hero */}
      <section className="relative overflow-hidden border-b border-slate-900/8 dark:border-white/10 bg-gradient-to-br from-[#0078D4]/[0.07] via-transparent to-[#50B0F0]/[0.07] dark:from-[#0078D4]/[0.16] dark:via-transparent dark:to-[#50B0F0]/[0.08]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 sm:py-16 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-mono tracking-widest uppercase text-[#0078D4] dark:text-[#50B0F0] font-semibold mb-3">
              {homepage.heroTitle} · Synergy and Creation
            </p>
            <h1 className="font-display font-extrabold text-[clamp(2.1rem,4vw,3.5rem)] leading-[1.06] tracking-tight text-balance text-[#1A1A1A] dark:text-[#F5F5F5] mb-5">
              {homepage.heroStatement}
            </h1>
            <p className="text-base sm:text-lg text-[#475569] dark:text-slate-300 max-w-2xl leading-relaxed mb-8">
              {homepage.heroSupportText}
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/book"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl fluent-btn-primary font-semibold text-sm whitespace-nowrap shrink-0 min-h-[44px]"
              >
                <span>{homepage.heroPrimaryCta}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/market"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl border border-[#0078D4]/30 dark:border-[#50B0F0]/35 bg-[#0078D4]/8 dark:bg-[#50B0F0]/12 hover:bg-[#0078D4]/15 dark:hover:bg-[#50B0F0]/20 text-[#0F6CBD] dark:text-[#50B0F0] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
              >
                <span>Track Market</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/catalogue"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl fluent-card hover:border-[#0078D4]/50 dark:hover:border-[#50B0F0]/50 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
              >
                <Play className="w-4 h-4 text-[#0078D4] dark:text-[#50B0F0]" />
                <span>{homepage.heroSecondaryCta}</span>
              </Link>
            </div>

            <p className="mt-8 text-xs font-medium tracking-wide text-[#64748B] dark:text-slate-400">
              Music Production · Recording · Audio Engineering · Creative Development · Artist Development
            </p>
          </div>

          <div className="lg:col-span-5">
            <div className="relative rounded-2xl overflow-hidden border border-slate-900/10 dark:border-white/12 shadow-lg aspect-video lg:aspect-auto lg:h-full min-h-[260px] bg-[#252525]">
              <ArtworkImage
                src={homepage.heroImageUrl}
                alt="Kulzbeat Entertainment Hub studio mixing console and acoustic control room"
                title="Kulzbeat Studio Control Room"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />
              <div className="absolute bottom-4 left-4 right-4 text-white">
                <p className="text-xs font-mono uppercase tracking-wider text-[#50B0F0]">
                  Concept to Master
                </p>
                <p className="text-sm font-medium text-white/95">
                  Full-cycle production, live instrument tracking, mixing & mastering.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section B: Featured Productions */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
              Featured Productions
            </h2>
            <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1">
              {usingSampleCatalogue
                ? 'Sample studio previews demonstrating playback and discovery. Publish genuine releases via Admin.'
                : 'Selected productions curated from the Kulzbeat catalogue.'}
            </p>
          </div>
          <Link
            to="/catalogue"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#0078D4] dark:text-[#50B0F0] hover:underline whitespace-nowrap shrink-0 min-h-[44px]"
          >
            <span>View All</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-72 rounded-2xl bg-slate-900/5 dark:bg-white/5 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="flex lg:grid lg:grid-cols-4 gap-4 sm:gap-5 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0 snap-x snap-mandatory">
            {displayFeatured.map((track) => (
              <div key={track.id} className="min-w-[260px] sm:min-w-[280px] lg:min-w-0 snap-start">
                <TrackCard track={track} queueList={displayFeatured} />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section C: Explore Our Sound Universe */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
              Explore Our Sound Universe
            </h2>
            <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1">
              Jump directly into filtered sonic territories across our catalogue.
            </p>
          </div>
          <Link
            to="/explore"
            className="text-xs sm:text-sm font-semibold text-[#0078D4] dark:text-[#50B0F0] hover:underline whitespace-nowrap shrink-0"
          >
            Explore Hub
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {categories.map((cat, idx) => {
            const targetQuery = cat.catalogueCategory
              ? `/catalogue?category=${encodeURIComponent(cat.catalogueCategory)}`
              : cat.genreFilter
                ? `/catalogue?genre=${encodeURIComponent(cat.genreFilter)}`
                : `/catalogue?q=${encodeURIComponent(cat.name)}`;
            return (
              <Link
                key={cat.id}
                to={targetQuery}
                className="group rounded-2xl p-5 fluent-card fluent-card-hover flex flex-col justify-between min-h-[144px]"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="font-mono text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#64748B] dark:text-slate-400 group-hover:text-[#0078D4] dark:group-hover:text-[#50B0F0] group-hover:translate-x-0.5 transition-all" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base tracking-tight mb-1 group-hover:text-[#0078D4] dark:group-hover:text-[#50B0F0] transition-colors">
                    {cat.name}
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 line-clamp-2 leading-relaxed">
                    {cat.description}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Section D: Recently Added */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
              Recently Added
            </h2>
            <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1">
              Latest published entries retrieved directly from the Kulzbeat database.
            </p>
          </div>
          <Link
            to="/catalogue"
            className="text-xs sm:text-sm font-semibold text-[#0078D4] dark:text-[#50B0F0] hover:underline whitespace-nowrap shrink-0"
          >
            Browse Catalogue
          </Link>
        </div>

        {recentDatabaseTracks.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {recentDatabaseTracks.map((track) => (
              <TrackCard key={track.id} track={track} queueList={recentDatabaseTracks} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl fluent-card p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-[#0078D4]/12 dark:bg-[#50B0F0]/15 flex items-center justify-center shrink-0">
                <Disc3 className="w-5 h-5 text-[#0078D4] dark:text-[#50B0F0]" />
              </div>
              <div>
                <h3 className="font-display font-semibold text-base mb-1">
                  Awaiting Administrator Catalogue Releases
                </h3>
                <p className="text-sm text-[#64748B] dark:text-slate-400 max-w-xl">
                  No genuine productions have been published to the live database yet. Sample previews are shown in Featured Productions above until the administrator publishes official entries.
                </p>
              </div>
            </div>
            <Link
              to="/admin"
              className="px-4 py-2.5 rounded-lg border border-slate-900/12 dark:border-white/15 bg-white dark:bg-[#2D2D2D] text-xs font-semibold hover:border-[#0078D4] dark:hover:border-[#50B0F0] whitespace-nowrap shrink-0 transition-colors"
            >
              Manage in Admin
            </Link>
          </div>
        )}
      </section>

      {/* Section E: Kulzbeat Sound Lab */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="rounded-3xl overflow-hidden fluent-card grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 aspect-video lg:aspect-auto min-h-[260px] bg-[#252525]">
            <ArtworkImage
              src={homepage.soundLabImageUrl}
              alt="Kulzbeat Sound Lab analog outboard mastering hardware"
              title="Kulzbeat Sound Lab"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-center">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#0078D4] dark:text-[#50B0F0] font-semibold mb-3">
              <AudioWaveform className="w-4 h-4" />
              <span>Kulzbeat Sound Lab</span>
            </div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-tight mb-3">
              Precision Engineering From Tracking to Master
            </h2>
            <p className="text-sm sm:text-base text-[#475569] dark:text-slate-300 leading-relaxed mb-6">
              Explore how Kulzbeat approaches composition, vocal capture, live instrument tracking, tonal balance, and final mastering—including our interactive A/B comparison suite.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/sound-lab"
                className="px-5 py-3 rounded-xl fluent-btn-primary font-semibold text-sm whitespace-nowrap"
              >
                Enter Sound Lab
              </Link>
              <Link
                to="/services"
                className="px-5 py-3 rounded-xl border border-slate-900/12 dark:border-white/15 bg-white dark:bg-[#2D2D2D] font-semibold text-sm hover:border-[#0078D4] dark:hover:border-[#50B0F0] transition-colors whitespace-nowrap"
              >
                Explore Services
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Section F: Our Services */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
              Our Services
            </h2>
            <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1">
              Structured audio production, recording, engineering, and consultation workflows.
            </p>
          </div>
          <Link
            to="/services"
            className="text-xs sm:text-sm font-semibold text-[#0078D4] dark:text-[#50B0F0] hover:underline whitespace-nowrap shrink-0"
          >
            All {services.length} Services
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {featuredServices.map((svc, idx) => (
            <Link
              key={svc.id}
              to={`/services/${svc.slug}`}
              className="group rounded-2xl p-5 fluent-card fluent-card-hover flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-slate-400 mb-3">
                  <span className="font-mono tabular-nums">
                    {String(idx + 1).padStart(2, '0')} · {svc.group}
                  </span>
                  <span>{svc.priceLabel || 'By Quotation'}</span>
                </div>
                <h3 className="font-display font-bold text-lg tracking-tight mb-2 group-hover:text-[#0078D4] dark:group-hover:text-[#50B0F0] transition-colors">
                  {svc.title}
                </h3>
                <p className="text-sm text-[#475569] dark:text-slate-400 leading-relaxed line-clamp-2">
                  {svc.shortDescription}
                </p>
              </div>
              <div className="mt-5 pt-3 border-t border-slate-900/6 dark:border-white/8 flex items-center justify-between text-xs font-semibold text-[#0078D4] dark:text-[#50B0F0]">
                <span>View Deliverables</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Section G: Selected Portfolio */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
              Selected Portfolio
            </h2>
            <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1">
              Completed works and production credits published by the studio.
            </p>
          </div>
          <Link
            to="/portfolio"
            className="text-xs sm:text-sm font-semibold text-[#0078D4] dark:text-[#50B0F0] hover:underline whitespace-nowrap shrink-0"
          >
            View Portfolio
          </Link>
        </div>

        {portfolio.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {portfolio.slice(0, 3).map((proj) => (
              <div
                key={proj.id}
                className="rounded-2xl fluent-card overflow-hidden flex flex-col"
              >
                <div className="aspect-video bg-[#252525]">
                  <ArtworkImage
                    src={proj.artworkUrl}
                    alt={proj.title}
                    title={proj.title}
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="text-xs text-[#64748B] dark:text-slate-400 mb-1">
                    {proj.category}
                    {proj.releaseYear ? ` · ${proj.releaseYear}` : ''}
                  </div>
                  <h3 className="font-display font-bold text-lg mb-1">{proj.title}</h3>
                  <p className="text-xs font-semibold text-[#0078D4] dark:text-[#50B0F0] mb-2">
                    {proj.clientOrArtist}
                  </p>
                  <p className="text-sm text-[#475569] dark:text-slate-400 line-clamp-2 mb-3">
                    {proj.description}
                  </p>
                  <p className="mt-auto text-xs text-[#64748B] dark:text-slate-400 pt-3 border-t border-slate-900/6 dark:border-white/8">
                    Credits: {proj.credits}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl fluent-card p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-[#0078D4]/10 dark:bg-[#50B0F0]/15 flex items-center justify-center shrink-0">
                <Briefcase className="w-5 h-5 text-[#0078D4] dark:text-[#50B0F0]" />
              </div>
              <div>
                <h3 className="font-display font-semibold text-base mb-1">
                  Portfolio Credits Managed by Studio Admin
                </h3>
                <p className="text-sm text-[#64748B] dark:text-slate-400 max-w-xl">
                  Only genuine verified client projects supplied by the administrator are published here. No fabricated releases or unverified testimonials are displayed.
                </p>
              </div>
            </div>
            <Link
              to="/book"
              className="px-4 py-2.5 rounded-lg fluent-btn-primary text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Start a Project
            </Link>
          </div>
        )}
      </section>

      {/* Section H: Fluent Blue Studio Booking Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="rounded-3xl bg-gradient-to-br from-[#0F6CBD] via-[#0078D4] to-[#0B4F8A] dark:from-[#252525] dark:via-[#1E2B3A] dark:to-[#1C1C1C] text-white border border-[#0078D4]/30 dark:border-white/10 shadow-xl p-8 sm:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-sky-200 dark:text-[#50B0F0] mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Ready When You Are</span>
            </div>
            <h2 className="font-display font-extrabold text-2xl sm:text-4xl tracking-tight text-balance max-w-2xl">
              {homepage.bookingBannerHeadline}
            </h2>
          </div>
          <Link
            to="/book"
            className="inline-flex items-center justify-center gap-2 px-7 py-4 rounded-xl bg-white text-[#0F6CBD] hover:bg-sky-50 dark:bg-[#0078D4] dark:text-white dark:hover:bg-[#0F6CBD] font-bold text-sm transition-colors whitespace-nowrap shrink-0 min-h-[48px] shadow-md"
          >
            <span>{homepage.bookingBannerCta}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </div>
  );
};
