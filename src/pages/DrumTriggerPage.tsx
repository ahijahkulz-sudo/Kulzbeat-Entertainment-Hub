import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink, Headphones, Layers, Sliders } from 'lucide-react';
import { useSiteData } from '../contexts/SiteDataContext';

export const DrumTriggerPage: React.FC = () => {
  const { settings } = useSiteData();
  const hasExternalUrl = Boolean(settings.drumTriggerUrl && settings.drumTriggerUrl.trim().length > 0);

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:py-20">
      <div className="rounded-3xl fluent-card p-8 sm:p-12">
        <p className="text-xs font-mono font-bold uppercase tracking-[0.2em] text-[#0078D4] dark:text-[#50B0F0]">
          Kulzbeat Creative Ecosystem
        </p>
        <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-[#1A1A1A] sm:text-5xl dark:text-[#F5F5F5]">
          DrumTrigger Rhythm &amp; Beat Companion
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#475569] dark:text-slate-300">
          DrumTrigger connects rhythm programming, pocket design, and studio drum architecture with Kulzbeat&apos;s production studio and Track Market ecosystem.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-900/8 bg-[#F3F6FA] p-5 dark:border-white/8 dark:bg-[#1C1C1C]">
            <Sliders className="h-5 w-5 text-[#0078D4] dark:text-[#50B0F0]" />
            <h2 className="mt-3 font-display text-sm font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
              Precision Groove Shaping
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
              Sketch Afrobeat, Amapiano, and hip-hop drum pockets ready for studio arrangement or beat production.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-900/8 bg-[#F3F6FA] p-5 dark:border-white/8 dark:bg-[#1C1C1C]">
            <Layers className="h-5 w-5 text-[#0078D4] dark:text-[#50B0F0]" />
            <h2 className="mt-3 font-display text-sm font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
              Producer Workflow Ready
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
              Build finished instrumentals and publish your licensed releases directly into the Kulzbeat Track Market.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-900/8 bg-[#F3F6FA] p-5 dark:border-white/8 dark:bg-[#1C1C1C]">
            <Headphones className="h-5 w-5 text-[#0078D4] dark:text-[#50B0F0]" />
            <h2 className="mt-3 font-display text-sm font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
              Studio Finish &amp; Mixing
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
              Send rough rhythm ideas to Kulzbeat Engineering for live bass tracking, mixing, and mastering.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-4 border-t border-slate-900/8 pt-8 dark:border-white/10">
          {hasExternalUrl ? (
            <a
              href={settings.drumTriggerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl fluent-btn-primary px-6 py-3 text-sm font-semibold"
            >
              Launch DrumTrigger
              <ExternalLink className="h-4 w-4" />
            </a>
          ) : (
            <span className="inline-flex min-h-[46px] items-center rounded-xl border border-slate-900/12 bg-[#F3F6FA] px-5 py-3 text-sm font-medium text-[#64748B] dark:border-white/10 dark:bg-[#1C1C1C] dark:text-slate-400">
              External DrumTrigger URL can be configured by Admin in Site Settings
            </span>
          )}
          <Link
            to="/market"
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl fluent-card hover:border-[#0078D4] dark:hover:border-[#50B0F0] px-5 py-3 text-sm font-semibold transition-colors"
          >
            Explore Track Market
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/book"
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-[#0078D4] hover:underline dark:text-[#50B0F0]"
          >
            Book Studio Production
          </Link>
        </div>
      </div>
    </div>
  );
};
