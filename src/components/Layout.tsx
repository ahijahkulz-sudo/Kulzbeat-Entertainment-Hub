import React, { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  AudioWaveform,
  Briefcase,
  CalendarPlus,
  Compass,
  Disc3,
  Drum,
  Handshake,
  Headphones,
  Home,
  Info,
  Layers,
  LogIn,
  LogOut,
  Mail,
  Menu,
  MessageSquareText,
  Mic2,
  Moon,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Store,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useAudioPlayer } from '../contexts/AudioPlayerContext';
import { useCommunity } from '../contexts/CommunityContext';
import { useMarketplace } from '../contexts/MarketplaceContext';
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
    label: 'Track Market',
    items: [
      { to: '/market', label: 'Beat Market', icon: Store },
      { to: '/producers', label: 'Producers', icon: Users },
      { to: '/drumtrigger', label: 'DrumTrigger', icon: Drum },
    ],
  },
  {
    label: 'Community',
    items: [
      { to: '/community', label: 'Community', icon: MessageSquareText },
      { to: '/community/collaborations', label: 'Collaborations', icon: Handshake },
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
  const { user, isAdmin, isProducer, producerStatus, signOutUser } = useAuth();
  const { currentTrack } = useAudioPlayer();
  const { unreadNotificationsCount, isModerator } = useCommunity();
  const { cartItems } = useMarketplace();
  const navigate = useNavigate();
  const location = useLocation();

  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    const onMarketRoute =
      location.pathname.startsWith('/market') || location.pathname.startsWith('/producers');
    const onCommunityRoute = location.pathname.startsWith('/community');
    const base = onCommunityRoute ? '/community' : onMarketRoute ? '/market' : '/catalogue';
    navigate(trimmed ? `${base}?q=${encodeURIComponent(trimmed)}` : base);
    setMobileMenuOpen(false);
  };

  const bottomPaddingClass = currentTrack ? 'pb-36 lg:pb-24' : 'pb-20 lg:pb-12';
  const showProducerLink = Boolean(
    user && (isProducer || producerStatus === 'pending' || producerStatus === 'approved'),
  );

  return (
    <div className="min-h-screen bg-[#F3F6FA] dark:bg-[#1C1C1C] text-[#1A1A1A] dark:text-[#F5F5F5] flex flex-col lg:flex-row transition-colors duration-200">
      <OfflineIndicator />

      {/* Desktop Windows 11 Mica Left Sidebar */}
      <aside
        className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 z-30 fluent-mica border-r border-slate-900/8 dark:border-white/10"
        aria-label="Primary navigation"
      >
        {/* Brand Identity */}
        <div className="px-4 pt-5 pb-4 border-b border-slate-900/8 dark:border-white/10">
          <Link to="/" className="flex items-center gap-3 group px-1">
            <img
              src={theme === 'dark' ? '/kulzbeat-icon-dark.png' : '/kulzbeat-icon.png'}
              alt="Kulzbeat logo"
              className="w-10 h-10 rounded-xl shrink-0 shadow-sm transition-transform duration-200 group-hover:scale-105"
            />
            <div className="min-w-0">
              <span className="block font-display font-bold text-sm tracking-tight text-[#1A1A1A] dark:text-[#F5F5F5] truncate">
                KULZBEAT
              </span>
              <span className="block text-[11px] font-medium text-[#64748B] dark:text-slate-400 truncate">
                Studio & Track Market
              </span>
            </div>
          </Link>

          {/* Fluent Search Box */}
          <form onSubmit={handleSearchSubmit} className="mt-4 relative">
            <Search className="w-4 h-4 text-[#64748B] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search beats, BPM, mood..."
              aria-label="Search beats and catalogue"
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg bg-white dark:bg-[#252525] border border-slate-900/10 dark:border-white/12 placeholder:text-[#64748B] dark:placeholder:text-slate-400 focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors"
            />
          </form>
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {SIDEBAR_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="px-3 mb-1.5 text-[11px] font-semibold tracking-wide text-[#64748B] dark:text-slate-400">
                {group.label}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.to === '/'}
                        className={({ isActive }) =>
                          `relative flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-all duration-150 whitespace-nowrap ${
                            isActive
                              ? 'bg-white dark:bg-[#2A2A2A] text-[#0078D4] dark:text-[#50B0F0] font-semibold shadow-[0_1px_4px_rgba(15,23,42,0.06)] border border-slate-900/6 dark:border-white/10'
                              : 'text-[#475569] dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/6 hover:text-[#1A1A1A] dark:hover:text-[#F5F5F5] border border-transparent'
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            {isActive && (
                              <span
                                aria-hidden="true"
                                className="absolute left-0.5 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-full bg-[#0078D4] dark:bg-[#50B0F0]"
                              />
                            )}
                            <span className="flex items-center gap-2.5 min-w-0 pl-0.5">
                              <Icon
                                className={`w-4 h-4 shrink-0 ${
                                  isActive
                                    ? 'text-[#0078D4] dark:text-[#50B0F0]'
                                    : 'text-[#64748B] dark:text-slate-400'
                                }`}
                              />
                              <span className="truncate">{item.label}</span>
                            </span>
                            {item.to === '/community' && unreadNotificationsCount > 0 && (
                              <span className="px-1.5 py-0.5 rounded-md bg-[#0078D4] text-white dark:bg-[#50B0F0] dark:text-[#1C1C1C] text-[10px] font-bold tabular-nums shrink-0">
                                {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                              </span>
                            )}
                          </>
                        )}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Bottom Utility Controls */}
        <div className="p-3.5 border-t border-slate-900/8 dark:border-white/10 space-y-2 bg-white/40 dark:bg-[#252525]/50">
          <div className="flex items-center gap-2">
            <Link
              to="/checkout"
              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 min-h-[40px] rounded-lg border border-slate-900/10 dark:border-white/10 bg-white dark:bg-[#252525] hover:border-[#0078D4]/50 dark:hover:border-[#50B0F0]/50 text-xs font-semibold transition-colors whitespace-nowrap shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#0078D4] dark:text-[#50B0F0]" />
              <span className="tabular-nums">Cart ({cartItems.length})</span>
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="px-3 py-2 min-h-[40px] rounded-lg border border-slate-900/10 dark:border-white/10 bg-white dark:bg-[#252525] hover:border-[#0078D4]/50 dark:hover:border-[#50B0F0]/50 transition-colors shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-[#50B0F0]" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-[#0078D4]" />
              )}
            </button>
          </div>

          <PWAInstallButton />

          {!user ? (
            <Link
              to="/auth"
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 min-h-[40px] rounded-lg fluent-btn-primary text-xs font-semibold"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              <span>Join / Sign In</span>
            </Link>
          ) : (
            <div className="space-y-1.5">
              <Link
                to="/artist"
                className="w-full flex items-center gap-2 px-3 py-2 min-h-[38px] rounded-lg border border-slate-900/10 dark:border-white/10 bg-white dark:bg-[#252525] hover:border-[#0078D4]/50 dark:hover:border-[#50B0F0]/50 text-xs font-medium transition-colors"
              >
                <Headphones className="w-3.5 h-3.5 text-[#0078D4] dark:text-[#50B0F0] shrink-0" />
                <span className="truncate">Artist Dashboard</span>
              </Link>
              {showProducerLink && (
                <Link
                  to="/producer"
                  className="w-full flex items-center gap-2 px-3 py-2 min-h-[38px] rounded-lg border border-slate-900/10 dark:border-white/10 bg-white dark:bg-[#252525] hover:border-[#0078D4]/50 dark:hover:border-[#50B0F0]/50 text-xs font-medium transition-colors"
                >
                  <Mic2 className="w-3.5 h-3.5 text-[#0078D4] dark:text-[#50B0F0] shrink-0" />
                  <span className="truncate">Producer Dashboard</span>
                </Link>
              )}
              {isModerator && !isAdmin && (
                <Link
                  to="/community/moderate"
                  className="w-full flex items-center gap-2 px-3 py-2 min-h-[38px] rounded-lg border border-slate-900/10 dark:border-white/10 bg-white dark:bg-[#252525] hover:border-[#0078D4]/50 dark:hover:border-[#50B0F0]/50 text-xs font-medium transition-colors"
                >
                  <ShieldAlert className="w-3.5 h-3.5 text-[#0078D4] dark:text-[#50B0F0] shrink-0" />
                  <span className="truncate">Community Moderation</span>
                </Link>
              )}
              {isAdmin && (
                <Link
                  to="/admin"
                  className="w-full flex items-center gap-2 px-3 py-2 min-h-[38px] rounded-lg border border-slate-900/10 dark:border-white/10 bg-white dark:bg-[#252525] hover:border-[#0078D4]/50 dark:hover:border-[#50B0F0]/50 text-xs font-medium transition-colors"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0078D4] dark:text-[#50B0F0] shrink-0" />
                  <span className="truncate">Admin Dashboard</span>
                </Link>
              )}
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium text-[#64748B] dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
              >
                <LogOut className="w-3 h-3" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Compact Fluent Acrylic Sticky Header */}
      <header className="lg:hidden sticky top-0 z-30 h-14 px-4 flex items-center justify-between border-b border-slate-900/8 dark:border-white/10 fluent-acrylic">
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <img
            src={theme === 'dark' ? '/kulzbeat-icon-dark.png' : '/kulzbeat-icon.png'}
            alt="Kulzbeat"
            className="w-8 h-8 rounded-lg shadow-xs"
          />
          <span className="font-display font-bold text-sm tracking-tight whitespace-nowrap text-[#1A1A1A] dark:text-[#F5F5F5]">
            KULZBEAT
          </span>
        </Link>

        <div className="flex items-center gap-0.5">
          <Link
            to="/checkout"
            aria-label="Shopping cart"
            className="relative w-11 h-11 flex items-center justify-center rounded-lg hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors"
          >
            <ShoppingBag className="w-5 h-5" />
            {cartItems.length > 0 && (
              <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#0078D4] text-white dark:bg-[#50B0F0] dark:text-[#1C1C1C] text-[10px] font-bold flex items-center justify-center tabular-nums">
                {cartItems.length}
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="w-11 h-11 flex items-center justify-center rounded-lg hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors"
          >
            {theme === 'dark' ? (
              <Sun className="w-5 h-5 text-[#50B0F0]" />
            ) : (
              <Moon className="w-5 h-5 text-[#0078D4]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open studio navigation menu"
            className="w-11 h-11 flex items-center justify-center rounded-lg hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Mobile Slide-Up Fluent Sheet */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/50 backdrop-blur-sm">
          <div className="bg-[#F3F6FA] dark:bg-[#252525] rounded-t-3xl border-t border-slate-900/10 dark:border-white/10 p-6 max-h-[85vh] overflow-y-auto shadow-2xl">
            <div className="w-10 h-1.5 bg-slate-900/15 dark:bg-white/20 rounded-full mx-auto mb-5" />
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <img
                  src={theme === 'dark' ? '/kulzbeat-icon-dark.png' : '/kulzbeat-icon.png'}
                  alt="Kulzbeat"
                  className="w-7 h-7 rounded-lg"
                />
                <span className="font-display font-bold text-base">Kulzbeat Menu</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="w-11 h-11 flex items-center justify-center rounded-lg hover:bg-slate-900/5 dark:hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSearchSubmit} className="mb-5 relative">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search beats, tracks, genres..."
                className="w-full pl-10 pr-4 py-3 text-sm rounded-xl bg-white dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </form>

            <div className="space-y-5">
              {SIDEBAR_GROUPS.map((group) => (
                <div key={group.label}>
                  <p className="text-[11px] font-semibold tracking-wide text-[#64748B] dark:text-slate-400 mb-2">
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
                            `flex items-center gap-2.5 px-3 py-3 rounded-xl text-sm font-medium min-h-[44px] transition-colors ${
                              isActive
                                ? 'bg-[#0078D4] text-white font-semibold shadow-sm'
                                : 'bg-white dark:bg-[#1C1C1C] border border-slate-900/8 dark:border-white/8 text-[#1A1A1A] dark:text-[#F5F5F5]'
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

            <div className="mt-6 pt-5 border-t border-slate-900/10 dark:border-white/10 space-y-2.5">
              <div className="flex flex-wrap gap-2">
                <PWAInstallButton compact />
                {!user ? (
                  <Link
                    to="/auth"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl fluent-btn-primary text-sm font-semibold"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Join / Sign In</span>
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/artist"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-white dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm font-medium"
                    >
                      <Headphones className="w-4 h-4 text-[#0078D4] dark:text-[#50B0F0]" />
                      <span>Artist Hub</span>
                    </Link>
                    {showProducerLink && (
                      <Link
                        to="/producer"
                        onClick={() => setMobileMenuOpen(false)}
                        className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-white dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm font-medium"
                      >
                        <Mic2 className="w-4 h-4 text-[#0078D4] dark:text-[#50B0F0]" />
                        <span>Producer</span>
                      </Link>
                    )}
                    {isAdmin && (
                      <Link
                        to="/admin"
                        onClick={() => setMobileMenuOpen(false)}
                        className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-white dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm font-medium"
                      >
                        <ShieldCheck className="w-4 h-4 text-[#0078D4] dark:text-[#50B0F0]" />
                        <span>Admin</span>
                      </Link>
                    )}
                  </>
                )}
              </div>
              {user && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void signOutUser();
                  }}
                  className="w-full py-2.5 rounded-xl border border-slate-900/10 dark:border-white/10 text-xs font-semibold text-[#64748B] dark:text-slate-400"
                >
                  Sign Out
                </button>
              )}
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

      {/* Mobile Fixed Acrylic Bottom Navigation Bar */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-14 pb-safe border-t border-slate-900/8 dark:border-white/10 fluent-acrylic grid grid-cols-5 items-center"
        aria-label="Mobile bottom navigation"
      >
        {[
          { to: '/', label: 'Home', icon: Home },
          { to: '/market', label: 'Market', icon: Store },
          { to: '/community', label: 'Community', icon: MessageSquareText },
          { to: '/catalogue', label: 'Catalogue', icon: Disc3 },
          { to: '/book', label: 'Booking', icon: CalendarPlus },
        ].map((tab) => {
          const Icon = tab.icon;
          const showDot = tab.to === '/community' && unreadNotificationsCount > 0;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.to === '/'}
              className={({ isActive }) =>
                `relative flex flex-col items-center justify-center h-full min-h-[44px] transition-colors ${
                  isActive
                    ? 'text-[#0078D4] dark:text-[#50B0F0] font-semibold'
                    : 'text-[#64748B] dark:text-slate-400'
                }`
              }
            >
              <span className="relative">
                <Icon className="w-5 h-5" />
                {showDot && (
                  <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-[#0078D4] dark:bg-[#50B0F0]" />
                )}
              </span>
              <span className="text-[10px] font-medium tracking-tight mt-0.5">{tab.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
};
