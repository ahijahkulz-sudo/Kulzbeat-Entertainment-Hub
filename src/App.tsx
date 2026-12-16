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
import { SiteDataProvider } from './contexts/SiteDataContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { AboutPage } from './pages/AboutPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { BookingPage } from './pages/BookingPage';
import { CatalogueDetailPage } from './pages/CatalogueDetailPage';
import { CataloguePage } from './pages/CataloguePage';
import { ContactPage } from './pages/ContactPage';
import { ExplorePage } from './pages/ExplorePage';
import { HomePage } from './pages/HomePage';
import { LegalPage } from './pages/LegalPage';
import { PortfolioPage } from './pages/PortfolioPage';
import { ServiceDetailPage } from './pages/ServiceDetailPage';
import { ServicesPage } from './pages/ServicesPage';
import { SoundLabPage } from './pages/SoundLabPage';

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Kulzbeat Entertainment Hub | Synergy and Creation',
  '/explore': 'Explore Sound Universe | Kulzbeat',
  '/catalogue': 'Music Catalogue & Audio Previews | Kulzbeat',
  '/sound-lab': 'Sound Lab — Mixing & Mastering Showcase | Kulzbeat',
  '/services': 'Studio Services — 16 Production Capabilities | Kulzbeat',
  '/portfolio': 'Portfolio & Studio Showcase | Kulzbeat',
  '/book': 'Book a Project | Kulzbeat Entertainment Hub',
  '/about': 'About Kulzbeat | Synergy and Creation',
  '/contact': 'Contact Kulzbeat Entertainment Hub',
  '/privacy': 'Privacy Policy | Kulzbeat',
  '/terms': 'Terms & Licensing | Kulzbeat',
  '/admin': 'Studio Admin Dashboard | Kulzbeat',
};

const ScrollAndTitleManager: React.FC = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });

    if (ROUTE_TITLES[pathname]) {
      document.title = ROUTE_TITLES[pathname];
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
              <BrowserRouter>
                <ScrollAndTitleManager />
                <Layout>
                  <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/explore" element={<ExplorePage />} />
                    <Route path="/catalogue" element={<CataloguePage />} />
                    <Route path="/catalogue/:trackId" element={<CatalogueDetailPage />} />
                    <Route path="/sound-lab" element={<SoundLabPage />} />
                    <Route path="/services" element={<ServicesPage />} />
                    <Route path="/services/:slug" element={<ServiceDetailPage />} />
                    <Route path="/portfolio" element={<PortfolioPage />} />
                    <Route path="/book" element={<BookingPage />} />
                    <Route path="/about" element={<AboutPage />} />
                    <Route path="/contact" element={<ContactPage />} />
                    <Route path="/privacy" element={<LegalPage type="privacy" />} />
                    <Route path="/terms" element={<LegalPage type="terms" />} />
                    <Route path="/admin" element={<AdminDashboardPage />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </Layout>
              </BrowserRouter>
            </AudioPlayerProvider>
          </SiteDataProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
