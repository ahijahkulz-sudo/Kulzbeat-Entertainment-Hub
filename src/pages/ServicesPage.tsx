import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { ArtworkImage } from '../components/ArtworkImage';
import { useSiteData } from '../contexts/SiteDataContext';

export const ServicesPage: React.FC = () => {
  const { services } = useSiteData();
  const [selectedGroup, setSelectedGroup] = useState('All');

  const groups = useMemo(
    () => ['All', ...Array.from(new Set(services.map((s) => s.group)))],
    [services],
  );

  const visibleServices = useMemo(
    () =>
      selectedGroup === 'All'
        ? services
        : services.filter((s) => s.group === selectedGroup),
    [services, selectedGroup],
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-10">
      <header className="border-b border-black/10 dark:border-white/10 pb-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-[#CA8A04] dark:text-[#FACC15] mb-2">
            Professional Studio Offerings
          </p>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight mb-3">
            Our Services
          </h1>
          <p className="text-sm sm:text-base text-[#4A4A48] dark:text-neutral-400 max-w-2xl">
            Every engagement is scoped to your artistic goals, deliverables, and timeline. Services operate on tailored quotation unless fixed pricing is published by an administrator.
          </p>
        </div>

        <Link
          to="/book"
          className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#FACC15] text-[#101010] font-bold text-sm hover:bg-[#EAB308] transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
        >
          <span>Book Kulzbeat</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </header>

      {/* Group Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {groups.map((grp) => (
          <button
            key={grp}
            type="button"
            onClick={() => setSelectedGroup(grp)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap min-h-[40px] ${
              selectedGroup === grp
                ? 'bg-[#FACC15] text-[#101010]'
                : 'bg-white dark:bg-[#181818] border border-black/10 dark:border-white/10 hover:border-[#FACC15]'
            }`}
          >
            {grp}
          </button>
        ))}
      </div>

      {/* Services Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {visibleServices.map((svc) => (
          <article
            key={svc.id}
            className="rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#202020] overflow-hidden flex flex-col"
          >
            <div className="aspect-video bg-[#181818]">
              <ArtworkImage
                src={svc.imageUrl}
                alt={svc.title}
                title={svc.title}
              />
            </div>

            <div className="p-5 flex-1 flex flex-col">
              <div className="flex items-center justify-between text-xs text-[#777777] mb-2">
                <span>{svc.group}</span>
                <span className="font-mono font-medium text-[#CA8A04] dark:text-[#FACC15]">
                  {svc.pricingMode === 'fixed' && svc.priceLabel
                    ? svc.priceLabel
                    : 'By Quotation'}
                </span>
              </div>

              <h2 className="font-display font-bold text-xl tracking-tight mb-2">
                <Link
                  to={`/services/${svc.slug}`}
                  className="hover:text-[#CA8A04] dark:hover:text-[#FACC15] transition-colors"
                >
                  {svc.title}
                </Link>
              </h2>

              <p className="text-sm text-[#4A4A48] dark:text-neutral-400 leading-relaxed mb-4">
                {svc.shortDescription}
              </p>

              {svc.deliverables.length > 0 && (
                <div className="mb-5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#777777] mb-2">
                    What You Receive
                  </p>
                  <ul className="space-y-1.5">
                    {svc.deliverables.slice(0, 3).map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2 text-xs text-[#4A4A48] dark:text-neutral-300"
                      >
                        <Check className="w-3.5 h-3.5 text-[#CA8A04] dark:text-[#FACC15] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-auto pt-4 border-t border-black/5 dark:border-white/5 flex items-center justify-between gap-2">
                <Link
                  to={`/services/${svc.slug}`}
                  className="text-xs font-semibold hover:text-[#CA8A04] dark:hover:text-[#FACC15]"
                >
                  Full Scope
                </Link>
                <Link
                  to={`/book?type=${encodeURIComponent(svc.title)}`}
                  className="px-4 py-2 rounded-lg bg-[#FACC15] text-[#101010] text-xs font-bold hover:bg-[#EAB308] transition-colors whitespace-nowrap"
                >
                  Book Service
                </Link>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
