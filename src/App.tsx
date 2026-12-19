/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { AudioPlayerProvider } from './contexts/AudioPlayerContext';
import { AuthProvider } from './contexts/AuthContext';
import { CommunityProvider } from './contexts/CommunityContext';
import { MarketplaceProvider } from './contexts/MarketplaceContext';
import { SiteDataProvider } from './contexts/SiteDataContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { AboutPage } from './pages/AboutPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { ArtistDashboardPage } from './pages/ArtistDashboardPage';
import { AuthPage } from './pages/AuthPage';
import { BookingPage } from './pages/BookingPage';
import { CatalogueDetailPage } from './pages/CatalogueDetailPage';
import { CataloguePage } from './pages/CataloguePage';
import { CheckoutPage } from './pages/CheckoutPage';
import { CollaborationHubPage } from './pages/CollaborationHubPage';
import { CommunityHubPage } from './pages/CommunityHubPage';
import { CommunityModerationPage } from './pages/CommunityModerationPage';
import { CommunityPostDetailPage } from './pages/CommunityPostDetailPage';
import { CommunityProfilePage } from './pages/CommunityProfilePage';
import { ContactPage } from './pages/ContactPage';
import { DrumTriggerPage } from './pages/DrumTriggerPage';
import { ExplorePage } from './pages/ExplorePage';
import { HomePage } from './pages/HomePage';
import { LegalPage } from './pages/LegalPage';
import { MarketplaceProductPage } from './pages/MarketplaceProductPage';
import { PortfolioPage } from './pages/PortfolioPage';
import { ProducerDashboardPage } from './pages/ProducerDashboardPage';
import { ProducersDirectoryPage } from './pages/ProducersDirectoryPage';
import { ProducerStorefrontPage } from './pages/ProducerStorefrontPage';
import { ServiceDetailPage } from './pages/ServiceDetailPage';
import { ServicesPage } from './pages/ServicesPage';
import { SoundLabPage } from './pages/SoundLabPage';
import { TrackMarketPage } from './pages/TrackMarketPage';

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Kulzbeat Entertainment Hub | Synergy and Creation',
  '/explore': 'Explore Sound Universe | Kulzbeat',
  '/catalogue': 'Music Catalogue & Audio Previews | Kulzbeat',
  '/market': 'Track Market — Multi-Vendor Beats & Instrumentals | Kulzbeat',
  '/producers': 'Producers Directory | Kulzbeat Track Market',
  '/drumtrigger': 'DrumTrigger — Kulzbeat Rhythm Companion',
  '/auth': 'Join or Sign In | Kulzbeat Track Market',
  '/register': 'Create Account | Kulzbeat Track Market',
  '/login': 'Sign In | Kulzbeat Track Market',
  '/producer': 'Producer Dashboard | Kulzbeat Track Market',
  '/artist': 'Artist Dashboard & Downloads | Kulzbeat Track Market',
  '/checkout': 'Checkout & Licence Delivery | Kulzbeat Track Market',
  '/cart': 'Your Cart | Kulzbeat Track Market',
  '/sound-lab': 'Sound Lab — Mixing & Mastering Showcase | Kulzbeat',
  '/services': 'Studio Services — 16 Production Capabilities | Kulzbeat',
  '/portfolio': 'Portfolio & Studio Showcase | Kulzbeat',
  '/book': 'Book a Project | Kulzbeat Entertainment Hub',
  '/about': 'About Kulzbeat | Synergy and Creation',
  '/contact': 'Contact Kulzbeat Entertainment Hub',
  '/privacy': 'Privacy Policy | Kulzbeat',
  '/terms': 'Terms & Licensing | Kulzbeat',
  '/legal': 'Terms & Licensing | Kulzbeat',
  '/admin': 'Studio & Marketplace Admin Dashboard | Kulzbeat',
  '/community': 'Kulzbeat Community — Music Creator Network',
  '/community/notifications': 'Community Notifications | Kulzbeat Community',
  '/community/collaborations': 'Collaboration Hub | Kulzbeat Community',
  '/community/moderate': 'Community Moderation Desk | Kulzbeat Community',
};

