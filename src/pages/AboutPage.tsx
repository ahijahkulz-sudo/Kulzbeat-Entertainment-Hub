import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { ArtworkImage } from '../components/ArtworkImage';
import { useSiteData } from '../contexts/SiteDataContext';

export const AboutPage: React.FC = () => {
  const { about, homepage, settings } = useSiteData();

  const sections = [
    { label: 'Brand Philosophy', body: about.aboutPhilosophy },
    { label: 'Mission', body: about.aboutMission },
    { label: 'Creative Approach', body: about.aboutApproach },
    { label: 'Technical Capabilities', body: about.aboutCapabilities },
    { label: 'Professional Values', body: about.aboutValues },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-12">
      <header className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch border-b border-slate-900/10 dark:border-white/10 pb-10">
        <div className="lg:col-span-7 flex flex-col justify-center">
          <p className="text-xs font-mono uppercase tracking-widest text-[#0078D4] dark:text-[#50B0F0] mb-3">
            About {settings.companyName} · {settings.motto}
          </p>
          <h1 className="font-display font-extrabold text-3xl sm:text-5xl tracking-tight text-balance text-[#1A1A1A] dark:text-[#F5F5F5] mb-5">
            {about.aboutHeadline}
          </h1>
          <p className="text-base text-[#475569] dark:text-slate-300 leading-relaxed">
            {about.aboutIntro}
          </p>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-2xl overflow-hidden fluent-card aspect-video lg:h-full bg-[#1C1C1C]">
            <ArtworkImage
              src={homepage.heroImageUrl}
              alt="Kulzbeat studio environment"
              title="Kulzbeat Studio"
            />
          </div>
        </div>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {sections.map((sec, idx) => (
          <article
            key={sec.label}
            className="rounded-2xl fluent-card fluent-card-hover p-6 sm:p-7"
          >
            <span className="font-mono text-xs text-[#0078D4] dark:text-[#50B0F0] font-semibold tabular-nums block mb-2">
              {String(idx + 1).padStart(2, '0')}
            </span>
            <h2 className="font-display font-bold text-xl tracking-tight text-[#1A1A1A] dark:text-[#F5F5F5] mb-3">
              {sec.label}
            </h2>
            <p className="text-sm sm:text-base text-[#475569] dark:text-slate-300 leading-relaxed">
              {sec.body}
            </p>
          </article>
        ))}
      </section>

      <section className="rounded-3xl bg-gradient-to-br from-[#0F6CBD] via-[#0078D4] to-[#1C1C1C] text-white border border-white/15 p-8 sm:p-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 shadow-lg">
        <div>
          <h2 className="font-display font-bold text-2xl tracking-tight mb-1">
            Build Your Next Sound With Kulzbeat
          </h2>
          <p className="text-sm text-white/80">
            Start a structured project application or explore our 16 production & engineering services.
          </p>
        </div>
        <Link
          to="/book"
          className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white text-[#0F6CBD] font-semibold text-sm hover:bg-[#F3F6FA] transition-colors whitespace-nowrap shrink-0 min-h-[44px] shadow-sm"
        >
          <span>Book Kulzbeat</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </section>
    </div>
  );
};
