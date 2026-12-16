import React from 'react';
import { Link } from 'react-router-dom';
import { useSiteData } from '../contexts/SiteDataContext';
import { useTheme } from '../contexts/ThemeContext';

export const SiteFooter: React.FC = () => {
  const { settings } = useSiteData();
  const { theme } = useTheme();

  const socialLinks = [
    { label: 'Instagram', url: settings.instagramUrl },
    { label: 'YouTube', url: settings.youtubeUrl },
    { label: 'Spotify', url: settings.spotifyUrl },
    { label: 'X', url: settings.xUrl },
  ].filter((s) => Boolean(s.url && s.url.trim()));

  return (
    <footer className="border-t border-black/10 dark:border-white/10 bg-[#ECECE8]/60 dark:bg-[#141414] mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-black/10 dark:border-white/10">
          {/* Brand Column */}
          <div className="md:col-span-2">
            <div className="flex items-center gap-3 mb-3">
              <img
                src={theme === 'dark' ? '/kulzbeat-icon-dark.png' : '/kulzbeat-icon.png'}
                alt="Kulzbeat Entertainment Hub icon"
                className="w-10 h-10 rounded-xl shrink-0"
              />
              <div>
                <p className="font-display font-bold text-base tracking-tight">
                  {settings.companyName}
                </p>
                <p className="text-xs font-medium text-[#CA8A04] dark:text-[#FACC15]">
                  {settings.motto}
                </p>
              </div>
            </div>
            <p className="text-sm text-[#4A4A48] dark:text-neutral-400 max-w-md leading-relaxed">
              {settings.footerDescription}
            </p>
            <p className="mt-3 text-xs text-[#777777]">{settings.positioning}</p>
          </div>

          {/* Navigation */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#777777] mb-3">
              Platform
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/services" className="hover:text-[#CA8A04] dark:hover:text-[#FACC15] transition-colors">
                  Our Services
                </Link>
              </li>
              <li>
                <Link to="/catalogue" className="hover:text-[#CA8A04] dark:hover:text-[#FACC15] transition-colors">
                  Music Catalogue
                </Link>
              </li>
              <li>
                <Link to="/sound-lab" className="hover:text-[#CA8A04] dark:hover:text-[#FACC15] transition-colors">
                  Kulzbeat Sound Lab
                </Link>
              </li>
              <li>
                <Link to="/portfolio" className="hover:text-[#CA8A04] dark:hover:text-[#FACC15] transition-colors">
                  Portfolio
                </Link>
              </li>
              <li>
                <Link to="/book" className="hover:text-[#CA8A04] dark:hover:text-[#FACC15] transition-colors">
                  Book Kulzbeat
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact & Legal */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#777777] mb-3">
              Connect
            </h3>
            <ul className="space-y-2 text-sm">
              <li className="text-[#4A4A48] dark:text-neutral-300 break-all">
                <a
                  href={`mailto:${settings.contactEmail}`}
                  className="hover:text-[#CA8A04] dark:hover:text-[#FACC15] transition-colors"
                >
                  {settings.contactEmail}
                </a>
              </li>
              {settings.contactPhone &&
                settings.contactPhone !== 'Configured via Admin Dashboard' && (
                  <li className="text-[#4A4A48] dark:text-neutral-300">
                    {settings.contactPhone}
                  </li>
                )}
              <li>
                <Link to="/contact" className="hover:text-[#CA8A04] dark:hover:text-[#FACC15] transition-colors">
                  Contact Studio
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-[#CA8A04] dark:hover:text-[#FACC15] transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-[#CA8A04] dark:hover:text-[#FACC15] transition-colors">
                  Terms of Use
                </Link>
              </li>
            </ul>

            {socialLinks.length > 0 && (
              <div className="flex flex-wrap gap-3 mt-4">
                {socialLinks.map((social) => (
                  <a
                    key={social.label}
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium text-[#4A4A48] dark:text-neutral-400 hover:text-[#CA8A04] dark:hover:text-[#FACC15]"
                  >
                    {social.label}
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#777777]">
          <p>{settings.copyrightText}</p>
          <div className="flex items-center gap-4">
            <Link to="/about" className="hover:text-[#101010] dark:hover:text-white transition-colors">
              About
            </Link>
            <Link to="/admin" className="hover:text-[#101010] dark:hover:text-white transition-colors">
              Admin Access
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
