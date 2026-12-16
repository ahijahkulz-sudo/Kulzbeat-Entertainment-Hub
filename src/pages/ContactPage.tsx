import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Mail, Phone } from 'lucide-react';
import { useSiteData } from '../contexts/SiteDataContext';

export const ContactPage: React.FC = () => {
  const { settings } = useSiteData();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-10">
      <header className="border-b border-black/10 dark:border-white/10 pb-8">
        <p className="text-xs font-mono uppercase tracking-widest text-[#CA8A04] dark:text-[#FACC15] mb-2">
          Studio Contact
        </p>
        <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight mb-3">
          Connect With {settings.companyName}
        </h1>
        <p className="text-sm sm:text-base text-[#4A4A48] dark:text-neutral-400 max-w-2xl">
          For production enquiries, mixing/mastering briefs, or booking dates, use our guided project application or reach our studio desk directly.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#202020] p-6 space-y-5">
          <h2 className="font-display font-bold text-xl">Direct Studio Channels</h2>

          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <Mail className="w-5 h-5 text-[#CA8A04] dark:text-[#FACC15] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs text-[#777777]">Studio Email</p>
                <a
                  href={`mailto:${settings.contactEmail}`}
                  className="font-semibold hover:text-[#CA8A04] dark:hover:text-[#FACC15] break-all"
                >
                  {settings.contactEmail}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Phone className="w-5 h-5 text-[#CA8A04] dark:text-[#FACC15] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-[#777777]">Studio Phone</p>
                <p className="font-semibold">{settings.contactPhone}</p>
              </div>
            </div>
          </div>

          <p className="text-xs text-[#777777] pt-4 border-t border-black/5 dark:border-white/5">
            {settings.positioning}
          </p>
        </div>

        <div className="rounded-2xl border border-black/10 dark:border-white/10 bg-[#181818] text-white p-6 flex flex-col justify-between">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-[#FACC15] mb-2">
              Project Application
            </p>
            <h2 className="font-display font-bold text-2xl mb-2">
              Planning a Production or Session?
            </h2>
            <p className="text-sm text-neutral-300 leading-relaxed mb-6">
              Our 5-step project booking flow captures your exact deliverables, reference links, and preferred schedule so our team can respond with precision.
            </p>
          </div>
          <Link
            to="/book"
            className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#FACC15] text-[#101010] font-bold text-sm hover:bg-[#EAB308] transition-colors self-start"
          >
            <span>Book Kulzbeat</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
};
