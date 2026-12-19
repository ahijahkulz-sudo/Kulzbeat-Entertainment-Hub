import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Download,
  FileText,
  Heart,
  KeyRound,
  Mic2,
  Receipt,
  Settings,
  ShoppingBag,
  Users,
} from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { MarketplaceBeatCard } from '../components/MarketplaceBeatCard';
import { useAuth } from '../contexts/AuthContext';
import { useMarketplace } from '../contexts/MarketplaceContext';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  FIELD_LIMITS,
  formatMoney,
  generateSafeDocId,
  sanitizeText,
  toMillisSafe,
} from '../lib/validation';
import type {
  DownloadEntitlement,
  MarketplaceDispute,
  MarketplaceOrder,
  OrderItem,
} from '../types/kulzbeat';

type ArtistTab = 'downloads' | 'orders' | 'favourites' | 'following' | 'settings';

export const ArtistDashboardPage: React.FC = () => {
  const {
    user,
    authReady,
    isEmailVerified,
    artistProfile,
    isApprovedProducer,
    sendPasswordReset,
    refreshUserRoles,
  } = useAuth();
  const {
    products,
    producers,
    cartItems,
    favouriteProductIds,
    followedProducerIds,
  } = useMarketplace();

  const [activeTab, setActiveTab] = useState<ArtistTab>('downloads');
  const [downloads, setDownloads] = useState<DownloadEntitlement[]>([]);
  const [orders, setOrders] = useState<MarketplaceOrder[]>([]);
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [disputes, setDisputes] = useState<MarketplaceDispute[]>([]);
  const [loading, setLoading] = useState(false);

  const [certificateHtml, setCertificateHtml] = useState<string | null>(null);
  const [disputeOrder, setDisputeOrder] = useState<MarketplaceOrder | null>(null);
  const [disputeType, setDisputeType] = useState<MarketplaceDispute['type']>('refund_request');
  const [disputeReason, setDisputeReason] = useState('');

  // Artist profile settings
  const [artistName, setArtistName] = useState('');
  const [artistCountry, setArtistCountry] = useState('');
  const [artistGenresText, setArtistGenresText] = useState('');
  const [artistBio, setArtistBio] = useState('');
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (artistProfile) {
      setArtistName(artistProfile.artistName || '');
      setArtistCountry(artistProfile.country || '');
      setArtistGenresText((artistProfile.preferredGenres || []).join(', '));
      setArtistBio(artistProfile.bio || '');
    }
  }, [artistProfile]);

  const loadArtistLibrary = useCallback(async () => {
    if (!user || !isEmailVerified) return;
    setLoading(true);
    try {
      const [dlSnap, ordSnap, itemSnap, dispSnap] = await Promise.all([
        getDocs(
          query(collection(db, 'downloads'), where('buyerUid', '==', user.uid), limit(100)),
        ),
        getDocs(
          query(collection(db, 'orders'), where('buyerUid', '==', user.uid), limit(60)),
        ),
        getDocs(
          query(collection(db, 'orderItems'), where('buyerUid', '==', user.uid), limit(120)),
        ),
        getDocs(
          query(collection(db, 'disputes'), where('buyerUid', '==', user.uid), limit(30)),
        ),
      ]);

      setDownloads(
        dlSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<DownloadEntitlement, 'id'>) }))
          .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt)),
      );
      setOrders(
        ordSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MarketplaceOrder, 'id'>) }))
          .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt)),
      );
      setOrderItems(
        itemSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderItem, 'id'>) })),
      );
      setDisputes(
        dispSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MarketplaceDispute, 'id'>),
        })),
      );
    } catch (err) {
      console.warn('Error loading artist dashboard:', err);
    } finally {
      setLoading(false);
    }
  }, [user, isEmailVerified]);

  useEffect(() => {
    void loadArtistLibrary();
  }, [loadArtistLibrary]);

  const handleDownloadFile = async (dl: DownloadEntitlement) => {
    if (!auth.currentUser) return;
    setNotice(null);
    try {
      const token = await auth.currentUser.getIdToken();
      const res = await fetch('/api/marketplace/download', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ downloadId: dl.id }),
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        throw new Error(json.error || 'Download authorization denied.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${dl.productTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-master`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      // Update tracked download count cleanly
      await updateDoc(doc(db, 'downloads', dl.id), {
        downloadCount: increment(1),
        lastDownloadedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setDownloads((prev) =>
        prev.map((item) =>
          item.id === dl.id ? { ...item, downloadCount: (item.downloadCount || 0) + 1 } : item,
        ),
      );
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to download master file.',
      });
    }
  };

  const handleViewCertificate = async (orderId: string, orderItemId: string) => {
    if (!auth.currentUser) return;
    try {
      const token = await auth.currentUser.getIdToken();
      const res = await fetch(`/api/marketplace/licence-certificate/${orderId}/${orderItemId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json()) as { html?: string; error?: string };
      if (!res.ok || !json.html) throw new Error(json.error || 'Failed to load licence.');
      setCertificateHtml(json.html);
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to load licence certificate.',
      });
    }
  };

  const handleSubmitDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !disputeOrder) return;
    if (disputeReason.trim().length < 5) return;
    const firstItem = orderItems.find((i) => i.orderId === disputeOrder.id);
    const disputeId = generateSafeDocId('disp');
    try {
      await setDoc(doc(db, 'disputes', disputeId), {
        orderId: disputeOrder.id,
        orderNumber: disputeOrder.orderNumber,
        buyerUid: user.uid,
        producerUid: firstItem?.producerUid || 'unknown',
        reason: sanitizeText(disputeReason, 1500),
        type: disputeType,
        status: 'open',
        resolutionNotes: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setDisputeOrder(null);
      setDisputeReason('');
      setNotice({
        type: 'ok',
        text: 'Your support / refund report was submitted to Kulzbeat Administration.',
      });
      await loadArtistLibrary();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `disputes/${disputeId}`);
    }
  };

  const handleSaveArtistSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.email) return;
    try {
      const genresArr = artistGenresText
        .split(',')
        .map((g) => sanitizeText(g, 40))
        .filter(Boolean)
        .slice(0, 12);

      await setDoc(
        doc(db, 'artistProfiles', user.uid),
        {
          artistUid: user.uid,
          artistName: sanitizeText(artistName || user.displayName || 'Artist', FIELD_LIMITS.nameMax),
          email: sanitizeText(user.email, FIELD_LIMITS.emailMax),
          preferredGenres: genresArr,
          bio: sanitizeText(artistBio, 800),
          country: sanitizeText(artistCountry, 80),
          createdAt: artistProfile?.createdAt || serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );

      await updateDoc(doc(db, 'users', user.uid), {
        displayName: sanitizeText(artistName || user.displayName || 'Artist', FIELD_LIMITS.nameMax),
        updatedAt: serverTimestamp(),
      });

      await refreshUserRoles();
      setNotice({ type: 'ok', text: 'Artist account settings updated.' });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `artistProfiles/${user.uid}`);
    }
  };

  const favouriteBeats = products.filter((p) => favouriteProductIds.has(p.id));
  const followedProducers = producers.filter((p) => followedProducerIds.has(p.producerUid));

  if (!authReady) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-20 text-center text-sm text-[#64748B] dark:text-slate-400">
        Loading Artist Portal...
      </div>
    );
  }

  if (!user || !isEmailVerified) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <div className="fluent-card rounded-2xl p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0078D4]/12 dark:bg-[#50B0F0]/15">
            <Mic2 className="h-7 w-7 text-[#0078D4] dark:text-[#50B0F0]" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
            Artist Buyer Portal Sign-In Required
          </h1>
          <p className="mt-2 text-sm text-[#64748B] dark:text-slate-400">
            Sign in with your verified email address to access your purchased beats, master downloads, order receipts, and saved favourites.
          </p>
          <Link
            to="/auth?role=artist"
            className="fluent-btn-primary mt-6 inline-flex min-h-[44px] items-center rounded-xl px-6 py-2.5 text-sm font-semibold"
          >
            Join / Sign In as Artist
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-12">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-900/10 pb-6 md:flex-row md:items-center dark:border-white/10">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#0078D4] dark:text-[#50B0F0]">
            Artist &amp; Buyer Workspace
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
            {artistProfile?.artistName || user.displayName || 'Artist Dashboard'}
          </h1>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            to="/market"
            className="fluent-btn-primary inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            <Compass className="h-4 w-4" />
            Explore Track Market
          </Link>
          <Link
            to="/producers"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-900/15 bg-white px-4 py-2 text-xs font-semibold text-[#1A1A1A] transition hover:border-[#0078D4] dark:border-white/15 dark:bg-[#252525] dark:text-[#F5F5F5] dark:hover:border-[#50B0F0]"
          >
            <Users className="h-4 w-4" />
            Discover Producers
          </Link>
          {cartItems.length > 0 && (
            <Link
              to="/checkout"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#0078D4]/30 bg-[#0078D4]/12 px-4 py-2 text-xs font-semibold text-[#0F6CBD] transition hover:bg-[#0078D4]/20 dark:border-[#50B0F0]/30 dark:bg-[#50B0F0]/15 dark:text-[#50B0F0]"
            >
              <ShoppingBag className="h-4 w-4" />
              Cart ({cartItems.length})
            </Link>
          )}
        </div>
      </div>

      {/* KPI Summary Row */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="fluent-card rounded-2xl p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-[#64748B] dark:text-slate-400">
            Purchased Beats
          </p>
          <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#1A1A1A] dark:text-[#F5F5F5]">
            {downloads.length}
          </p>
        </div>
        <div className="fluent-card rounded-2xl p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-[#64748B] dark:text-slate-400">
            Completed Orders
          </p>
          <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#1A1A1A] dark:text-[#F5F5F5]">
            {orders.length}
          </p>
        </div>
        <div className="fluent-card rounded-2xl p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-[#64748B] dark:text-slate-400">
            Saved Favourites
          </p>
          <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#1A1A1A] dark:text-[#F5F5F5]">
            {favouriteBeats.length}
          </p>
        </div>
        <div className="fluent-card rounded-2xl p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-[#64748B] dark:text-slate-400">
            Followed Producers
          </p>
          <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#1A1A1A] dark:text-[#F5F5F5]">
            {followedProducers.length}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-slate-900/10 pb-4 dark:border-white/10">
        {(
          [
            { id: 'downloads', label: `Download Library (${downloads.length})` },
            { id: 'orders', label: `Order History & Receipts (${orders.length})` },
            { id: 'favourites', label: `Favourites (${favouriteBeats.length})` },
            { id: 'following', label: `Followed Producers (${followedProducers.length})` },
            { id: 'settings', label: 'Account Settings' },
          ] as Array<{ id: ArtistTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[40px] rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === tab.id
                ? 'fluent-btn-primary'
                : 'fluent-card text-[#475569] hover:border-[#0078D4] dark:text-slate-300 dark:hover:border-[#50B0F0]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {notice && (
        <div
          className={`mt-6 flex items-center gap-2 rounded-xl border p-4 text-sm ${
            notice.type === 'ok'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice.text}</span>
        </div>
      )}

      {/* TAB: DOWNLOAD LIBRARY */}
      {activeTab === 'downloads' && (
        <div className="mt-8 space-y-4">
          {loading ? (
            <p className="text-sm text-[#64748B] dark:text-slate-400">
              Loading your download library...
            </p>
          ) : downloads.length === 0 ? (
            <div className="fluent-card rounded-2xl p-12 text-center">
              <Download className="mx-auto h-8 w-8 text-[#64748B] dark:text-slate-400" />
              <p className="mt-3 text-sm font-semibold text-[#1A1A1A] dark:text-[#F5F5F5]">
                No purchased beats in your download library yet.
              </p>
              <Link
                to="/market"
                className="fluent-btn-primary mt-4 inline-flex rounded-xl px-5 py-2.5 text-xs font-semibold"
              >
                Discover Beats on Track Market
              </Link>
            </div>
          ) : (
            downloads.map((dl) => (
              <div
                key={dl.id}
                className="fluent-card flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-4">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-slate-900">
                    {dl.artworkUrl && (
                      <img
                        src={dl.artworkUrl}
                        alt={dl.productTitle}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
                      {dl.productTitle}
                    </h2>
                    <p className="text-xs text-[#64748B] dark:text-slate-400">
                      by {dl.producerName} · {dl.licenceName} ({dl.masterFormat})
                    </p>
                    <p className="mt-1 text-xs tabular-nums text-[#64748B] dark:text-slate-400">
                      Downloads used: {dl.downloadCount} {dl.revoked ? '· Access Revoked' : ''}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={dl.revoked}
                    onClick={() => void handleDownloadFile(dl)}
                    className="fluent-btn-primary inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download Master
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleViewCertificate(dl.orderId, dl.orderItemId)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-900/15 bg-white px-3.5 py-2 text-xs font-semibold text-[#1A1A1A] transition hover:border-[#0078D4] dark:border-white/15 dark:bg-[#252525] dark:text-[#F5F5F5] dark:hover:border-[#50B0F0]"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Licence Document
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB: ORDERS & RECEIPTS */}
      {activeTab === 'orders' && (
        <div className="mt-8 space-y-4">
          {orders.length === 0 ? (
            <div className="fluent-card rounded-2xl p-10 text-center text-sm text-[#64748B] dark:text-slate-400">
              No orders placed yet.
            </div>
          ) : (
            orders.map((ord) => {
              const items = orderItems.filter((i) => i.orderId === ord.id);
              const existingDispute = disputes.find((d) => d.orderId === ord.id);
              return (
                <div key={ord.id} className="fluent-card rounded-2xl p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-900/10 pb-3 dark:border-white/10">
                    <div>
                      <div className="flex items-center gap-2">
                        <Receipt className="h-4 w-4 text-[#0078D4] dark:text-[#50B0F0]" />
                        <span className="font-mono text-sm font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
                          {ord.orderNumber}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
                        Verification: {ord.paymentMode.replace('_', ' ')} · Status: {ord.paymentStatus}
                      </p>
                    </div>
                    <span className="text-lg font-bold tabular-nums text-[#0078D4] dark:text-[#50B0F0]">
                      {formatMoney(ord.subtotalCents, ord.currency)}
                    </span>
                  </div>

                  <div className="mt-3 space-y-2">
                    {items.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569] dark:text-slate-300"
                      >
                        <span>
                          <strong className="text-[#1A1A1A] dark:text-[#F5F5F5]">
                            {item.productTitle}
                          </strong>{' '}
                          by {item.producerName} — {item.licenceName}
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="tabular-nums">
                            {formatMoney(item.priceCents, item.currency)}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleViewCertificate(ord.id, item.id)}
                            className="font-semibold text-[#0078D4] underline dark:text-[#50B0F0]"
                          >
                            Licence Certificate
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-900/10 pt-3 text-xs dark:border-white/10">
                    <span className="font-mono text-[11px] text-[#64748B] dark:text-slate-400">
                      Receipt Sig: {ord.paymentReceiptSignature.slice(0, 24)}...
                    </span>
                    {existingDispute ? (
                      <span className="font-semibold text-[#0078D4] dark:text-[#50B0F0]">
                        Dispute Status: {existingDispute.status}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDisputeOrder(ord)}
                        className="inline-flex items-center gap-1 text-[#64748B] transition hover:text-red-500 dark:text-slate-400"
                      >
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Report Issue / Request Refund
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB: FAVOURITES */}
      {activeTab === 'favourites' && (
        <div className="mt-8">
          {favouriteBeats.length === 0 ? (
            <div className="fluent-card rounded-2xl p-10 text-center text-sm text-[#64748B] dark:text-slate-400">
              <Heart className="mx-auto h-7 w-7 text-[#64748B] dark:text-slate-400" />
              <p className="mt-2">Tap the heart icon on any beat on Track Market to save it here.</p>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {favouriteBeats.map((beat) => (
                <MarketplaceBeatCard key={beat.id} product={beat} queueList={favouriteBeats} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: FOLLOWING */}
      {activeTab === 'following' && (
        <div className="mt-8">
          {followedProducers.length === 0 ? (
            <div className="fluent-card rounded-2xl p-10 text-center text-sm text-[#64748B] dark:text-slate-400">
              You haven&apos;t followed any producers yet.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {followedProducers.map((prod) => (
                <Link
                  key={prod.producerUid}
                  to={`/producers/${prod.slug}`}
                  className="fluent-card fluent-card-hover flex items-center gap-4 rounded-2xl p-4"
                >
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-slate-900">
                    {prod.avatarUrl && (
                      <img
                        src={prod.avatarUrl}
                        alt={prod.stageName}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
                      {prod.stageName}
                    </p>
                    <p className="truncate text-xs text-[#64748B] dark:text-slate-400">
                      {prod.genres.join(' · ')}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: ACCOUNT SETTINGS */}
      {activeTab === 'settings' && (
        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSaveArtistSettings}
            className="fluent-card space-y-4 rounded-2xl p-6 lg:col-span-8"
          >
            <div className="flex items-center gap-2 border-b border-slate-900/10 pb-3 dark:border-white/10">
              <Settings className="h-4 w-4 text-[#0078D4] dark:text-[#50B0F0]" />
              <h2 className="text-base font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
                Artist Profile &amp; Preferences
              </h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                  Artist / Display Name
                </label>
                <input
                  type="text"
                  required
                  value={artistName}
                  onChange={(e) => setArtistName(e.target.value)}
                  className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                  Country
                </label>
                <input
                  type="text"
                  value={artistCountry}
                  onChange={(e) => setArtistCountry(e.target.value)}
                  className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                />
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                Preferred Genres (comma separated)
              </label>
              <input
                type="text"
                value={artistGenresText}
                onChange={(e) => setArtistGenresText(e.target.value)}
                placeholder="Afrobeat, R&B, Trap"
                className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                Artist Bio
              </label>
              <textarea
                rows={3}
                value={artistBio}
                onChange={(e) => setArtistBio(e.target.value)}
                className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
              />
            </div>
            <button
              type="submit"
              className="fluent-btn-primary rounded-xl px-5 py-2.5 text-sm font-semibold"
            >
              Save Settings
            </button>
          </form>

          <div className="space-y-4 lg:col-span-4">
            <div className="fluent-card rounded-2xl p-6">
              <h3 className="text-sm font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
                Security &amp; Roles
              </h3>
              <p className="mt-2 text-xs text-[#64748B] dark:text-slate-400">
                Signed in as: {user.email}
              </p>
              <button
                type="button"
                onClick={async () => {
                  if (user.email) {
                    await sendPasswordReset(user.email);
                    setNotice({
                      type: 'ok',
                      text: `Password reset email sent to ${user.email}.`,
                    });
                  }
                }}
                className="mt-4 inline-flex items-center gap-2 rounded-xl border border-slate-900/15 bg-white px-3.5 py-2 text-xs font-semibold text-[#1A1A1A] transition hover:border-[#0078D4] dark:border-white/15 dark:bg-[#252525] dark:text-[#F5F5F5] dark:hover:border-[#50B0F0]"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Send Password Reset Email
              </button>

              {!isApprovedProducer && (
                <div className="mt-5 border-t border-slate-900/10 pt-4 dark:border-white/10">
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    Also produce your own beats? You can operate as both an Artist and an approved Producer.
                  </p>
                  <Link
                    to="/producer"
                    className="fluent-btn-primary mt-3 inline-flex rounded-xl px-4 py-2 text-xs font-semibold"
                  >
                    Open Producer Onboarding
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Licence Certificate Modal */}
      {certificateHtml && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md">
          <div className="fluent-card relative h-[85vh] w-full max-w-3xl overflow-hidden rounded-2xl">
            <div className="flex items-center justify-between border-b border-slate-900/10 bg-[#F3F6FA] px-4 py-3 text-xs text-[#1A1A1A] dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5]">
              <span className="font-bold">Official Kulzbeat Licence Certificate</span>
              <button
                type="button"
                onClick={() => setCertificateHtml(null)}
                className="rounded-lg border border-slate-900/15 bg-white px-3 py-1 font-semibold hover:border-[#0078D4] dark:border-white/15 dark:bg-[#252525] dark:hover:border-[#50B0F0]"
              >
                Close
              </button>
            </div>
            <iframe
              title="Licence Certificate"
              srcDoc={certificateHtml}
              className="h-full w-full border-0 bg-white"
            />
          </div>
        </div>
      )}

      {/* Dispute / Refund Modal */}
      {disputeOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md">
          <form
            onSubmit={handleSubmitDispute}
            className="fluent-card w-full max-w-lg rounded-2xl p-6"
          >
            <h2 className="font-display text-lg font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
              Report Order Issue — {disputeOrder.orderNumber}
            </h2>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                  Issue Category
                </label>
                <select
                  value={disputeType}
                  onChange={(e) => setDisputeType(e.target.value as MarketplaceDispute['type'])}
                  className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3 py-2 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                >
                  <option value="refund_request">Refund Request</option>
                  <option value="file_issue">Corrupted / Missing Master File</option>
                  <option value="copyright_report">Copyright / Clearance Concern</option>
                  <option value="other">Other Order Issue</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                  Details *
                </label>
                <textarea
                  required
                  minLength={5}
                  rows={4}
                  value={disputeReason}
                  onChange={(e) => setDisputeReason(e.target.value)}
                  placeholder="Describe the issue clearly for Kulzbeat Administration review..."
                  className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3 py-2 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDisputeOrder(null)}
                className="rounded-xl border border-slate-900/15 bg-white px-4 py-2 text-xs font-semibold text-[#1A1A1A] transition hover:border-[#0078D4] dark:border-white/15 dark:bg-[#252525] dark:text-[#F5F5F5] dark:hover:border-[#50B0F0]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="fluent-btn-primary rounded-xl px-5 py-2 text-xs font-semibold"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
