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
      <header className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch border-b border-black/10 dark:border-white/10 pb-10">
        <div className="lg:col-span-7 flex flex-col justify-center">
          <p className="text-xs font-mono uppercase tracking-widest text-[#CA8A04] dark:text-[#FACC15] mb-3">
            About {settings.companyName} · {settings.motto}
          </p>
          <h1 className="font-display font-extrabold text-3xl sm:text-5xl tracking-tight text-balance mb-5">
            {about.aboutHeadline}
          </h1>
          <p className="text-base text-[#4A4A48] dark:text-neutral-300 leading-relaxed">
            {about.aboutIntro}
          </p>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-2xl overflow-hidden border border-black/10 dark:border-white/10 aspect-video lg:h-full bg-[#181818]">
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
            className="rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#202020] p-6 sm:p-7"
          >
            <span className="font-mono text-xs text-[#777777] tabular-nums block mb-2">
              {String(idx + 1).padStart(2, '0')}
            </span>
            <h2 className="font-display font-bold text-xl tracking-tight mb-3">
              {sec.label}
            </h2>
            <p className="text-sm sm:text-base text-[#4A4A48] dark:text-neutral-300 leading-relaxed">
              {sec.body}
            </p>
          </article>
        ))}
      </section>

      <section className="rounded-3xl bg-[#181818] text-white border border-white/10 p-8 sm:p-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div>
          <h2 className="font-display font-bold text-2xl tracking-tight mb-1">
            Build Your Next Sound With Kulzbeat
          </h2>
          <p className="text-sm text-neutral-400">
            Start a structured project application or explore our 16 production & engineering services.
          </p>
        </div>
        <Link
          to="/book"
          className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#FACC15] text-[#101010] font-bold text-sm hover:bg-[#EAB308] whitespace-nowrap shrink-0"
        >
          <span>Book Kulzbeat</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </section>
    </div>
  );
};
