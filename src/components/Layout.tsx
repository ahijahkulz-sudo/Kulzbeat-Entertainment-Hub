import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  AudioWaveform,
  Briefcase,
  CalendarPlus,
  Compass,
  Disc3,
  Home,
  Info,
  Layers,
  Lock,
  Mail,
  Menu,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useAudioPlayer } from '../contexts/AudioPlayerContext';
import { useTheme } from '../contexts/ThemeContext';
import { AudioPlayerBar } from './AudioPlayerBar';
import { OfflineIndicator, PWAInstallButton } from './PWAControls';
import { SiteFooter } from './SiteFooter';

interface NavGroup {
  label: string;
  items: {
    to: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

const SIDEBAR_GROUPS: NavGroup[] = [
  {
    label: 'Discover',
    items: [
      { to: '/', label: 'Home', icon: Home },
      { to: '/explore', label: 'Explore', icon: Compass },
      { to: '/catalogue', label: 'Catalogue', icon: Disc3 },
    ],
  },
  {
    label: 'Studio',
    items: [
      { to: '/services', label: 'Our Services', icon: Layers },
      { to: '/sound-lab', label: 'Sound Lab', icon: AudioWaveform },
      { to: '/portfolio', label: 'Portfolio', icon: Briefcase },
      { to: '/book', label: 'Book Kulzbeat', icon: CalendarPlus },
    ],
  },
  {
    label: 'Company',
    items: [
      { to: '/about', label: 'About', icon: Info },
      { to: '/contact', label: 'Contact', icon: Mail },
    ],
  },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { theme, toggleTheme } = useTheme();
  const { user, isAdmin } = useAuth();
  const { currentTrack } = useAudioPlayer();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    navigate(trimmed ? `/catalogue?q=${encodeURIComponent(trimmed)}` : '/catalogue');
    setMobileMenuOpen(false);
  };

  const bottomPaddingClass = currentTrack
    ? 'pb-36 lg:pb-24'
    : 'pb-20 lg:pb-12';

  return (
    <div className="min-h-screen bg-[#F5F5F2] dark:bg-[#101010] text-[#101010] dark:text-white flex flex-col lg:flex-row">
      <OfflineIndicator />

      {/* Desktop Persistent Left Sidebar */}
      <aside
        className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 z-30 border-r border-black/10 dark:border-white/10 bg-[#ECECE8]/70 dark:bg-[#141414]"
        aria-label="Primary navigation"
      >
        {/* Brand Identity */}
        <div className="px-5 pt-5 pb-4 border-b border-black/10 dark:border-white/10">
          <Link to="/" className="flex items-center gap-3 group">
            <img
              src={theme === 'dark' ? '/kulzbeat-icon-dark.png' : '/kulzbeat-icon.png'}
              alt="Kulzbeat logo"
              className="w-10 h-10 rounded-xl shrink-0 transition-transform duration-200 group-hover:scale-105"
            />
            <div className="min-w-0">
              <span className="block font-display font-bold text-sm tracking-tight truncate">
                KULZBEAT
              </span>
              <span className="block text-[11px] font-medium text-[#777777] dark:text-neutral-400 truncate">
                Entertainment Hub
              </span>
            </div>
          </Link>

          {/* Sidebar Search */}
          <form onSubmit={handleSearchSubmit} className="mt-4 relative">
            <Search className="w-4 h-4 text-[#777777] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search sounds, BPM, mood..."
              aria-label="Search catalogue"
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg bg-white dark:bg-[#202020] border border-black/10 dark:border-white/10 placeholder:text-[#777777] focus:border-[#FACC15] focus:outline-none"
            />
          </form>
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {SIDEBAR_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#777777]">
                {group.label}
              </p>
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.to === '/'}
                        className={({ isActive }) =>
                          `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                            isActive
                              ? 'bg-[#FACC15] text-[#101010] font-semibold'
                              : 'text-[#4A4A48] dark:text-neutral-300 hover:bg-black/5 dark:hover:bg-white/5 hover:text-[#101010] dark:hover:text-white'
                          }`
                        }
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Bottom Utility Controls: Theme Switcher, Install App, Account / Admin */}
        <div className="p-4 border-t border-black/10 dark:border-white/10 space-y-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 min-h-[40px] rounded-lg border border-black/10 dark:border-white/10 bg-white dark:bg-[#202020] hover:border-[#FACC15] text-xs font-medium transition-colors whitespace-nowrap"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span>Light Mode</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" />
                  <span>Dark Mode</span>
                </>
              )}
            </button>
          </div>

          <PWAInstallButton />

          <Link
            to="/admin"
            className="w-full flex items-center justify-between px-3 py-2.5 min-h-[40px] rounded-lg border border-black/10 dark:border-white/10 bg-white/70 dark:bg-[#1C1C1C] hover:border-[#FACC15] text-xs font-medium transition-colors"
          >
            <span className="flex items-center gap-2 truncate">
              {isAdmin ? (
                <ShieldCheck className="w-4 h-4 text-[#CA8A04] dark:text-[#FACC15] shrink-0" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-[#777777] shrink-0" />
              )}
              <span className="truncate">
                {isAdmin ? 'Admin Dashboard' : user ? 'Studio Account' : 'Admin Access'}
              </span>
            </span>
          </Link>
        </div>
      </aside>

      {/* Mobile Compact Sticky Header (<56px to respect 15% mobile sticky cap) */}
      <header className="lg:hidden sticky top-0 z-30 h-14 px-4 flex items-center justify-between border-b border-black/10 dark:border-white/10 bg-[#F5F5F2]/95 dark:bg-[#101010]/95 backdrop-blur-md">
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <img
            src={theme === 'dark' ? '/kulzbeat-icon-dark.png' : '/kulzbeat-icon.png'}
            alt="Kulzbeat"
            className="w-8 h-8 rounded-lg"
          />
          <span className="font-display font-bold text-sm tracking-tight whitespace-nowrap">
            KULZBEAT
          </span>
        </Link>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => navigate('/catalogue')}
            aria-label="Search catalogue"
            className="w-11 h-11 flex items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
          >
            <Search className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="w-11 h-11 flex items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
          >
            {theme === 'dark' ? (
              <Sun className="w-5 h-5 text-[#FACC15]" />
            ) : (
              <Moon className="w-5 h-5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open studio navigation menu"
            className="w-11 h-11 flex items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Mobile Slide-Up Studio Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/60 backdrop-blur-sm">
          <div className="bg-[#F5F5F2] dark:bg-[#181818] rounded-t-3xl border-t border-black/10 dark:border-white/10 p-6 max-h-[85vh] overflow-y-auto">
            <div className="w-10 h-1.5 bg-black/20 dark:bg-white/20 rounded-full mx-auto mb-5" />
            <div className="flex items-center justify-between mb-4">
              <span className="font-display font-bold text-base">Kulzbeat Menu</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="w-11 h-11 flex items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSearchSubmit} className="mb-5 relative">
              <Search className="w-4 h-4 text-[#777777] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tracks, genres, moods..."
                className="w-full pl-10 pr-4 py-3 text-sm rounded-xl bg-white dark:bg-[#202020] border border-black/10 dark:border-white/10 focus:border-[#FACC15] focus:outline-none"
              />
            </form>

            <div className="space-y-5">
              {SIDEBAR_GROUPS.map((group) => (
                <div key={group.label}>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#777777] mb-2">
                    {group.label}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          end={item.to === '/'}
                          onClick={() => setMobileMenuOpen(false)}
                          className={({ isActive }) =>
                            `flex items-center gap-2.5 px-3 py-3 rounded-xl text-sm font-medium min-h-[44px] ${
                              isActive
                                ? 'bg-[#FACC15] text-[#101010] font-semibold'
                                : 'bg-white dark:bg-[#202020] border border-black/5 dark:border-white/5'
                            }`
                          }
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </NavLink>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 pt-5 border-t border-black/10 dark:border-white/10 flex flex-wrap gap-3">
              <PWAInstallButton compact />
              <Link
                to="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-black/5 dark:bg-white/10 text-sm font-medium"
              >
                <ShieldCheck className="w-4 h-4 text-[#CA8A04] dark:text-[#FACC15]" />
                <span>{isAdmin ? 'Admin Dashboard' : 'Admin Access'}</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className={`flex-1 lg:pl-64 min-w-0 flex flex-col ${bottomPaddingClass}`}>
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </div>

      {/* Persistent Audio Player */}
      <AudioPlayerBar />

      {/* Mobile Fixed Bottom Navigation Bar (56px height) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-14 pb-safe border-t border-black/10 dark:border-white/10 bg-[#F5F5F2]/95 dark:bg-[#141414]/95 backdrop-blur-md grid grid-cols-4 items-center"
        aria-label="Mobile bottom navigation"
      >
        {[
          { to: '/', label: 'Home', icon: Home },
          { to: '/explore', label: 'Explore', icon: Compass },
          { to: '/catalogue', label: 'Catalogue', icon: Disc3 },
          { to: '/book', label: 'Booking', icon: CalendarPlus },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center h-full min-h-[44px] transition-colors ${
                  isActive
                    ? 'text-[#CA8A04] dark:text-[#FACC15]'
                    : 'text-[#777777] dark:text-neutral-400'
                }`
              }
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium tracking-tight mt-0.5">{tab.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
};