const ScrollAndTitleManager: React.FC = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });

    if (ROUTE_TITLES[pathname]) {
      document.title = ROUTE_TITLES[pathname];
    } else if (pathname.startsWith('/community/post/')) {
      document.title = 'Discussion Thread | Kulzbeat Community';
    } else if (pathname.startsWith('/community/member/')) {
      document.title = 'Creator Profile | Kulzbeat Community';
    } else if (pathname.startsWith('/community/c/')) {
      document.title = 'Category Discussions | Kulzbeat Community';
    } else if (pathname.startsWith('/market/')) {
      document.title = 'Beat Details & Licences | Kulzbeat Track Market';
    } else if (pathname.startsWith('/producers/')) {
      document.title = 'Producer Storefront | Kulzbeat Track Market';
    } else if (pathname.startsWith('/catalogue/')) {
      document.title = 'Track Details & Licensing | Kulzbeat';
    } else if (pathname.startsWith('/services/')) {
      document.title = 'Service Details | Kulzbeat Studio Services';
    } else {
      document.title = 'Kulzbeat Entertainment Hub';
    }
  }, [pathname]);

  return null;
};

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <SiteDataProvider>
            <AudioPlayerProvider>
              <MarketplaceProvider>
                <CommunityProvider>
                  <BrowserRouter>
                    <ScrollAndTitleManager />
                    <Layout>
                      <Routes>
                        <Route path="/" element={<HomePage />} />
                        <Route path="/explore" element={<ExplorePage />} />
                        <Route path="/catalogue" element={<CataloguePage />} />
                        <Route path="/catalogue/:trackId" element={<CatalogueDetailPage />} />
                        <Route path="/market" element={<TrackMarketPage />} />
                        <Route path="/market/:productId" element={<MarketplaceProductPage />} />
                        <Route path="/producers" element={<ProducersDirectoryPage />} />
                        <Route path="/producers/:slug" element={<ProducerStorefrontPage />} />
                        <Route path="/drumtrigger" element={<DrumTriggerPage />} />
                        <Route path="/community" element={<CommunityHubPage />} />
                        <Route path="/community/notifications" element={<CommunityHubPage />} />
                        <Route path="/community/c/:categorySlug" element={<CommunityHubPage />} />
                        <Route path="/community/post/:postId" element={<CommunityPostDetailPage />} />
                        <Route path="/community/collaborations" element={<CollaborationHubPage />} />
                        <Route path="/community/member/:uidOrUsername" element={<CommunityProfilePage />} />
                        <Route path="/community/moderate" element={<CommunityModerationPage />} />
                        <Route path="/auth" element={<AuthPage />} />
                        <Route path="/register" element={<AuthPage />} />
                        <Route path="/login" element={<AuthPage />} />
                        <Route path="/producer" element={<ProducerDashboardPage />} />
                        <Route path="/artist" element={<ArtistDashboardPage />} />
                        <Route path="/checkout" element={<CheckoutPage />} />
                        <Route path="/cart" element={<CheckoutPage />} />
                        <Route path="/sound-lab" element={<SoundLabPage />} />
                        <Route path="/services" element={<ServicesPage />} />
                        <Route path="/services/:slug" element={<ServiceDetailPage />} />
                        <Route path="/portfolio" element={<PortfolioPage />} />
                        <Route path="/book" element={<BookingPage />} />
                        <Route path="/about" element={<AboutPage />} />
                        <Route path="/contact" element={<ContactPage />} />
                        <Route path="/privacy" element={<LegalPage type="privacy" />} />
                        <Route path="/terms" element={<LegalPage type="terms" />} />
                        <Route path="/legal" element={<LegalPage type="terms" />} />
                        <Route path="/admin" element={<AdminDashboardPage />} />
                        <Route path="*" element={<Navigate to="/" replace />} />
                      </Routes>
                    </Layout>
                  </BrowserRouter>
                </CommunityProvider>
              </MarketplaceProvider>
            </AudioPlayerProvider>
          </SiteDataProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
