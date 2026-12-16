import React, { useCallback, useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  CalendarCheck,
  Database,
  Disc3,
  FileCheck2,
  LayoutDashboard,
  Lock,
  LogOut,
  Settings,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useSiteData } from '../contexts/SiteDataContext';
import {
  DEFAULT_SERVICES,
  DEFAULT_SOUND_LAB_DEMOS,
  DEFAULT_SOUND_UNIVERSE_CATEGORIES,
  SAMPLE_CATALOGUE_TRACKS,
} from '../data/defaults';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  AdminMember,
  BookingRequest,
  CatalogueTrack,
  LicensingEnquiry,
  PortfolioProject,
  StudioService,
} from '../types/kulzbeat';
import { AdminBookingsTab } from './admin/AdminBookingsTab';
import { AdminCatalogueTab } from './admin/AdminCatalogueTab';
import { AdminContentSettingsTab } from './admin/AdminContentSettingsTab';
import { AdminServicesPortfolioTab } from './admin/AdminServicesPortfolioTab';

type AdminTab = 'overview' | 'catalogue' | 'bookings' | 'services' | 'enquiries' | 'settings';

export const AdminDashboardPage: React.FC = () => {
  const { authReady, signingIn, user, isAdmin, userRole, authError, signInWithGoogle, signOutUser } =
    useAuth();
  const { refreshSiteData } = useSiteData();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loadingAdminData, setLoadingAdminData] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState<string | null>(null);

  const [tracks, setTracks] = useState<CatalogueTrack[]>([]);
  const [bookings, setBookings] = useState<BookingRequest[]>([]);
  const [services, setServices] = useState<StudioService[]>([]);
  const [portfolio, setPortfolio] = useState<PortfolioProject[]>([]);
  const [enquiries, setEnquiries] = useState<LicensingEnquiry[]>([]);
  const [admins, setAdmins] = useState<AdminMember[]>([]);

  const loadAdminCollections = useCallback(async () => {
    if (!authReady || !isAdmin) return;
    setLoadingAdminData(true);
    try {
      const [trkSnap, bkSnap, svcSnap, portSnap, enqSnap, admSnap] = await Promise.all([
        getDocs(query(collection(db, 'catalogue'), orderBy('updatedAt', 'desc'), limit(60))).catch(
          () => getDocs(query(collection(db, 'catalogue'), limit(60))),
        ),
        getDocs(query(collection(db, 'bookings'), orderBy('createdAt', 'desc'), limit(60))).catch(
          () => getDocs(query(collection(db, 'bookings'), limit(60))),
        ),
        getDocs(query(collection(db, 'services'), limit(40))),
        getDocs(query(collection(db, 'portfolio'), limit(40))),
        getDocs(
          query(collection(db, 'licensingEnquiries'), orderBy('createdAt', 'desc'), limit(40)),
        ).catch(() => getDocs(query(collection(db, 'licensingEnquiries'), limit(40)))),
        getDocs(query(collection(db, 'admins'), limit(25))),
      ]);

      setTracks(
        trkSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CatalogueTrack, 'id'>) })),
      );
      setBookings(
        bkSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BookingRequest, 'id'>) })),
      );
      setServices(
        svcSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<StudioService, 'id'>) }))
          .sort((a, b) => a.order - b.order),
      );
      setPortfolio(
        portSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PortfolioProject, 'id'>) })),
      );
      setEnquiries(
        enqSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LicensingEnquiry, 'id'>) })),
      );
      setAdmins(admSnap.docs.map((d) => ({ ...(d.data() as AdminMember) })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'admin/collections');
    } finally {
      setLoadingAdminData(false);
    }
  }, [authReady, isAdmin]);

  useEffect(() => {
    void loadAdminCollections();
  }, [loadAdminCollections]);

  const reloadAll = async () => {
    await Promise.all([loadAdminCollections(), refreshSiteData()]);
  };

  const seedInitialFirestoreData = async (includeSampleTracks: boolean) => {
    setSeeding(true);
    setSeedMessage(null);
    try {
      await Promise.all([
        ...DEFAULT_SOUND_UNIVERSE_CATEGORIES.map((cat) =>
          setDoc(doc(db, 'categories', cat.id), {
            name: cat.name,
            slug: cat.slug,
            description: cat.description,
            catalogueCategory: cat.catalogueCategory || '',
            genreFilter: cat.genreFilter || '',
            order: cat.order,
            isActive: cat.isActive,
            updatedAt: serverTimestamp(),
          }),
        ),
        ...DEFAULT_SERVICES.map((svc) =>
          setDoc(doc(db, 'services', svc.id), {
            title: svc.title,
            slug: svc.slug,
            group: svc.group,
            shortDescription: svc.shortDescription,
            description: svc.description,
            deliverables: svc.deliverables,
            imageUrl: svc.imageUrl || '',
            pricingMode: svc.pricingMode,
            priceLabel: svc.priceLabel,
            order: svc.order,
            isPublished: svc.isPublished,
            updatedAt: serverTimestamp(),
          }),
        ),
        ...DEFAULT_SOUND_LAB_DEMOS.map((demo) =>
          setDoc(doc(db, 'soundLabDemos', demo.id), {
            title: demo.title,
            description: demo.description,
            rawAudioUrl: demo.rawAudioUrl,
            processedAudioUrl: demo.processedAudioUrl,
            isSample: demo.isSample,
            isPublished: demo.isPublished,
            order: demo.order,
            updatedAt: serverTimestamp(),
          }),
        ),
        ...(includeSampleTracks
          ? SAMPLE_CATALOGUE_TRACKS.map((t) =>
              setDoc(doc(db, 'catalogue', t.id), {
                title: t.title,
                category: t.category,
                genre: t.genre,
                bpm: t.bpm,
                musicalKey: t.musicalKey,
                mood: t.mood,
                duration: t.duration,
                durationSeconds: t.durationSeconds,
                instrumentation: t.instrumentation || '',
                credits: t.credits,
                description: t.description,
                productionInfo: t.productionInfo || '',
                artworkUrl: t.artworkUrl || '',
                previewAudioUrl: t.previewAudioUrl || '',
                licensingStatus: t.licensingStatus,
                licensingOptions: t.licensingOptions,
                isPublished: t.isPublished,
                isFeatured: t.isFeatured,
                isSample: true,
                createdBy: user?.uid || 'admin',
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              }),
            )
          : []),
      ]);

      await reloadAll();
      setSeedMessage(
        includeSampleTracks
          ? 'Initialized Categories, 16 Services, Sound Lab A/B Demo, and clearly labelled Sample Tracks in Firestore.'
          : 'Initialized Categories, 16 Services, and Sound Lab Demo in Firestore.',
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'admin/seed');
    } finally {
      setSeeding(false);
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center text-sm text-[#777777]">
        Verifying studio authentication...
      </div>
    );
  }

  // Unauthenticated Gate
  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 sm:py-24">
        <div className="rounded-3xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181818] p-8 text-center space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-[#FACC15]/15 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6 text-[#CA8A04] dark:text-[#FACC15]" />
          </div>
          <div>
            <h1 className="font-display font-bold text-2xl tracking-tight mb-2">
              Kulzbeat Studio Admin
            </h1>
            <p className="text-sm text-[#4A4A48] dark:text-neutral-400">
              Sign in with your authorized Google account to manage catalogue releases, bookings, services, portfolio, and studio settings.
            </p>
          </div>
          {authError && (
            <p className="text-xs text-red-500 bg-red-500/10 rounded-lg p-3">{authError}</p>
          )}
          <button
            type="button"
            disabled={signingIn}
            onClick={() => void signInWithGoogle()}
            className="w-full py-3.5 px-5 rounded-xl bg-[#FACC15] text-[#101010] font-bold text-sm hover:bg-[#EAB308] disabled:opacity-60 transition-colors"
          >
            {signingIn ? 'Opening Google Sign-In...' : 'Sign In with Google'}
          </button>
        </div>
      </div>
    );
  }

  // Authenticated Non-Admin Access Denial Gate
  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 sm:py-24">
        <div className="rounded-3xl border border-red-500/30 bg-white dark:bg-[#181818] p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-red-500/10 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6 text-red-500" />
          </div>
          <h1 className="font-display font-bold text-2xl">Administrator Access Required</h1>
          <p className="text-sm text-[#4A4A48] dark:text-neutral-400">
            Signed in as <strong>{user.email}</strong> (role: <code>{userRole || 'client'}</code>). This account is not authorized to access Kulzbeat administrative controls.
          </p>
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-black/15 dark:border-white/15 text-sm font-semibold"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    );
  }

  const publishedCount = tracks.filter((t) => t.isPublished).length;
  const draftCount = tracks.filter((t) => !t.isPublished).length;
  const pendingBookings = bookings.filter((b) => b.status === 'pending').length;
  const approvedBookings = bookings.filter((b) => b.status === 'approved').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-8">
      {/* Top Bar */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-black/10 dark:border-white/10 pb-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-[#CA8A04] dark:text-[#FACC15]">
            Private Studio Control · {userRole}
          </p>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight">
            Kulzbeat Admin Dashboard
          </h1>
          <p className="text-xs text-[#777777] mt-0.5">{user.email}</p>
        </div>

        <button
          type="button"
          onClick={() => void signOutUser()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-black/15 dark:border-white/15 text-xs font-semibold hover:border-[#FACC15] self-start"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </header>

      {/* Admin Section Tabs */}
      <nav className="flex flex-wrap gap-2" aria-label="Admin sections">
        {[
          { id: 'overview', label: 'Overview', icon: LayoutDashboard },
          { id: 'catalogue', label: `Catalogue (${tracks.length})`, icon: Disc3 },
          { id: 'bookings', label: `Bookings (${bookings.length})`, icon: CalendarCheck },
          { id: 'services', label: 'Services & Portfolio', icon: Sparkles },
          { id: 'enquiries', label: `Licensing (${enquiries.length})`, icon: FileCheck2 },
          { id: 'settings', label: 'Site & Access', icon: Settings },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as AdminTab)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap min-h-[40px] ${
                active
                  ? 'bg-[#FACC15] text-[#101010]'
                  : 'bg-white dark:bg-[#181818] border border-black/10 dark:border-white/10 hover:border-[#FACC15]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          {/* KPI Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              { label: 'Published Tracks', value: publishedCount },
              { label: 'Draft Tracks', value: draftCount },
              { label: 'Total Bookings', value: bookings.length },
              { label: 'Pending Bookings', value: pendingBookings },
              { label: 'Approved Projects', value: approvedBookings },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181818] p-5"
              >
                <span className="block text-xs text-[#777777] mb-1">{kpi.label}</span>
                <span className="font-mono font-bold text-2xl tabular-nums">
                  {loadingAdminData ? '—' : kpi.value}
                </span>
              </div>
            ))}
          </div>

          {/* Database Bootstrap Helper */}
          <div className="rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181818] p-6 space-y-4">
            <div className="flex items-start gap-3">
              <Database className="w-5 h-5 text-[#CA8A04] dark:text-[#FACC15] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display font-bold text-lg">Firestore Collection Sync</h2>
                <p className="text-xs text-[#4A4A48] dark:text-neutral-400">
                  Sync the 8 Sound Universe categories, 16 studio services, and Sound Lab A/B demo into Firestore so you can customize them directly from the dashboard.
                </p>
              </div>
            </div>

            {seedMessage && (
              <p className="text-xs font-medium text-[#CA8A04] dark:text-[#FACC15]">
                {seedMessage}
              </p>
            )}

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={seeding}
                onClick={() => void seedInitialFirestoreData(false)}
                className="px-4 py-2.5 rounded-xl bg-[#FACC15] text-[#101010] text-xs font-bold hover:bg-[#EAB308]"
              >
                {seeding ? 'Syncing...' : 'Sync Categories & 16 Services'}
              </button>
              <button
                type="button"
                disabled={seeding}
                onClick={() => void seedInitialFirestoreData(true)}
                className="px-4 py-2.5 rounded-xl border border-black/15 dark:border-white/15 text-xs font-semibold hover:border-[#FACC15]"
              >
                Sync + Include Sample Audio Previews
              </button>
            </div>
          </div>

          {/* Recent Submissions & Recently Published */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181818] p-6">
              <h3 className="font-display font-bold text-base mb-4">Recent Booking Submissions</h3>
              {bookings.length === 0 ? (
                <p className="text-xs text-[#777777]">No booking requests received yet.</p>
              ) : (
                <ul className="divide-y divide-black/10 dark:divide-white/10 text-xs">
                  {bookings.slice(0, 5).map((b) => (
                    <li key={b.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{b.projectTitle}</p>
                        <p className="text-[#777777] truncate">
                          {b.referenceCode} · {b.clientName}
                        </p>
                      </div>
                      <span className="font-mono uppercase text-[11px] text-[#CA8A04] dark:text-[#FACC15] shrink-0">
                        {b.status.replace('_', ' ')}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181818] p-6">
              <h3 className="font-display font-bold text-base mb-4">Recently Published Tracks</h3>
              {tracks.filter((t) => t.isPublished).length === 0 ? (
                <p className="text-xs text-[#777777]">No published tracks in Firestore yet.</p>
              ) : (
                <ul className="divide-y divide-black/10 dark:divide-white/10 text-xs">
                  {tracks
                    .filter((t) => t.isPublished)
                    .slice(0, 5)
                    .map((t) => (
                      <li key={t.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold truncate">{t.title}</p>
                          <p className="text-[#777777] truncate">
                            {t.category} · {t.genre}
                          </p>
                        </div>
                        <span className="font-mono tabular-nums text-[#777777] shrink-0">
                          {t.bpm} BPM
                        </span>
                      </li>
                    ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'catalogue' && (
        <AdminCatalogueTab tracks={tracks} onReload={reloadAll} />
      )}

      {activeTab === 'bookings' && (
        <AdminBookingsTab bookings={bookings} onReload={reloadAll} />
      )}

      {activeTab === 'services' && (
        <AdminServicesPortfolioTab
          services={services}
          portfolio={portfolio}
          onReload={reloadAll}
        />
      )}

      {activeTab === 'enquiries' && (
        <div className="rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181818] p-6 space-y-4">
          <h2 className="font-display font-bold text-xl">Licensing Enquiries</h2>
          {enquiries.length === 0 ? (
            <p className="text-sm text-[#777777]">No licensing enquiries submitted yet.</p>
          ) : (
            <div className="divide-y divide-black/10 dark:divide-white/10">
              {enquiries.map((enq) => (
                <div
                  key={enq.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 text-xs">
                    <p className="font-bold text-sm">
                      {enq.trackTitle} ·{' '}
                      <span className="text-[#CA8A04] dark:text-[#FACC15]">
                        {enq.licenceType}
                      </span>
                    </p>
                    <p>
                      {enq.inquirerName} ({enq.inquirerEmail})
                      {enq.companyOrProject ? ` — ${enq.companyOrProject}` : ''}
                    </p>
                    <p className="text-[#4A4A48] dark:text-neutral-400">{enq.usageNotes}</p>
                  </div>
                  <select
                    value={enq.status}
                    onChange={async (e) => {
                      try {
                        await updateDoc(doc(db, 'licensingEnquiries', enq.id), {
                          status: e.target.value,
                        });
                        await reloadAll();
                      } catch (err) {
                        handleFirestoreError(err, OperationType.UPDATE, `licensingEnquiries/${enq.id}`);
                      }
                    }}
                    className="px-3 py-2 rounded-lg text-xs bg-[#F5F5F2] dark:bg-[#202020] border border-black/10 dark:border-white/10 self-start"
                  >
                    <option value="pending">Pending</option>
                    <option value="reviewed">Reviewed</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'settings' && (
        <AdminContentSettingsTab admins={admins} onReload={reloadAll} />
      )}
    </div>
  );
};
