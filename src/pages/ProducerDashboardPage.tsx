import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Disc3,
  DollarSign,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileAudio,
  Image as ImageIcon,
  Lock,
  Plus,
  Store,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { useMarketplace } from '../contexts/MarketplaceContext';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  FIELD_LIMITS,
  formatMoney,
  generateSafeDocId,
  isSafeMediaUrl,
  sanitizeText,
  toMillisSafe,
  toSlug,
} from '../lib/validation';
import type {
  DownloadEntitlement,
  MarketplaceCurrency,
  MarketplaceLicenceOption,
  MarketplaceProduct,
  OrderItem,
  PayoutRecord,
  ProducerApplication,
  ProducerEarning,
} from '../types/kulzbeat';

type ProducerTab = 'overview' | 'products' | 'upload' | 'orders' | 'payouts' | 'storefront';

export const ProducerDashboardPage: React.FC = () => {
  const {
    user,
    authReady,
    isApprovedProducer,
    isEmailVerified,
    producerStatus,
    producerProfile,
    submitProducerApplication,
    refreshUserRoles,
  } = useAuth();
  const { licenceTemplates, marketplaceSettings, refreshMarketplace } = useMarketplace();

  const [activeTab, setActiveTab] = useState<ProducerTab>('overview');
  const [loadingData, setLoadingData] = useState(false);
  const [myProducts, setMyProducts] = useState<MarketplaceProduct[]>([]);
  const [myOrderItems, setMyOrderItems] = useState<OrderItem[]>([]);
  const [myEarnings, setMyEarnings] = useState<ProducerEarning[]>([]);
  const [myPayouts, setMyPayouts] = useState<PayoutRecord[]>([]);
  const [myDownloads, setMyDownloads] = useState<DownloadEntitlement[]>([]);
  const [myApplication, setMyApplication] = useState<ProducerApplication | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Onboarding application form (for artists applying to become producers)
  const [applyStageName, setApplyStageName] = useState('');
  const [applyGenres, setApplyGenres] = useState('Afrobeat, Amapiano');
  const [applyDaw, setApplyDaw] = useState('');
  const [applyPortfolio, setApplyPortfolio] = useState('');
  const [applyBio, setApplyBio] = useState('');
  const [applying, setApplying] = useState(false);

  // Beat upload / edit form state
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [beatTitle, setBeatTitle] = useState('');
  const [beatDescription, setBeatDescription] = useState('');
  const [beatCategory, setBeatCategory] = useState('Beats');
  const [beatGenre, setBeatGenre] = useState('Afrobeat');
  const [beatBpm, setBeatBpm] = useState('108');
  const [beatKey, setBeatKey] = useState('A Minor');
  const [beatMood, setBeatMood] = useState('Energetic');
  const [beatInstrumentation, setBeatInstrumentation] = useState('');
  const [beatDuration, setBeatDuration] = useState('2:45');
  const [beatDurationSeconds, setBeatDurationSeconds] = useState('165');
  const [beatArtworkUrl, setBeatArtworkUrl] = useState(
    '/src/assets/images/beat_cover_obsidian_gold_1797524204718.jpg',
  );
  const [beatPreviewUrl, setBeatPreviewUrl] = useState('');
  const [beatMasterKey, setBeatMasterKey] = useState('');
  const [beatMasterFormat, setBeatMasterFormat] = useState<'MP3' | 'WAV' | 'WAV + MP3' | 'WAV + Stems'>('WAV + MP3');
  const [beatMasterSizeMb, setBeatMasterSizeMb] = useState(0);
  const [beatCurrency, setBeatCurrency] = useState<MarketplaceCurrency>(
    marketplaceSettings.defaultCurrency || 'USD',
  );
  const [licenceOptions, setLicenceOptions] = useState<MarketplaceLicenceOption[]>([]);
  const [uploadingField, setUploadingField] = useState<'artwork' | 'preview' | 'master' | null>(null);
  const [savingBeat, setSavingBeat] = useState(false);

  // Storefront profile form
  const [sfStageName, setSfStageName] = useState('');
  const [sfSlug, setSfSlug] = useState('');
  const [sfBio, setSfBio] = useState('');
  const [sfCountry, setSfCountry] = useState('');
  const [sfCity, setSfCity] = useState('');
  const [sfGenresText, setSfGenresText] = useState('');
  const [sfAvatarUrl, setSfAvatarUrl] = useState('');
  const [sfBannerUrl, setSfBannerUrl] = useState('');
  const [sfWebsite, setSfWebsite] = useState('');
  const [savingStorefront, setSavingStorefront] = useState(false);

  const resetBeatFormToNew = useCallback(() => {
    setEditingProductId(null);
    setBeatTitle('');
    setBeatDescription('');
    setBeatCategory('Beats');
    setBeatGenre('Afrobeat');
    setBeatBpm('108');
    setBeatKey('A Minor');
    setBeatMood('Energetic');
    setBeatInstrumentation('');
    setBeatDuration('2:45');
    setBeatDurationSeconds('165');
    setBeatArtworkUrl('/src/assets/images/beat_cover_obsidian_gold_1797524204718.jpg');
    setBeatPreviewUrl('');
    setBeatMasterKey('');
    setBeatMasterFormat('WAV + MP3');
    setBeatMasterSizeMb(0);
    setBeatCurrency(marketplaceSettings.defaultCurrency || 'USD');
    setLicenceOptions(
      licenceTemplates.map((tpl) => ({
        licenceId: tpl.id,
        name: tpl.name,
        slug: tpl.slug,
        priceCents: tpl.defaultPriceCents,
        currency: marketplaceSettings.defaultCurrency || tpl.currency,
        isExclusive: tpl.isExclusive,
        includedFormats: tpl.includedFormats,
        streamLimit: tpl.streamLimit,
        distributionLimit: tpl.distributionLimit,
        usageTerms: tpl.usageTerms,
        enabled: true,
      })),
    );
  }, [licenceTemplates, marketplaceSettings.defaultCurrency]);

  useEffect(() => {
    if (licenceOptions.length === 0 && licenceTemplates.length > 0) {
      resetBeatFormToNew();
    }
  }, [licenceTemplates, licenceOptions.length, resetBeatFormToNew]);

  useEffect(() => {
    if (producerProfile) {
      setSfStageName(producerProfile.stageName || '');
      setSfSlug(producerProfile.slug || '');
      setSfBio(producerProfile.bio || '');
      setSfCountry(producerProfile.country || '');
      setSfCity(producerProfile.city || '');
      setSfGenresText((producerProfile.genres || []).join(', '));
      setSfAvatarUrl(producerProfile.avatarUrl || '');
      setSfBannerUrl(producerProfile.bannerUrl || '');
      setSfWebsite(producerProfile.socialLinks?.website || '');
    }
  }, [producerProfile]);

  const loadProducerWorkspace = useCallback(async () => {
    if (!user || !isEmailVerified) return;
    setLoadingData(true);
    try {
      const [prodSnap, itemsSnap, earnSnap, paySnap, dlSnap, appSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, 'marketplaceProducts'),
            where('producerUid', '==', user.uid),
            limit(80),
          ),
        ),
        getDocs(
          query(collection(db, 'orderItems'), where('producerUid', '==', user.uid), limit(100)),
        ),
        getDocs(
          query(
            collection(db, 'producerEarnings'),
            where('producerUid', '==', user.uid),
            limit(100),
          ),
        ),
        getDocs(
          query(collection(db, 'payoutRecords'), where('producerUid', '==', user.uid), limit(50)),
        ),
        getDocs(
          query(collection(db, 'downloads'), where('producerUid', '==', user.uid), limit(100)),
        ),
        getDocs(
          query(
            collection(db, 'producerApplications'),
            where('applicantUid', '==', user.uid),
            limit(5),
          ),
        ),
      ]);

      setMyProducts(
        prodSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MarketplaceProduct, 'id'>) }))
          .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt)),
      );
      setMyOrderItems(
        itemsSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<OrderItem, 'id'>) }))
          .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt)),
      );
      setMyEarnings(
        earnSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ProducerEarning, 'id'>) }))
          .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt)),
      );
      setMyPayouts(
        paySnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<PayoutRecord, 'id'>) }))
          .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt)),
      );
      setMyDownloads(
        dlSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<DownloadEntitlement, 'id'>),
        })),
      );
      if (!appSnap.empty) {
        const d = appSnap.docs[0];
        setMyApplication({
          id: d.id,
          ...(d.data() as Omit<ProducerApplication, 'id'>),
        });
      }
    } catch (err) {
      console.warn('Error loading producer dashboard:', err);
    } finally {
      setLoadingData(false);
    }
  }, [user, isEmailVerified]);

  useEffect(() => {
    void loadProducerWorkspace();
  }, [loadProducerWorkspace]);

  const stats = useMemo(() => {
    const grossCents = myEarnings.reduce((sum, e) => sum + (e.grossCents || 0), 0);
    const commissionCents = myEarnings.reduce((sum, e) => sum + (e.commissionCents || 0), 0);
    const netCents = myEarnings.reduce((sum, e) => sum + (e.netCents || 0), 0);
    const paidOutCents = myPayouts
      .filter((p) => p.status !== 'cancelled')
      .reduce((sum, p) => sum + (p.amountCents || 0), 0);
    const totalDownloads = myDownloads.reduce((sum, d) => sum + (d.downloadCount || 0), 0);
    const publishedCount = myProducts.filter(
      (p) => p.status === 'approved' && p.isPublished,
    ).length;
    return {
      grossCents,
      commissionCents,
      netCents,
      paidOutCents,
      outstandingCents: Math.max(0, netCents - paidOutCents),
      totalDownloads,
      publishedCount,
    };
  }, [myEarnings, myPayouts, myDownloads, myProducts]);

  const handleServerMediaUpload = async (
    file: File,
    kind: 'artwork' | 'preview' | 'master',
  ) => {
    if (!auth.currentUser) return;
    setUploadingField(kind);
    setFeedback(null);
    try {
      const token = await auth.currentUser.getIdToken();
      const formData = new FormData();
      formData.append('kind', kind);
      formData.append('file', file);

      const res = await fetch('/api/marketplace/upload', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });
      const json = (await res.json()) as {
        url?: string;
        masterFileKey?: string;
        sizeMb?: number;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || 'Upload failed.');
      }

      if (kind === 'artwork' && json.url) {
        setBeatArtworkUrl(json.url);
        setFeedback({ type: 'ok', text: `Artwork uploaded (${json.sizeMb} MB).` });
      } else if (kind === 'preview' && json.url) {
        setBeatPreviewUrl(json.url);
        setFeedback({ type: 'ok', text: `Audio preview uploaded (${json.sizeMb} MB).` });
      } else if (kind === 'master' && json.masterFileKey) {
        setBeatMasterKey(json.masterFileKey);
        setBeatMasterSizeMb(json.sizeMb || 0);
        setFeedback({
          type: 'ok',
          text: `Protected master deliverable stored securely (${json.sizeMb} MB).`,
        });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'File upload failed.',
      });
    } finally {
      setUploadingField(null);
    }
  };

  const handleStorefrontImageUpload = async (file: File, target: 'avatar' | 'banner') => {
    if (!auth.currentUser) return;
    setUploadingField('artwork');
    setFeedback(null);
    try {
      const token = await auth.currentUser.getIdToken();
      const formData = new FormData();
      formData.append('kind', 'artwork');
      formData.append('file', file);
      const res = await fetch('/api/marketplace/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) throw new Error(json.error || 'Image upload failed.');
      if (target === 'avatar') setSfAvatarUrl(json.url);
      else setSfBannerUrl(json.url);
      setFeedback({ type: 'ok', text: 'Storefront image uploaded. Click Save Storefront Profile.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Image upload failed.',
      });
    } finally {
      setUploadingField(null);
    }
  };

  const handleSaveBeat = async (intent: 'draft' | 'submit') => {
    if (!user || !producerProfile || !isApprovedProducer) return;
    setFeedback(null);

    if (beatTitle.trim().length < 2) {
      setFeedback({ type: 'err', text: 'Enter a beat title (at least 2 characters).' });
      return;
    }
    if (!beatPreviewUrl.trim()) {
      setFeedback({ type: 'err', text: 'Upload an MP3 or WAV audio preview file first.' });
      return;
    }
    if (!beatMasterKey.trim()) {
      setFeedback({
        type: 'err',
        text: 'Upload your private downloadable master audio file before saving.',
      });
      return;
    }
    const enabledLicences = licenceOptions.filter((l) => l.enabled && l.priceCents >= 100);
    if (enabledLicences.length === 0) {
      setFeedback({ type: 'err', text: 'Enable at least one licence option with a valid price.' });
      return;
    }

    setSavingBeat(true);
    const isNew = !editingProductId;
    const productId = editingProductId || generateSafeDocId('beat');
    const existingItem = editingProductId
      ? myProducts.find((p) => p.id === editingProductId)
      : null;

    const minPrice = Math.min(...enabledLicences.map((l) => l.priceCents));
    const hasExclusive = enabledLicences.some((l) => l.isExclusive);

    let nextStatus: MarketplaceProduct['status'] = intent === 'draft' ? 'draft' : 'pending_review';
    let nextPublished = false;

    if (!isNew && existingItem) {
      if (existingItem.status === 'approved' || existingItem.status === 'unpublished') {
        nextStatus = intent === 'draft' ? 'unpublished' : 'approved';
        nextPublished = intent === 'submit';
      }
    }

    try {
      const payload = {
        producerUid: user.uid,
        producerName: sanitizeText(producerProfile.stageName, FIELD_LIMITS.stageNameMax),
        producerSlug: producerProfile.slug,
        title: sanitizeText(beatTitle, FIELD_LIMITS.titleMax),
        description: sanitizeText(beatDescription, FIELD_LIMITS.marketplaceDescMax),
        category: sanitizeText(beatCategory, 80),
        genre: sanitizeText(beatGenre, FIELD_LIMITS.genreMax),
        bpm: Math.max(30, Math.min(320, Number(beatBpm) || 100)),
        musicalKey: sanitizeText(beatKey, FIELD_LIMITS.keyMax) || 'C Major',
        mood: sanitizeText(beatMood, FIELD_LIMITS.moodMax) || 'Energetic',
        instrumentation: sanitizeText(beatInstrumentation, FIELD_LIMITS.marketplaceInstrumentationMax),
        duration: sanitizeText(beatDuration, FIELD_LIMITS.durationMax) || '2:45',
        durationSeconds: Math.max(1, Math.min(7200, Number(beatDurationSeconds) || 165)),
        artworkUrl: isSafeMediaUrl(beatArtworkUrl) ? sanitizeText(beatArtworkUrl, 500) : '',
        previewAudioUrl: sanitizeText(beatPreviewUrl, 500),
        masterFileKey: sanitizeText(beatMasterKey, 300),
        masterFormat: beatMasterFormat,
        masterFileSizeMb: Number(beatMasterSizeMb) || 0,
        currency: beatCurrency,
        basePriceCents: minPrice,
        licenceOptions: licenceOptions.map((opt) => ({
          ...opt,
          currency: beatCurrency,
        })),
        exclusiveSold: existingItem?.exclusiveSold ?? false,
        isExclusiveAvailable: hasExclusive && !(existingItem?.exclusiveSold ?? false),
        status: nextStatus,
        isPublished: nextPublished,
        isFeatured: existingItem?.isFeatured ?? false,
        salesCount: existingItem?.salesCount ?? 0,
        playsCount: existingItem?.playsCount ?? 0,
        favouritesCount: existingItem?.favouritesCount ?? 0,
        updatedAt: serverTimestamp(),
      };

      if (isNew) {
        await setDoc(doc(db, 'marketplaceProducts', productId), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(db, 'marketplaceProducts', productId), payload);
      }

      setFeedback({
        type: 'ok',
        text:
          nextStatus === 'pending_review'
            ? 'Beat submitted for Kulzbeat Admin approval! Once approved, it goes live on Track Market.'
            : nextPublished
              ? 'Beat updated and published to Track Market!'
              : 'Beat saved as draft/unpublished.',
      });
      resetBeatFormToNew();
      setActiveTab('products');
      await Promise.all([loadProducerWorkspace(), refreshMarketplace()]);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `marketplaceProducts/${productId}`);
    } finally {
      setSavingBeat(false);
    }
  };

  const handleTogglePublish = async (product: MarketplaceProduct) => {
    if (!isApprovedProducer) return;
    if (product.status !== 'approved' && product.status !== 'unpublished') {
      setFeedback({
        type: 'err',
        text: 'Only Admin-approved beats can be published or unpublished.',
      });
      return;
    }
    const nextPub = !product.isPublished;
    try {
      await updateDoc(doc(db, 'marketplaceProducts', product.id), {
        isPublished: nextPub,
        status: nextPub ? 'approved' : 'unpublished',
        updatedAt: serverTimestamp(),
      });
      await Promise.all([loadProducerWorkspace(), refreshMarketplace()]);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `marketplaceProducts/${product.id}`);
    }
  };

  const handleDeleteProduct = async (product: MarketplaceProduct) => {
    if (product.salesCount > 0) {
      setFeedback({
        type: 'err',
        text: 'Beats with completed sales cannot be deleted so buyer licences remain intact. Unpublish instead.',
      });
      return;
    }
    try {
      await deleteDoc(doc(db, 'marketplaceProducts', product.id));
      await Promise.all([loadProducerWorkspace(), refreshMarketplace()]);
      setFeedback({ type: 'ok', text: `Deleted "${product.title}".` });
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `marketplaceProducts/${product.id}`);
    }
  };

  const handleSaveStorefront = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !producerProfile) return;
    setSavingStorefront(true);
    setFeedback(null);
    try {
      const safeSlug = toSlug(sfSlug || sfStageName) || producerProfile.slug;
      const genresArr = sfGenresText
        .split(',')
        .map((g) => sanitizeText(g, 40))
        .filter(Boolean)
        .slice(0, 10);

      await updateDoc(doc(db, 'producerProfiles', user.uid), {
        stageName: sanitizeText(sfStageName, FIELD_LIMITS.stageNameMax),
        slug: safeSlug,
        bio: sanitizeText(sfBio, FIELD_LIMITS.bioMax),
        country: sanitizeText(sfCountry, 80),
        city: sanitizeText(sfCity, 80),
        genres: genresArr.length > 0 ? genresArr : ['Afrobeat'],
        avatarUrl: isSafeMediaUrl(sfAvatarUrl) ? sanitizeText(sfAvatarUrl, 500) : '',
        bannerUrl: isSafeMediaUrl(sfBannerUrl) ? sanitizeText(sfBannerUrl, 500) : '',
        socialLinks: {
          website: isSafeMediaUrl(sfWebsite) ? sanitizeText(sfWebsite, 300) : '',
        },
        updatedAt: serverTimestamp(),
      });

      await Promise.all([refreshUserRoles(), refreshMarketplace()]);
      setFeedback({ type: 'ok', text: 'Producer storefront updated successfully.' });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `producerProfiles/${user.uid}`);
    } finally {
      setSavingStorefront(false);
    }
  };

  if (!authReady) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-20 text-center text-sm text-[#64748B] dark:text-slate-400">
        Loading Producer Portal...
      </div>
    );
  }

  if (!user || !isEmailVerified) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <div className="fluent-card rounded-2xl p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0078D4]/12 dark:bg-[#50B0F0]/15">
            <Disc3 className="h-7 w-7 text-[#0078D4] dark:text-[#50B0F0]" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
            Producer Portal Sign-In Required
          </h1>
          <p className="mt-2 text-sm text-[#64748B] dark:text-slate-400">
            Register or sign in with a verified email address to apply as a producer, manage your storefront, and upload beats.
          </p>
          <Link
            to="/auth?role=producer"
            className="fluent-btn-primary mt-6 inline-flex min-h-[44px] items-center rounded-xl px-6 py-2.5 text-sm font-semibold"
          >
            Join / Sign In as Producer
          </Link>
        </div>
      </div>
    );
  }

  // Artist-only account wanting to apply to become a producer
  if (!producerProfile && producerStatus === 'none') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <div className="fluent-card rounded-2xl p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#0078D4] dark:text-[#50B0F0]">
            Producer Onboarding
          </p>
          <h1 className="mt-2 font-display text-2xl font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
            Apply to Sell Beats on Kulzbeat Track Market
          </h1>
          <p className="mt-2 text-sm text-[#64748B] dark:text-slate-400">
            Your account is currently an Artist buyer account. Submit your Producer Application below — once approved by Kulzbeat Administration, you can upload beats while keeping your Artist buying capabilities.
          </p>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setApplying(true);
              try {
                await submitProducerApplication({
                  stageName: applyStageName,
                  primaryGenres: applyGenres,
                  dawSetup: applyDaw,
                  portfolioLink: applyPortfolio,
                  bio: applyBio,
                });
                await loadProducerWorkspace();
              } finally {
                setApplying(false);
              }
            }}
            className="mt-6 space-y-4"
          >
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                Producer Stage Name *
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={applyStageName}
                onChange={(e) => setApplyStageName(e.target.value)}
                className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                  Primary Genres *
                </label>
                <input
                  type="text"
                  required
                  value={applyGenres}
                  onChange={(e) => setApplyGenres(e.target.value)}
                  className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                  DAW / Setup
                </label>
                <input
                  type="text"
                  value={applyDaw}
                  onChange={(e) => setApplyDaw(e.target.value)}
                  placeholder="FL Studio, Logic Pro, Ableton"
                  className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                />
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                Portfolio URL (optional)
              </label>
              <input
                type="url"
                value={applyPortfolio}
                onChange={(e) => setApplyPortfolio(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                Producer Bio * (min. 10 characters)
              </label>
              <textarea
                required
                minLength={10}
                rows={3}
                value={applyBio}
                onChange={(e) => setApplyBio(e.target.value)}
                className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
              />
            </div>
            <button
              type="submit"
              disabled={applying}
              className="fluent-btn-primary w-full rounded-xl py-3 text-sm font-semibold disabled:opacity-60"
            >
              {applying ? 'Submitting Application...' : 'Submit Producer Application'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Pending / Rejected / Suspended Producer Gate
  if (!isApprovedProducer) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <div className="fluent-card rounded-2xl border border-[#0078D4]/30 p-8 dark:border-[#50B0F0]/30">
          <div className="flex items-center gap-3 text-[#0078D4] dark:text-[#50B0F0]">
            <Clock className="h-7 w-7" />
            <h1 className="font-display text-2xl font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
              Producer Status: {producerStatus.toUpperCase()}
            </h1>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-[#475569] dark:text-slate-300">
            {producerStatus === 'pending'
              ? 'Your Producer Application is currently awaiting review by Kulzbeat Administration. Only approved producers may upload or publish marketplace beats.'
              : producerStatus === 'rejected'
                ? 'Your producer application was not approved at this time.'
                : 'Your producer privileges are currently suspended.'}
          </p>
          {myApplication?.reviewNotes && (
            <div className="mt-4 rounded-xl border border-slate-900/10 bg-[#F3F6FA] p-4 text-xs text-[#475569] dark:border-white/10 dark:bg-[#1C1C1C] dark:text-slate-300">
              <strong>Admin Review Notes:</strong> {myApplication.reviewNotes}
            </div>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void refreshUserRoles()}
              className="fluent-btn-primary rounded-xl px-5 py-2.5 text-sm font-semibold"
            >
              Refresh Approval Status
            </button>
            <Link
              to="/market"
              className="rounded-xl border border-slate-900/15 bg-white px-5 py-2.5 text-sm font-semibold text-[#1A1A1A] transition hover:border-[#0078D4] dark:border-white/15 dark:bg-[#252525] dark:text-[#F5F5F5] dark:hover:border-[#50B0F0]"
            >
              Browse Track Market
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-12">
      {/* Producer Dashboard Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-900/10 pb-6 md:flex-row md:items-center dark:border-white/10">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#0078D4] dark:text-[#50B0F0]">
            Approved Producer Studio · Track Market
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#1A1A1A] dark:text-[#F5F5F5]">
            {producerProfile?.stageName || 'Producer Dashboard'}
          </h1>
        </div>

        <div className="flex flex-wrap gap-3">
          {producerProfile && (
            <Link
              to={`/producers/${producerProfile.slug}`}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-900/15 bg-white px-4 py-2 text-xs font-semibold text-[#1A1A1A] transition hover:border-[#0078D4] dark:border-white/15 dark:bg-[#252525] dark:text-[#F5F5F5] dark:hover:border-[#50B0F0]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Public Storefront
            </Link>
          )}
          <button
            type="button"
            onClick={() => {
              resetBeatFormToNew();
              setActiveTab('upload');
            }}
            className="fluent-btn-primary inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            <Plus className="h-4 w-4" />
            Upload New Beat
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-slate-900/10 pb-4 dark:border-white/10">
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'products', label: `My Beats (${myProducts.length})` },
            { id: 'upload', label: editingProductId ? 'Edit Beat' : 'Upload Beat' },
            { id: 'orders', label: `Orders & Downloads (${myOrderItems.length})` },
            { id: 'payouts', label: 'Commission & Payouts' },
            { id: 'storefront', label: 'Storefront Profile' },
          ] as Array<{ id: ProducerTab; label: string }>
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

      {feedback && (
        <div
          className={`mt-6 flex items-start gap-2.5 rounded-xl border p-4 text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* TAB: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="mt-8 space-y-8">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="fluent-card rounded-2xl p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                Gross Beat Sales
              </p>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#1A1A1A] dark:text-[#F5F5F5]">
                {formatMoney(stats.grossCents, marketplaceSettings.defaultCurrency)}
              </p>
              <p className="mt-1 text-xs tabular-nums text-[#64748B] dark:text-slate-400">
                {myOrderItems.length} completed licence orders
              </p>
            </div>

            <div className="fluent-card rounded-2xl p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                Net Producer Earnings
              </p>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#0078D4] dark:text-[#50B0F0]">
                {formatMoney(stats.netCents, marketplaceSettings.defaultCurrency)}
              </p>
              <p className="mt-1 text-xs tabular-nums text-[#64748B] dark:text-slate-400">
                After {marketplaceSettings.commissionRatePercent}% platform commission
              </p>
            </div>

            <div className="fluent-card rounded-2xl p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                Published Beats
              </p>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#1A1A1A] dark:text-[#F5F5F5]">
                {stats.publishedCount} / {myProducts.length}
              </p>
              <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">Live on Track Market</p>
            </div>

            <div className="fluent-card rounded-2xl p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                Master Downloads
              </p>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#1A1A1A] dark:text-[#F5F5F5]">
                {stats.totalDownloads}
              </p>
              <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                Verified buyer deliveries
              </p>
            </div>
          </div>

          <div className="fluent-card rounded-2xl p-6">
            <h2 className="font-display text-base font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
              Recent Sales Activity
            </h2>
            {loadingData ? (
              <p className="mt-3 text-xs text-[#64748B] dark:text-slate-400">
                Loading recent orders...
              </p>
            ) : myOrderItems.length === 0 ? (
              <p className="mt-3 text-xs text-[#64748B] dark:text-slate-400">
                No sales yet. Upload beats and configure licence tiers to start selling.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-900/10 text-[#64748B] dark:border-white/10 dark:text-slate-400">
                    <tr>
                      <th className="py-2.5 pr-4">Order</th>
                      <th className="py-2.5 pr-4">Beat</th>
                      <th className="py-2.5 pr-4">Licence</th>
                      <th className="py-2.5 pr-4">Buyer</th>
                      <th className="py-2.5 text-right">Net Earned</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/10 dark:divide-white/10">
                    {myOrderItems.slice(0, 8).map((item) => (
                      <tr key={item.id}>
                        <td className="py-2.5 pr-4 font-mono">{item.orderNumber}</td>
                        <td className="py-2.5 pr-4 font-semibold text-[#1A1A1A] dark:text-[#F5F5F5]">
                          {item.productTitle}
                        </td>
                        <td className="py-2.5 pr-4">{item.licenceName}</td>
                        <td className="py-2.5 pr-4">{item.buyerDisplayName}</td>
                        <td className="py-2.5 text-right font-bold tabular-nums text-[#0078D4] dark:text-[#50B0F0]">
                          {formatMoney(item.producerNetCents, item.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: PRODUCTS */}
      {activeTab === 'products' && (
        <div className="mt-8 space-y-4">
          {myProducts.length === 0 ? (
            <div className="fluent-card rounded-2xl p-12 text-center">
              <p className="text-sm text-[#64748B] dark:text-slate-400">
                You have not uploaded any beats yet.
              </p>
              <button
                type="button"
                onClick={() => {
                  resetBeatFormToNew();
                  setActiveTab('upload');
                }}
                className="fluent-btn-primary mt-4 rounded-xl px-5 py-2.5 text-xs font-semibold"
              >
                Upload Your First Beat
              </button>
            </div>
          ) : (
            <div className="grid gap-4">
              {myProducts.map((beat) => (
                <div
                  key={beat.id}
                  className="fluent-card flex flex-col justify-between gap-4 rounded-2xl p-4 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-4">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-slate-900">
                      {beat.artworkUrl ? (
                        <img
                          src={beat.artworkUrl}
                          alt={beat.title}
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
                        {beat.title}
                      </h3>
                      <p className="text-xs tabular-nums text-[#64748B] dark:text-slate-400">
                        {beat.genre} · {beat.bpm} BPM · {beat.musicalKey} · Base{' '}
                        {formatMoney(beat.basePriceCents, beat.currency)} · {beat.salesCount} sales
                      </p>
                      <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-[#0078D4] dark:text-[#50B0F0]">
                        Status: {beat.status.replace('_', ' ')} {beat.isPublished ? '(Published)' : '(Hidden)'}
                      </p>
                      {beat.moderationNotes && (
                        <p className="mt-1 text-xs text-red-500">Admin note: {beat.moderationNotes}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(beat.status === 'approved' || beat.status === 'unpublished') && (
                      <button
                        type="button"
                        onClick={() => void handleTogglePublish(beat)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-900/15 bg-white px-3 text-xs font-semibold text-[#1A1A1A] transition hover:border-[#0078D4] dark:border-white/15 dark:bg-[#252525] dark:text-[#F5F5F5] dark:hover:border-[#50B0F0]"
                      >
                        {beat.isPublished ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        {beat.isPublished ? 'Unpublish' : 'Publish'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setEditingProductId(beat.id);
                        setBeatTitle(beat.title);
                        setBeatDescription(beat.description);
                        setBeatCategory(beat.category);
                        setBeatGenre(beat.genre);
                        setBeatBpm(String(beat.bpm));
                        setBeatKey(beat.musicalKey);
                        setBeatMood(beat.mood);
                        setBeatInstrumentation(beat.instrumentation || '');
                        setBeatDuration(beat.duration);
                        setBeatDurationSeconds(String(beat.durationSeconds));
                        setBeatArtworkUrl(beat.artworkUrl || '');
                        setBeatPreviewUrl(beat.previewAudioUrl);
                        setBeatMasterKey(beat.masterFileKey);
                        setBeatMasterFormat(beat.masterFormat);
                        setBeatMasterSizeMb(beat.masterFileSizeMb || 0);
                        setBeatCurrency(beat.currency);
                        setLicenceOptions(beat.licenceOptions);
                        setActiveTab('upload');
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-900/15 bg-white px-3 text-xs font-semibold text-[#1A1A1A] transition hover:border-[#0078D4] dark:border-white/15 dark:bg-[#252525] dark:text-[#F5F5F5] dark:hover:border-[#50B0F0]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>

                    {beat.salesCount === 0 && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteProduct(beat)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-red-500/30 px-3 text-xs font-semibold text-red-600 transition hover:bg-red-500/10 dark:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: UPLOAD / EDIT BEAT */}
      {activeTab === 'upload' && (
        <div className="fluent-card mt-8 rounded-2xl p-6 sm:p-8">
          <div className="flex items-center justify-between border-b border-slate-900/10 pb-4 dark:border-white/10">
            <h2 className="font-display text-lg font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
              {editingProductId ? 'Edit Beat & Licensing' : 'Upload New Beat / Instrumental'}
            </h2>
            {editingProductId && (
              <button
                type="button"
                onClick={resetBeatFormToNew}
                className="text-xs font-semibold text-[#0078D4] hover:underline dark:text-[#50B0F0]"
              >
                Cancel Edit / Start Fresh
              </button>
            )}
          </div>

          <div className="mt-6 space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                  Beat Title *
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.titleMax}
                  value={beatTitle}
                  onChange={(e) => setBeatTitle(e.target.value)}
                  placeholder="e.g. Lagos Midnight Bounce"
                  className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                  Category *
                </label>
                <select
                  value={beatCategory}
                  onChange={(e) => setBeatCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                >
                  <option value="Beats">Beats</option>
                  <option value="Instrumentals">Instrumentals</option>
                  <option value="Cinematic Music">Cinematic Music</option>
                  <option value="Jingles">Jingles</option>
                  <option value="Ambient Music">Ambient Music</option>
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-5">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                  Genre *
                </label>
                <input
                  type="text"
                  value={beatGenre}
                  onChange={(e) => setBeatGenre(e.target.value)}
                  className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3 py-2 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                  BPM *
                </label>
                <input
                  type="number"
                  min={30}
                  max={320}
                  value={beatBpm}
                  onChange={(e) => setBeatBpm(e.target.value)}
                  className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3 py-2 text-sm tabular-nums text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                  Musical Key *
                </label>
                <input
                  type="text"
                  value={beatKey}
                  onChange={(e) => setBeatKey(e.target.value)}
                  className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3 py-2 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                  Mood *
                </label>
                <input
                  type="text"
                  value={beatMood}
                  onChange={(e) => setBeatMood(e.target.value)}
                  className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3 py-2 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                  Duration (mm:ss)
                </label>
                <input
                  type="text"
                  value={beatDuration}
                  onChange={(e) => setBeatDuration(e.target.value)}
                  className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3 py-2 text-sm tabular-nums text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                  Instrumentation
                </label>
                <input
                  type="text"
                  value={beatInstrumentation}
                  onChange={(e) => setBeatInstrumentation(e.target.value)}
                  placeholder="Log drums, Rhodes keys, Guitar, Sub bass"
                  className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                    Currency
                  </label>
                  <select
                    value={beatCurrency}
                    onChange={(e) => setBeatCurrency(e.target.value as MarketplaceCurrency)}
                    className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="NGN">NGN (₦)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="EUR">EUR (€)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                    Deliverable Format
                  </label>
                  <select
                    value={beatMasterFormat}
                    onChange={(e) =>
                      setBeatMasterFormat(
                        e.target.value as 'MP3' | 'WAV' | 'WAV + MP3' | 'WAV + Stems',
                      )
                    }
                    className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                  >
                    <option value="WAV + MP3">WAV + MP3</option>
                    <option value="WAV">WAV (24-bit)</option>
                    <option value="MP3">MP3 (320kbps)</option>
                    <option value="WAV + Stems">WAV + Stems</option>
                  </select>
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                Product Description *
              </label>
              <textarea
                rows={3}
                maxLength={FIELD_LIMITS.marketplaceDescMax}
                value={beatDescription}
                onChange={(e) => setBeatDescription(e.target.value)}
                placeholder="Describe arrangement structure, mix notes, and ideal vocal styles..."
                className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
              />
            </div>

            {/* File Uploads: Artwork, Public Preview, Private Master */}
            <div className="grid gap-4 md:grid-cols-3">
              {/* Artwork */}
              <div className="rounded-2xl border border-slate-900/10 bg-[#F3F6FA] p-4 dark:border-white/10 dark:bg-[#1C1C1C]">
                <div className="flex items-center gap-2 text-xs font-bold uppercase text-[#1A1A1A] dark:text-[#F5F5F5]">
                  <ImageIcon className="h-4 w-4 text-[#0078D4] dark:text-[#50B0F0]" />
                  Cover Artwork (max {marketplaceSettings.maxArtworkSizeMb}MB)
                </div>
                <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-900/20 px-3 py-3 text-xs font-semibold text-[#1A1A1A] transition hover:border-[#0078D4] dark:border-white/20 dark:text-[#F5F5F5] dark:hover:border-[#50B0F0]">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingField === 'artwork' ? 'Uploading...' : 'Upload JPG / PNG / WEBP'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleServerMediaUpload(f, 'artwork');
                    }}
                  />
                </label>
                <p className="mt-2 truncate text-[11px] text-[#64748B] dark:text-slate-400">
                  {beatArtworkUrl || 'No artwork selected'}
                </p>
              </div>

              {/* Public Audio Preview */}
              <div className="rounded-2xl border border-slate-900/10 bg-[#F3F6FA] p-4 dark:border-white/10 dark:bg-[#1C1C1C]">
                <div className="flex items-center gap-2 text-xs font-bold uppercase text-[#1A1A1A] dark:text-[#F5F5F5]">
                  <FileAudio className="h-4 w-4 text-[#0078D4] dark:text-[#50B0F0]" />
                  Public Audio Preview (max {marketplaceSettings.maxPreviewSizeMb}MB)
                </div>
                <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-900/20 px-3 py-3 text-xs font-semibold text-[#1A1A1A] transition hover:border-[#0078D4] dark:border-white/20 dark:text-[#F5F5F5] dark:hover:border-[#50B0F0]">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingField === 'preview' ? 'Uploading...' : 'Upload MP3 / WAV Preview'}
                  <input
                    type="file"
                    accept=".mp3,.wav,audio/mpeg,audio/wav"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleServerMediaUpload(f, 'preview');
                    }}
                  />
                </label>
                <p className="mt-2 truncate text-[11px] text-[#64748B] dark:text-slate-400">
                  {beatPreviewUrl || 'Required for public streaming'}
                </p>
              </div>

              {/* Private Downloadable Master */}
              <div className="rounded-2xl border border-[#0078D4]/30 bg-[#0078D4]/8 p-4 dark:border-[#50B0F0]/30 dark:bg-[#50B0F0]/10">
                <div className="flex items-center gap-2 text-xs font-bold uppercase text-[#0F6CBD] dark:text-[#50B0F0]">
                  <Lock className="h-4 w-4" />
                  Private Master File (max {marketplaceSettings.maxMasterSizeMb}MB)
                </div>
                <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#0078D4]/40 px-3 py-3 text-xs font-semibold text-[#1A1A1A] transition hover:border-[#0078D4] dark:border-[#50B0F0]/40 dark:text-[#F5F5F5] dark:hover:border-[#50B0F0]">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingField === 'master' ? 'Securing File...' : 'Upload WAV / MP3 / ZIP Master'}
                  <input
                    type="file"
                    accept=".wav,.mp3,.zip,audio/wav,audio/mpeg,application/zip"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleServerMediaUpload(f, 'master');
                    }}
                  />
                </label>
                <p className="mt-2 truncate text-[11px] text-[#64748B] dark:text-slate-400">
                  {beatMasterKey
                    ? `Stored privately (${beatMasterSizeMb} MB)`
                    : 'Never exposed to public visitors'}
                </p>
              </div>
            </div>

            {/* Licence Pricing & Usage Options */}
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-[#1A1A1A] dark:text-[#F5F5F5]">
                Licence Tiers &amp; Pricing ({beatCurrency})
              </h3>
              <div className="mt-3 space-y-3">
                {licenceOptions.map((opt, idx) => (
                  <div
                    key={opt.licenceId}
                    className="grid gap-3 rounded-2xl border border-slate-900/10 bg-[#F3F6FA] p-4 sm:grid-cols-12 sm:items-center dark:border-white/10 dark:bg-[#1C1C1C]"
                  >
                    <div className="sm:col-span-4">
                      <label className="flex items-center gap-2.5 text-sm font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
                        <input
                          type="checkbox"
                          checked={opt.enabled}
                          onChange={(e) => {
                            const next = [...licenceOptions];
                            next[idx] = { ...opt, enabled: e.target.checked };
                            setLicenceOptions(next);
                          }}
                          className="h-4 w-4 accent-[#0078D4] dark:accent-[#50B0F0]"
                        />
                        <span>{opt.name}</span>
                      </label>
                      <p className="mt-1 pl-6 text-xs text-[#64748B] dark:text-slate-400">
                        {opt.includedFormats}
                      </p>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-[11px] uppercase text-[#64748B] dark:text-slate-400">
                        Price ({beatCurrency})
                      </label>
                      <input
                        type="number"
                        min={1}
                        step="0.01"
                        value={(opt.priceCents / 100).toFixed(2)}
                        onChange={(e) => {
                          const cents = Math.max(100, Math.round(Number(e.target.value || 1) * 100));
                          const next = [...licenceOptions];
                          next[idx] = { ...opt, priceCents: cents };
                          setLicenceOptions(next);
                        }}
                        className="w-full rounded-xl border border-slate-900/10 bg-white px-3 py-2 text-sm tabular-nums text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#252525] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <label className="mb-1 block text-[11px] uppercase text-[#64748B] dark:text-slate-400">
                        Usage Terms Summary
                      </label>
                      <input
                        type="text"
                        value={opt.usageTerms}
                        onChange={(e) => {
                          const next = [...licenceOptions];
                          next[idx] = { ...opt, usageTerms: e.target.value };
                          setLicenceOptions(next);
                        }}
                        className="w-full rounded-xl border border-slate-900/10 bg-white px-3 py-2 text-xs text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#252525] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-3 border-t border-slate-900/10 pt-6 dark:border-white/10">
              <button
                type="button"
                disabled={savingBeat || Boolean(uploadingField)}
                onClick={() => void handleSaveBeat('draft')}
                className="min-h-[46px] rounded-xl border border-slate-900/15 bg-white px-6 py-2.5 text-sm font-semibold text-[#1A1A1A] transition hover:border-[#0078D4] disabled:opacity-50 dark:border-white/15 dark:bg-[#252525] dark:text-[#F5F5F5] dark:hover:border-[#50B0F0]"
              >
                Save as Draft
              </button>
              <button
                type="button"
                disabled={savingBeat || Boolean(uploadingField)}
                onClick={() => void handleSaveBeat('submit')}
                className="fluent-btn-primary min-h-[46px] rounded-xl px-6 py-2.5 text-sm font-semibold disabled:opacity-50"
              >
                {savingBeat
                  ? 'Saving Beat...'
                  : editingProductId
                    ? 'Save & Publish / Update'
                    : 'Submit for Moderation & Publish'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB: ORDERS & DOWNLOADS */}
      {activeTab === 'orders' && (
        <div className="mt-8 space-y-6">
          <div className="fluent-card rounded-2xl p-6">
            <h2 className="font-display text-base font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
              Order History &amp; Buyer Licences
            </h2>
            {myOrderItems.length === 0 ? (
              <p className="mt-3 text-xs text-[#64748B] dark:text-slate-400">
                No orders recorded yet.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-900/10 text-[#64748B] dark:border-white/10 dark:text-slate-400">
                    <tr>
                      <th className="py-2.5 pr-4">Order Ref</th>
                      <th className="py-2.5 pr-4">Beat</th>
                      <th className="py-2.5 pr-4">Licence</th>
                      <th className="py-2.5 pr-4">Customer</th>
                      <th className="py-2.5 pr-4">Price</th>
                      <th className="py-2.5 pr-4">Downloads</th>
                      <th className="py-2.5 text-right">Net Earned</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/10 dark:divide-white/10">
                    {myOrderItems.map((item) => {
                      const dl = myDownloads.find((d) => d.orderItemId === item.id);
                      return (
                        <tr key={item.id}>
                          <td className="py-2.5 pr-4 font-mono">{item.orderNumber}</td>
                          <td className="py-2.5 pr-4 font-semibold text-[#1A1A1A] dark:text-[#F5F5F5]">
                            {item.productTitle}
                          </td>
                          <td className="py-2.5 pr-4">{item.licenceName}</td>
                          <td className="py-2.5 pr-4">{item.buyerDisplayName}</td>
                          <td className="py-2.5 pr-4 tabular-nums">
                            {formatMoney(item.priceCents, item.currency)}
                          </td>
                          <td className="py-2.5 pr-4 tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <Download className="h-3 w-3" />
                              {dl?.downloadCount || 0}
                            </span>
                          </td>
                          <td className="py-2.5 text-right font-bold tabular-nums text-[#0078D4] dark:text-[#50B0F0]">
                            {formatMoney(item.producerNetCents, item.currency)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: PAYOUTS & COMMISSION */}
      {activeTab === 'payouts' && (
        <div className="mt-8 space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="fluent-card rounded-2xl p-5">
              <p className="text-xs uppercase text-[#64748B] dark:text-slate-400">
                Platform Commission Retained
              </p>
              <p className="mt-2 font-display text-xl font-bold tabular-nums text-[#1A1A1A] dark:text-[#F5F5F5]">
                {formatMoney(stats.commissionCents, marketplaceSettings.defaultCurrency)}
              </p>
              <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                Active Rate: {marketplaceSettings.commissionRatePercent}%
              </p>
            </div>
            <div className="fluent-card rounded-2xl p-5">
              <p className="text-xs uppercase text-[#64748B] dark:text-slate-400">Total Paid Out</p>
              <p className="mt-2 font-display text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatMoney(stats.paidOutCents, marketplaceSettings.defaultCurrency)}
              </p>
            </div>
            <div className="fluent-card rounded-2xl p-5">
              <p className="text-xs uppercase text-[#64748B] dark:text-slate-400">
                Unsettled Net Balance
              </p>
              <p className="mt-2 font-display text-xl font-bold tabular-nums text-[#0078D4] dark:text-[#50B0F0]">
                {formatMoney(stats.outstandingCents, marketplaceSettings.defaultCurrency)}
              </p>
            </div>
          </div>

          <div className="fluent-card rounded-2xl p-6">
            <div className="flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-[#0078D4] dark:text-[#50B0F0]" />
              <h2 className="font-display text-base font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
                Payout Statements (Manual Admin Settlement)
              </h2>
            </div>
            {myPayouts.length === 0 ? (
              <p className="mt-3 text-xs text-[#64748B] dark:text-slate-400">
                No manual payouts recorded yet. Payouts are settled manually by Kulzbeat Administration until automatic gateway payouts are enabled.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-900/10 text-[#64748B] dark:border-white/10 dark:text-slate-400">
                    <tr>
                      <th className="py-2 pr-4">Reference</th>
                      <th className="py-2 pr-4">Method</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 pr-4">Notes</th>
                      <th className="py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/10 dark:divide-white/10">
                    {myPayouts.map((pay) => (
                      <tr key={pay.id}>
                        <td className="py-2.5 pr-4 font-mono">{pay.reference}</td>
                        <td className="py-2.5 pr-4">{pay.method}</td>
                        <td className="py-2.5 pr-4 uppercase">{pay.status}</td>
                        <td className="py-2.5 pr-4 text-[#64748B] dark:text-slate-400">
                          {pay.notes || '—'}
                        </td>
                        <td className="py-2.5 text-right font-bold tabular-nums">
                          {formatMoney(pay.amountCents, pay.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: STOREFRONT PROFILE */}
      {activeTab === 'storefront' && (
        <form
          onSubmit={handleSaveStorefront}
          className="fluent-card mt-8 space-y-5 rounded-2xl p-6 sm:p-8"
        >
          <div className="flex items-center gap-2 border-b border-slate-900/10 pb-4 dark:border-white/10">
            <Store className="h-5 w-5 text-[#0078D4] dark:text-[#50B0F0]" />
            <h2 className="font-display text-lg font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
              Public Storefront Settings
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                Producer Stage Name *
              </label>
              <input
                type="text"
                required
                value={sfStageName}
                onChange={(e) => setSfStageName(e.target.value)}
                className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                Storefront URL Slug *
              </label>
              <input
                type="text"
                required
                value={sfSlug}
                onChange={(e) => setSfSlug(toSlug(e.target.value))}
                className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2.5 font-mono text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                City
              </label>
              <input
                type="text"
                value={sfCity}
                onChange={(e) => setSfCity(e.target.value)}
                className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                Country
              </label>
              <input
                type="text"
                value={sfCountry}
                onChange={(e) => setSfCountry(e.target.value)}
                className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                Genres (comma separated)
              </label>
              <input
                type="text"
                value={sfGenresText}
                onChange={(e) => setSfGenresText(e.target.value)}
                className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                Profile Avatar Image
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={sfAvatarUrl}
                  onChange={(e) => setSfAvatarUrl(e.target.value)}
                  placeholder="Uploaded URL or image path"
                  className="flex-1 rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3 py-2 text-xs text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                />
                <label className="cursor-pointer rounded-xl border border-slate-900/15 bg-white px-3 py-2 text-xs font-semibold text-[#1A1A1A] transition hover:border-[#0078D4] dark:border-white/15 dark:bg-[#252525] dark:text-[#F5F5F5] dark:hover:border-[#50B0F0]">
                  Upload
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleStorefrontImageUpload(f, 'avatar');
                    }}
                  />
                </label>
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
                Storefront Cover Banner
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={sfBannerUrl}
                  onChange={(e) => setSfBannerUrl(e.target.value)}
                  placeholder="Uploaded URL or image path"
                  className="flex-1 rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3 py-2 text-xs text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                />
                <label className="cursor-pointer rounded-xl border border-slate-900/15 bg-white px-3 py-2 text-xs font-semibold text-[#1A1A1A] transition hover:border-[#0078D4] dark:border-white/15 dark:bg-[#252525] dark:text-[#F5F5F5] dark:hover:border-[#50B0F0]">
                  Upload
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleStorefrontImageUpload(f, 'banner');
                    }}
                  />
                </label>
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
              Website / Social Link
            </label>
            <input
              type="url"
              value={sfWebsite}
              onChange={(e) => setSfWebsite(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase text-[#64748B] dark:text-slate-400">
              Storefront Bio
            </label>
            <textarea
              rows={3}
              maxLength={FIELD_LIMITS.bioMax}
              value={sfBio}
              onChange={(e) => setSfBio(e.target.value)}
              className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
            />
          </div>

          <button
            type="submit"
            disabled={savingStorefront}
            className="fluent-btn-primary min-h-[44px] rounded-xl px-6 py-2.5 text-sm font-semibold disabled:opacity-60"
          >
            {savingStorefront ? 'Saving...' : 'Save Storefront Profile'}
          </button>
        </form>
      )}
    </div>
  );
};
