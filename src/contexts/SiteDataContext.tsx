import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
import {
  DEFAULT_ABOUT_CONTENT,
  DEFAULT_HOMEPAGE_CONTENT,
  DEFAULT_SERVICES,
  DEFAULT_SITE_SETTINGS,
  DEFAULT_SOUND_LAB_DEMOS,
  DEFAULT_SOUND_UNIVERSE_CATEGORIES,
  SAMPLE_CATALOGUE_TRACKS,
} from '../data/defaults';
import { db } from '../lib/firebase';
import type {
  AboutContent,
  CatalogueTrack,
  HomepageContent,
  PortfolioProject,
  SiteSettings,
  SoundCategory,
  SoundLabDemo,
  StudioService,
} from '../types/kulzbeat';

interface SiteDataContextValue {
  loading: boolean;
  catalogue: CatalogueTrack[];
  usingSampleCatalogue: boolean;
  categories: SoundCategory[];
  services: StudioService[];
  portfolio: PortfolioProject[];
  soundLabDemos: SoundLabDemo[];
  homepage: HomepageContent;
  about: AboutContent;
  settings: SiteSettings;
  refreshSiteData: () => Promise<void>;
}

const SiteDataContext = createContext<SiteDataContextValue | undefined>(undefined);

export const SiteDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [catalogue, setCatalogue] = useState<CatalogueTrack[]>(SAMPLE_CATALOGUE_TRACKS);
  const [usingSampleCatalogue, setUsingSampleCatalogue] = useState(true);
  const [categories, setCategories] = useState<SoundCategory[]>(DEFAULT_SOUND_UNIVERSE_CATEGORIES);
  const [services, setServices] = useState<StudioService[]>(DEFAULT_SERVICES);
  const [portfolio, setPortfolio] = useState<PortfolioProject[]>([]);
  const [soundLabDemos, setSoundLabDemos] = useState<SoundLabDemo[]>(DEFAULT_SOUND_LAB_DEMOS);
  const [homepage, setHomepage] = useState<HomepageContent>(DEFAULT_HOMEPAGE_CONTENT);
  const [about, setAbout] = useState<AboutContent>(DEFAULT_ABOUT_CONTENT);
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);

  const refreshSiteData = useCallback(async () => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [
        catSnap,
        catgSnap,
        svcSnap,
        portSnap,
        demoSnap,
        homeDoc,
        aboutDoc,
        settingsDoc,
      ] = await Promise.all([
        getDocs(
          query(collection(db, 'catalogue'), where('isPublished', '==', true), limit(50)),
        ),
        getDocs(
          query(collection(db, 'categories'), where('isActive', '==', true), limit(24)),
        ),
        getDocs(
          query(collection(db, 'services'), where('isPublished', '==', true), limit(40)),
        ),
        getDocs(
          query(collection(db, 'portfolio'), where('isPublished', '==', true), limit(30)),
        ),
        getDocs(
          query(collection(db, 'soundLabDemos'), where('isPublished', '==', true), limit(10)),
        ),
        getDoc(doc(db, 'siteContent', 'homepage')),
        getDoc(doc(db, 'siteContent', 'about')),
        getDoc(doc(db, 'siteContent', 'settings')),
      ]);

      if (!catSnap.empty) {
        const toMillis = (val: unknown): number => {
          if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
            return (val as { toMillis: () => number }).toMillis();
          }
          return 0;
        };
        const dbTracks = catSnap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<CatalogueTrack, 'id'>),
          }))
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setCatalogue(dbTracks);
        setUsingSampleCatalogue(false);
      } else {
        setCatalogue(SAMPLE_CATALOGUE_TRACKS);
        setUsingSampleCatalogue(true);
      }

      if (!catgSnap.empty) {
        const dbCategories = catgSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<SoundCategory, 'id'>) }))
          .sort((a, b) => a.order - b.order);
        setCategories(dbCategories);
      } else {
        setCategories(DEFAULT_SOUND_UNIVERSE_CATEGORIES);
      }

      if (!svcSnap.empty) {
        const dbServices = svcSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<StudioService, 'id'>) }))
          .sort((a, b) => a.order - b.order);
        setServices(dbServices);
      } else {
        setServices(DEFAULT_SERVICES);
      }

      // Portfolio strictly publishes only genuine admin-supplied records
      if (!portSnap.empty) {
        setPortfolio(
          portSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<PortfolioProject, 'id'>),
          })),
        );
      } else {
        setPortfolio([]);
      }

      if (!demoSnap.empty) {
        setSoundLabDemos(
          demoSnap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<SoundLabDemo, 'id'>) }))
            .sort((a, b) => a.order - b.order),
        );
      } else {
        setSoundLabDemos(DEFAULT_SOUND_LAB_DEMOS);
      }

      if (homeDoc.exists()) {
        setHomepage({ ...DEFAULT_HOMEPAGE_CONTENT, ...(homeDoc.data() as Partial<HomepageContent>) });
      }
      if (aboutDoc.exists()) {
        setAbout({ ...DEFAULT_ABOUT_CONTENT, ...(aboutDoc.data() as Partial<AboutContent>) });
      }
      if (settingsDoc.exists()) {
        setSettings({ ...DEFAULT_SITE_SETTINGS, ...(settingsDoc.data() as Partial<SiteSettings>) });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      if (code === 'unavailable' || msg.includes('offline')) {
        console.warn('Operating with local studio defaults while Firestore reconnects.');
      } else {
        console.error('Error loading site content from Firestore:', err);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSiteData();
    const handleOnline = () => {
      void refreshSiteData();
    };
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('online', handleOnline);
    };
  }, [refreshSiteData]);

  return (
    <SiteDataContext.Provider
      value={{
        loading,
        catalogue,
        usingSampleCatalogue,
        categories,
        services,
        portfolio,
        soundLabDemos,
        homepage,
        about,
        settings,
        refreshSiteData,
      }}
    >
      {children}
    </SiteDataContext.Provider>
  );
};

export function useSiteData() {
  const ctx = useContext(SiteDataContext);
  if (!ctx) throw new Error('useSiteData must be used within SiteDataProvider');
  return ctx;
}
