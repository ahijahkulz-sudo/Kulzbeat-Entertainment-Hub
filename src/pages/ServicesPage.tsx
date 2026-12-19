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
      <header className="border-b border-slate-900/10 dark:border-white/10 pb-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-[#0078D4] dark:text-[#50B0F0] mb-2">
            Professional Studio Offerings
          </p>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#1A1A1A] dark:text-[#F5F5F5] mb-3">
            Our Services
          </h1>
          <p className="text-sm sm:text-base text-[#64748B] dark:text-slate-300 max-w-2xl">
            Every engagement is scoped to your artistic goals, deliverables, and timeline. Services operate on tailored quotation unless fixed pricing is published by an administrator.
          </p>
        </div>

        <Link
          to="/book"
          className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl fluent-btn-primary font-semibold text-sm whitespace-nowrap shrink-0 min-h-[44px]"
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
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap min-h-[40px] ${
              selectedGroup === grp
                ? 'fluent-btn-primary'
                : 'fluent-card text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4]/40 dark:hover:border-[#50B0F0]/40'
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
            className="rounded-2xl fluent-card fluent-card-hover overflow-hidden flex flex-col"
          >
            <div className="aspect-video bg-[#1C1C1C]">
              <ArtworkImage
                src={svc.imageUrl}
                alt={svc.title}
                title={svc.title}
              />
            </div>

            <div className="p-5 flex-1 flex flex-col">
              <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-slate-400 mb-2">
                <span>{svc.group}</span>
                <span className="font-mono font-semibold text-[#0078D4] dark:text-[#50B0F0]">
                  {svc.pricingMode === 'fixed' && svc.priceLabel
                    ? svc.priceLabel
                    : 'By Quotation'}
                </span>
              </div>

              <h2 className="font-display font-bold text-xl tracking-tight text-[#1A1A1A] dark:text-[#F5F5F5] mb-2">
                <Link
                  to={`/services/${svc.slug}`}
                  className="hover:text-[#0078D4] dark:hover:text-[#50B0F0] transition-colors"
                >
                  {svc.title}
                </Link>
              </h2>

              <p className="text-sm text-[#64748B] dark:text-slate-300 leading-relaxed mb-4">
                {svc.shortDescription}
              </p>

              {svc.deliverables.length > 0 && (
                <div className="mb-5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-2">
                    What You Receive
                  </p>
                  <ul className="space-y-1.5">
                    {svc.deliverables.slice(0, 3).map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2 text-xs text-[#475569] dark:text-slate-300"
                      >
                        <Check className="w-3.5 h-3.5 text-[#0078D4] dark:text-[#50B0F0] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-auto pt-4 border-t border-slate-900/5 dark:border-white/10 flex items-center justify-between gap-2">
                <Link
                  to={`/services/${svc.slug}`}
                  className="text-xs font-semibold text-[#475569] dark:text-slate-300 hover:text-[#0078D4] dark:hover:text-[#50B0F0] transition-colors"
                >
                  Full Scope
                </Link>
                <Link
                  to={`/book?type=${encodeURIComponent(svc.title)}`}
                  className="px-4 py-2 rounded-lg fluent-btn-primary text-xs font-semibold whitespace-nowrap min-h-[36px] inline-flex items-center"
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
