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
    <footer className="border-t border-slate-900/8 dark:border-white/10 bg-white/75 dark:bg-[#252525]/70 backdrop-blur-md mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-slate-900/8 dark:border-white/10">
          {/* Brand Column */}
          <div className="md:col-span-2">
            <div className="flex items-center gap-3 mb-3">
              <img
                src={theme === 'dark' ? '/kulzbeat-icon-dark.png' : '/kulzbeat-icon.png'}
                alt="Kulzbeat Entertainment Hub icon"
                className="w-10 h-10 rounded-xl shrink-0 shadow-xs"
              />
              <div>
                <p className="font-display font-bold text-base tracking-tight text-[#1A1A1A] dark:text-[#F5F5F5]">
                  {settings.companyName}
                </p>
                <p className="text-xs font-semibold text-[#0078D4] dark:text-[#50B0F0]">
                  {settings.motto}
                </p>
              </div>
            </div>
            <p className="text-sm text-[#475569] dark:text-slate-300 max-w-md leading-relaxed">
              {settings.footerDescription}
            </p>
            <p className="mt-3 text-xs text-[#64748B] dark:text-slate-400">
              {settings.positioning}
            </p>
          </div>

          {/* Navigation */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-3">
              Platform & Market
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/market" className="hover:text-[#0078D4] dark:hover:text-[#50B0F0] transition-colors">
                  Track Market
                </Link>
              </li>
              <li>
                <Link to="/community" className="hover:text-[#0078D4] dark:hover:text-[#50B0F0] transition-colors">
                  Creator Community
                </Link>
              </li>
              <li>
                <Link to="/community/collaborations" className="hover:text-[#0078D4] dark:hover:text-[#50B0F0] transition-colors">
                  Collaboration Hub
                </Link>
              </li>
              <li>
                <Link to="/producers" className="hover:text-[#0078D4] dark:hover:text-[#50B0F0] transition-colors">
                  Producers
                </Link>
              </li>
              <li>
                <Link to="/drumtrigger" className="hover:text-[#0078D4] dark:hover:text-[#50B0F0] transition-colors">
                  DrumTrigger
                </Link>
              </li>
              <li>
                <Link to="/catalogue" className="hover:text-[#0078D4] dark:hover:text-[#50B0F0] transition-colors">
                  Music Catalogue
                </Link>
              </li>
              <li>
                <Link to="/services" className="hover:text-[#0078D4] dark:hover:text-[#50B0F0] transition-colors">
                  Our Services
                </Link>
              </li>
              <li>
                <Link to="/book" className="hover:text-[#0078D4] dark:hover:text-[#50B0F0] transition-colors">
                  Book Kulzbeat
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact & Legal */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-3">
              Accounts & Connect
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/auth" className="hover:text-[#0078D4] dark:hover:text-[#50B0F0] transition-colors">
                  Join as Producer or Artist
                </Link>
              </li>
              <li>
                <Link to="/artist" className="hover:text-[#0078D4] dark:hover:text-[#50B0F0] transition-colors">
                  Artist Dashboard
                </Link>
              </li>
              <li>
                <Link to="/producer" className="hover:text-[#0078D4] dark:hover:text-[#50B0F0] transition-colors">
                  Producer Dashboard
                </Link>
              </li>
              <li className="text-[#475569] dark:text-slate-300 break-all">
                <a
                  href={`mailto:${settings.contactEmail}`}
                  className="hover:text-[#0078D4] dark:hover:text-[#50B0F0] transition-colors"
                >
                  {settings.contactEmail}
                </a>
              </li>
              {settings.contactPhone &&
                settings.contactPhone !== 'Configured via Admin Dashboard' && (
                  <li className="text-[#475569] dark:text-slate-300">
                    {settings.contactPhone}
                  </li>
                )}
              <li>
                <Link to="/privacy" className="hover:text-[#0078D4] dark:hover:text-[#50B0F0] transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-[#0078D4] dark:hover:text-[#50B0F0] transition-colors">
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
                    className="text-xs font-medium text-[#64748B] dark:text-slate-400 hover:text-[#0078D4] dark:hover:text-[#50B0F0]"
                  >
                    {social.label}
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#64748B] dark:text-slate-400">
          <p>{settings.copyrightText}</p>
          <div className="flex items-center gap-4">
            <Link to="/about" className="hover:text-[#1A1A1A] dark:hover:text-[#F5F5F5] transition-colors">
              About
            </Link>
            <Link to="/contact" className="hover:text-[#1A1A1A] dark:hover:text-[#F5F5F5] transition-colors">
              Contact
            </Link>
            <Link to="/admin" className="hover:text-[#1A1A1A] dark:hover:text-[#F5F5F5] transition-colors">
              Admin Access
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
