import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AlertTriangle,
  Award,
  BadgeCheck,
  Check,
  Database,
  DollarSign,
  Disc3,
  Play,
  ShieldAlert,
  ShieldCheck,
  Star,
  Trash2,
  UserCheck,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useMarketplace } from '../../contexts/MarketplaceContext';
import {
  DEFAULT_LICENCE_TEMPLATES,
  DEFAULT_MARKETPLACE_SETTINGS,
  DEFAULT_PRODUCT_CATEGORIES,
} from '../../data/defaults';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import {
  FIELD_LIMITS,
  formatMoney,
  generateSafeDocId,
  sanitizeText,
  toMillisSafe,
  toSlug,
} from '../../lib/validation';
import type {
  MarketplaceCurrency,
  MarketplaceDispute,
  MarketplaceOrder,
  MarketplaceProduct,
  MarketplaceProductStatus,
  MarketplaceSettings,
  PayoutRecord,
  PlatformCommission,
  ProducerApplication,
  ProducerEarning,
  ProducerProfile,
  ProductCategory,
  ProductLicenceTemplate,
  UserProfileRecord,
} from '../../types/kulzbeat';

type MarketSubTab = 'applications' | 'beats' | 'users' | 'orders' | 'payouts';

export const AdminMarketplaceTab: React.FC = () => {
  const { user } = useAuth();
  const { playMarketplaceBeat, refreshMarketplace } = useMarketplace();

  const [subTab, setSubTab] = useState<MarketSubTab>('applications');
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [workingId, setWorkingId] = useState<string | null>(null);
  const [confirmDeleteBeatId, setConfirmDeleteBeatId] = useState<string | null>(null);

  const [applications, setApplications] = useState<ProducerApplication[]>([]);
  const [producers, setProducers] = useState<ProducerProfile[]>([]);
  const [users, setUsers] = useState<UserProfileRecord[]>([]);
  const [beats, setBeats] = useState<MarketplaceProduct[]>([]);
  const [orders, setOrders] = useState<MarketplaceOrder[]>([]);
  const [commissions, setCommissions] = useState<PlatformCommission[]>([]);
  const [earnings, setEarnings] = useState<ProducerEarning[]>([]);
  const [payouts, setPayouts] = useState<PayoutRecord[]>([]);
  const [disputes, setDisputes] = useState<MarketplaceDispute[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [licences, setLicences] = useState<ProductLicenceTemplate[]>([]);
  const [mktSettings, setMktSettings] = useState<MarketplaceSettings>(DEFAULT_MARKETPLACE_SETTINGS);

  // Inline note drafts
  const [appNotesDraft, setAppNotesDraft] = useState<Record<string, string>>({});
  const [beatNotesDraft, setBeatNotesDraft] = useState<Record<string, string>>({});
  const [disputeNotesDraft, setDisputeNotesDraft] = useState<Record<string, string>>({});
  const [beatFilter, setBeatFilter] = useState<'all' | MarketplaceProductStatus>('all');
  const [appFilter, setAppFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');

  // Manual payout form
  const [payoutProducerUid, setPayoutProducerUid] = useState('');
  const [payoutAmountDollars, setPayoutAmountDollars] = useState('50.00');
  const [payoutCurrency, setPayoutCurrency] = useState<MarketplaceCurrency>('USD');
  const [payoutMethod, setPayoutMethod] = useState('Bank Transfer');
  const [payoutRef, setPayoutRef] = useState('');
  const [payoutNotes, setPayoutNotes] = useState('');

  // Quick category form
  const [newCatName, setNewCatName] = useState('');
  const [newCatKind, setNewCatKind] = useState<'genre' | 'mood' | 'collection'>('genre');

  const loadMarketplaceAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [
        appSnap,
        profSnap,
        userSnap,
        beatSnap,
        ordSnap,
        commSnap,
        earnSnap,
        paySnap,
        dispSnap,
        catSnap,
        licSnap,
        setSnap,
      ] = await Promise.all([
        getDocs(query(collection(db, 'producerApplications'), limit(100))),
        getDocs(query(collection(db, 'producerProfiles'), limit(120))),
        getDocs(query(collection(db, 'users'), limit(150))),
        getDocs(query(collection(db, 'marketplaceProducts'), limit(150))),
        getDocs(query(collection(db, 'orders'), limit(120))),
        getDocs(query(collection(db, 'platformCommissions'), limit(200))),
        getDocs(query(collection(db, 'producerEarnings'), limit(200))),
        getDocs(query(collection(db, 'payoutRecords'), limit(120))),
        getDocs(query(collection(db, 'disputes'), limit(100))),
        getDocs(query(collection(db, 'productCategories'), limit(60))),
        getDocs(query(collection(db, 'productLicences'), limit(30))),
        getDoc(doc(db, 'siteContent', 'marketplaceSettings')),
      ]);

      setApplications(
        appSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ProducerApplication, 'id'>) }))
          .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt)),
      );
      setProducers(
        profSnap.docs
          .map((d) => ({
            producerUid: d.id,
            ...(d.data() as Omit<ProducerProfile, 'producerUid'>),
          }))
          .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt)),
      );
      setUsers(
        userSnap.docs
          .map((d) => ({ uid: d.id, ...(d.data() as Omit<UserProfileRecord, 'uid'>) }))
          .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt)),
      );
      setBeats(
        beatSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MarketplaceProduct, 'id'>) }))
          .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt)),
      );
      setOrders(
        ordSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MarketplaceOrder, 'id'>) }))
          .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt)),
      );
      setCommissions(
        commSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PlatformCommission, 'id'>),
        })),
      );
      setEarnings(
        earnSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ProducerEarning, 'id'>),
        })),
      );
      setPayouts(
        paySnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<PayoutRecord, 'id'>) }))
          .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt)),
      );
      setDisputes(
        dispSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MarketplaceDispute, 'id'>) }))
          .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt)),
      );
      setCategories(
        catSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ProductCategory, 'id'>) }))
          .sort((a, b) => a.order - b.order),
      );
      setLicences(
        licSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ProductLicenceTemplate, 'id'>) }))
          .sort((a, b) => a.order - b.order),
      );
      if (setSnap.exists()) {
        setMktSettings({
          ...DEFAULT_MARKETPLACE_SETTINGS,
          ...(setSnap.data() as Partial<MarketplaceSettings>),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'admin/marketplace');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMarketplaceAdminData();
  }, [loadMarketplaceAdminData]);

  const sendNotification = async (
    recipientUid: string,
    title: string,
    body: string,
    link?: string,
  ) => {
    if (!recipientUid) return;
    const notifId = generateSafeDocId('ntf');
    await setDoc(doc(db, 'notifications', notifId), {
      recipientUid,
      title: sanitizeText(title, 140),
      body: sanitizeText(body, 500),
      ...(link ? { link: sanitizeText(link, 200) } : {}),
      isRead: false,
      createdAt: serverTimestamp(),
    });
  };

  // --- PRODUCER APPLICATION HANDLERS ---
  const handleProducerApplicationDecision = async (
    app: ProducerApplication,
    decision: 'approved' | 'rejected',
  ) => {
    if (!user) return;
    setWorkingId(app.id);
    setStatusMessage(null);
    const notes = sanitizeText(
      appNotesDraft[app.id] ?? app.reviewNotes ?? (decision === 'approved' ? 'Approved by Kulzbeat Admin.' : 'Not approved at this time.'),
      1000,
    );

    try {
      await updateDoc(doc(db, 'producerApplications', app.id), {
        status: decision,
        reviewNotes: notes,
        reviewedBy: user.uid,
        updatedAt: serverTimestamp(),
      });

      const profRef = doc(db, 'producerProfiles', app.applicantUid);
      const profSnap = await getDoc(profRef);
      const baseSlug = toSlug(app.stageName) || `producer-${app.applicantUid.slice(0, 6)}`;

      if (profSnap.exists()) {
        await updateDoc(profRef, {
          status: decision,
          verifiedBadge: decision === 'approved',
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(profRef, {
          producerUid: app.applicantUid,
          stageName: sanitizeText(app.stageName, 100),
          slug: baseSlug,
          bio: sanitizeText(app.bio, 1200),
          genres: app.primaryGenres
            .split(',')
            .map((g) => sanitizeText(g, 40))
            .filter(Boolean)
            .slice(0, 10),
          status: decision,
          isFeatured: false,
          verifiedBadge: decision === 'approved',
          totalSalesCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const userRef = doc(db, 'users', app.applicantUid);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        const existingData = userSnap.data() as UserProfileRecord;
        const isStaff =
          existingData.role === 'super_admin' ||
          existingData.role === 'admin' ||
          existingData.role === 'studio_manager';
        const nextRoles =
          decision === 'approved'
            ? Array.from(new Set([...(existingData.roles || ['artist']), 'artist', 'producer']))
            : (existingData.roles || ['artist']).filter((r) => r !== 'producer');
        await updateDoc(userRef, {
          role: isStaff ? existingData.role : decision === 'approved' ? 'producer' : 'artist',
          roles: nextRoles.length > 0 ? nextRoles : ['artist'],
          producerStatus: decision,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(userRef, {
          uid: app.applicantUid,
          displayName: sanitizeText(app.stageName, 120),
          role: decision === 'approved' ? 'producer' : 'artist',
          roles: decision === 'approved' ? ['artist', 'producer'] : ['artist'],
          requestedAccountType: 'producer',
          producerStatus: decision,
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await sendNotification(
        app.applicantUid,
        decision === 'approved' ? 'Producer Storefront Approved' : 'Producer Application Update',
        decision === 'approved'
          ? 'Your Kulzbeat Producer storefront is now live! Head to the Producer Dashboard to upload and publish your beats.'
          : `Your producer application was not approved: ${notes}`,
        '/producer',
      );

      await Promise.all([loadMarketplaceAdminData(), refreshMarketplace()]);
      setStatusMessage(`Application for "${app.stageName}" marked ${decision}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `producerApplications/${app.id}`);
    } finally {
      setWorkingId(null);
    }
  };

  // --- BEAT MODERATION HANDLERS ---
  const handleBeatModeration = async (
    beat: MarketplaceProduct,
    nextStatus: MarketplaceProductStatus,
    nextPublished: boolean,
  ) => {
    setWorkingId(beat.id);
    setStatusMessage(null);
    const modNotes = sanitizeText(
      beatNotesDraft[beat.id] ?? beat.moderationNotes ?? '',
      1000,
    );
    try {
      await updateDoc(doc(db, 'marketplaceProducts', beat.id), {
        status: nextStatus,
        isPublished: nextPublished,
        moderationNotes: modNotes,
        updatedAt: serverTimestamp(),
      });

      if (nextStatus === 'approved' || nextStatus === 'rejected' || nextStatus === 'suspended') {
        await sendNotification(
          beat.producerUid,
          nextStatus === 'approved'
            ? `Beat Approved: ${beat.title}`
            : `Beat Moderation Notice: ${beat.title}`,
          nextStatus === 'approved'
            ? `"${beat.title}" is now published live on the Kulzbeat Track Market.`
            : `"${beat.title}" status updated to ${nextStatus}.${modNotes ? ` Note: ${modNotes}` : ''}`,
          '/producer',
        );
      }

      await Promise.all([loadMarketplaceAdminData(), refreshMarketplace()]);
      setStatusMessage(`Beat "${beat.title}" updated to ${nextStatus}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `marketplaceProducts/${beat.id}`);
    } finally {
      setWorkingId(null);
    }
  };

  const handleToggleBeatFeatured = async (beat: MarketplaceProduct) => {
    setWorkingId(beat.id);
    try {
      await updateDoc(doc(db, 'marketplaceProducts', beat.id), {
        isFeatured: !beat.isFeatured,
        updatedAt: serverTimestamp(),
      });
      await Promise.all([loadMarketplaceAdminData(), refreshMarketplace()]);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `marketplaceProducts/${beat.id}`);
    } finally {
      setWorkingId(null);
    }
  };

  const handleDeleteBeat = async (beatId: string) => {
    setWorkingId(beatId);
    try {
      await deleteDoc(doc(db, 'marketplaceProducts', beatId));
      setConfirmDeleteBeatId(null);
      await Promise.all([loadMarketplaceAdminData(), refreshMarketplace()]);
      setStatusMessage('Beat deleted from marketplace.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `marketplaceProducts/${beatId}`);
    } finally {
      setWorkingId(null);
    }
  };

  // --- USER & PRODUCER ACCOUNT HANDLERS ---
  const handleToggleUserStatus = async (u: UserProfileRecord) => {
    setWorkingId(u.uid);
    const nextStatus = u.status === 'suspended' ? 'active' : 'suspended';
    try {
      await updateDoc(doc(db, 'users', u.uid), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      const profRef = doc(db, 'producerProfiles', u.uid);
      const profSnap = await getDoc(profRef);
      if (profSnap.exists()) {
        await updateDoc(profRef, {
          status: nextStatus === 'suspended' ? 'suspended' : 'approved',
          updatedAt: serverTimestamp(),
        });
      }
      await Promise.all([loadMarketplaceAdminData(), refreshMarketplace()]);
      setStatusMessage(`Account "${u.displayName}" set to ${nextStatus}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${u.uid}`);
    } finally {
      setWorkingId(null);
    }
  };

  const handleGrantOrRevokeProducer = async (u: UserProfileRecord, grant: boolean) => {
    setWorkingId(u.uid);
    try {
      const isStaff =
        u.role === 'super_admin' || u.role === 'admin' || u.role === 'studio_manager';
      const nextRoles = grant
        ? Array.from(new Set([...(u.roles || ['artist']), 'artist', 'producer']))
        : (u.roles || ['artist']).filter((r) => r !== 'producer');
      await updateDoc(doc(db, 'users', u.uid), {
        role: isStaff ? u.role : grant ? 'producer' : 'artist',
        roles: nextRoles.length > 0 ? nextRoles : ['artist'],
        producerStatus: grant ? 'approved' : 'suspended',
        updatedAt: serverTimestamp(),
      });

      const profRef = doc(db, 'producerProfiles', u.uid);
      const profSnap = await getDoc(profRef);
      if (profSnap.exists()) {
        await updateDoc(profRef, {
          status: grant ? 'approved' : 'suspended',
          verifiedBadge: grant,
          updatedAt: serverTimestamp(),
        });
      } else if (grant) {
        await setDoc(profRef, {
          producerUid: u.uid,
          stageName: sanitizeText(u.displayName, 100) || 'Producer',
          slug: toSlug(u.displayName) || `producer-${u.uid.slice(0, 6)}`,
          bio: 'Approved Kulzbeat Track Market producer.',
          genres: ['Afrobeat'],
          status: 'approved',
          isFeatured: false,
          verifiedBadge: true,
          totalSalesCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await Promise.all([loadMarketplaceAdminData(), refreshMarketplace()]);
      setStatusMessage(
        grant
          ? `Granted Producer permissions to "${u.displayName}".`
          : `Revoked Producer permissions for "${u.displayName}".`,
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${u.uid}`);
    } finally {
      setWorkingId(null);
    }
  };

  const handleToggleProducerFlag = async (
    prof: ProducerProfile,
    field: 'isFeatured' | 'verifiedBadge',
  ) => {
    setWorkingId(prof.producerUid);
    try {
      await updateDoc(doc(db, 'producerProfiles', prof.producerUid), {
        [field]: !prof[field],
        updatedAt: serverTimestamp(),
      });
      await Promise.all([loadMarketplaceAdminData(), refreshMarketplace()]);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `producerProfiles/${prof.producerUid}`);
    } finally {
      setWorkingId(null);
    }
  };

  // --- DISPUTE & REFUND HANDLERS ---
  const handleDisputeDecision = async (
    dispute: MarketplaceDispute,
    nextStatus: MarketplaceDispute['status'],
  ) => {
    setWorkingId(dispute.id);
    setStatusMessage(null);
    const notes = sanitizeText(
      disputeNotesDraft[dispute.id] ?? dispute.resolutionNotes ?? `Marked ${nextStatus} by Kulzbeat Admin.`,
      1500,
    );
    try {
      await updateDoc(doc(db, 'disputes', dispute.id), {
        status: nextStatus,
        resolutionNotes: notes,
        updatedAt: serverTimestamp(),
      });

      if (nextStatus === 'refunded') {
        const batch = writeBatch(db);
        const ordRef = doc(db, 'orders', dispute.orderId);
        const ordSnap = await getDoc(ordRef);
        if (ordSnap.exists()) {
          batch.update(ordRef, { paymentStatus: 'refunded', updatedAt: serverTimestamp() });
        }

        const [itemSnap, commSnap, earnSnap, dlSnap] = await Promise.all([
          getDocs(query(collection(db, 'orderItems'), where('orderId', '==', dispute.orderId))),
          getDocs(
            query(collection(db, 'platformCommissions'), where('orderId', '==', dispute.orderId)),
          ),
          getDocs(
            query(collection(db, 'producerEarnings'), where('orderId', '==', dispute.orderId)),
          ),
          getDocs(query(collection(db, 'downloads'), where('orderId', '==', dispute.orderId))),
        ]);

        itemSnap.docs.forEach((d) => batch.update(d.ref, { status: 'refunded' }));
        commSnap.docs.forEach((d) => batch.update(d.ref, { status: 'refunded' }));
        earnSnap.docs.forEach((d) => batch.update(d.ref, { payoutStatus: 'refunded' }));
        dlSnap.docs.forEach((d) =>
          batch.update(d.ref, { revoked: true, updatedAt: serverTimestamp() }),
        );
        await batch.commit();

        await sendNotification(
          dispute.buyerUid,
          `Refund Processed — Order ${dispute.orderNumber}`,
          `Your dispute has been resolved with a refund. Download licences on that order have been revoked. ${notes}`,
          '/artist',
        );
      }

      await loadMarketplaceAdminData();
      setStatusMessage(`Dispute ${dispute.orderNumber} updated to ${nextStatus}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `disputes/${dispute.id}`);
    } finally {
      setWorkingId(null);
    }
  };

  // --- SETTINGS, PAYOUTS & TAXONOMY HANDLERS ---
  const saveMarketplaceSettings = async () => {
    setWorkingId('mkt-settings');
    setStatusMessage(null);
    try {
      await setDoc(doc(db, 'siteContent', 'marketplaceSettings'), {
        docType: 'marketplaceSettings',
        commissionRatePercent: Math.min(90, Math.max(0, Number(mktSettings.commissionRatePercent) || 20)),
        defaultCurrency: mktSettings.defaultCurrency,
        maxPreviewSizeMb: Math.min(200, Math.max(1, Number(mktSettings.maxPreviewSizeMb) || 25)),
        maxMasterSizeMb: Math.min(2048, Math.max(1, Number(mktSettings.maxMasterSizeMb) || 250)),
        maxArtworkSizeMb: Math.min(50, Math.max(1, Number(mktSettings.maxArtworkSizeMb) || 10)),
        autoPayoutsEnabled: Boolean(mktSettings.autoPayoutsEnabled),
        updatedAt: serverTimestamp(),
      });
      await refreshMarketplace();
      setStatusMessage('Marketplace commission and upload limits saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'siteContent/marketplaceSettings');
    } finally {
      setWorkingId(null);
    }
  };

  const handleRecordPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !payoutProducerUid) return;
    const amountCents = Math.round(Number(payoutAmountDollars) * 100);
    if (!Number.isFinite(amountCents) || amountCents < 100) {
      setStatusMessage('Payout amount must be at least $1.00 (100 cents).');
      return;
    }
    const targetProducer = producers.find((p) => p.producerUid === payoutProducerUid);
    setWorkingId('record-payout');
    try {
      const payoutId = generateSafeDocId('pay');
      await setDoc(doc(db, 'payoutRecords', payoutId), {
        producerUid: payoutProducerUid,
        producerName: sanitizeText(targetProducer?.stageName || 'Producer', 100),
        amountCents,
        currency: payoutCurrency,
        reference: sanitizeText(payoutRef || `PAY-${Date.now().toString(36).toUpperCase()}`, 120),
        method: sanitizeText(payoutMethod || 'Bank Transfer', 80),
        status: 'completed',
        notes: sanitizeText(payoutNotes, 500),
        recordedBy: user.uid,
        createdAt: serverTimestamp(),
      });

      // Mark open earnings for this producer as paid_out when balance settled
      const openEarnings = earnings.filter(
        (er) =>
          er.producerUid === payoutProducerUid &&
          (er.payoutStatus === 'held_pending_settlement' || er.payoutStatus === 'available'),
      );
      if (openEarnings.length > 0) {
        const batch = writeBatch(db);
        openEarnings.slice(0, 40).forEach((er) => {
          batch.update(doc(db, 'producerEarnings', er.id), { payoutStatus: 'paid_out' });
        });
        await batch.commit();
      }

      await sendNotification(
        payoutProducerUid,
        'Payout Recorded',
        `Kulzbeat recorded a payout of ${formatMoney(amountCents, payoutCurrency)} via ${payoutMethod}.`,
        '/producer',
      );

      setPayoutRef('');
      setPayoutNotes('');
      await loadMarketplaceAdminData();
      setStatusMessage('Manual producer payout recorded.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'payoutRecords');
    } finally {
      setWorkingId(null);
    }
  };

  const handleSeedMarketplaceDefaults = async () => {
    setWorkingId('seed-mkt');
    setStatusMessage(null);
    try {
      await Promise.all([
        ...DEFAULT_PRODUCT_CATEGORIES.map((cat) =>
          setDoc(doc(db, 'productCategories', cat.id), {
            name: cat.name,
            slug: cat.slug,
            kind: cat.kind,
            description: cat.description,
            order: cat.order,
            isActive: cat.isActive,
            updatedAt: serverTimestamp(),
          }),
        ),
        ...DEFAULT_LICENCE_TEMPLATES.map((lic) =>
          setDoc(doc(db, 'productLicences', lic.id), {
            name: lic.name,
            slug: lic.slug,
            defaultPriceCents: lic.defaultPriceCents,
            currency: lic.currency,
            isExclusive: lic.isExclusive,
            includedFormats: lic.includedFormats,
            streamLimit: lic.streamLimit,
            distributionLimit: lic.distributionLimit,
            usageTerms: lic.usageTerms,
            isActive: lic.isActive,
            order: lic.order,
            updatedAt: serverTimestamp(),
          }),
        ),
        setDoc(doc(db, 'siteContent', 'marketplaceSettings'), {
          ...DEFAULT_MARKETPLACE_SETTINGS,
          updatedAt: serverTimestamp(),
        }),
      ]);
      await Promise.all([loadMarketplaceAdminData(), refreshMarketplace()]);
      setStatusMessage('Synced default marketplace categories, 5 licence templates, and settings.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'marketplace/seed');
    } finally {
      setWorkingId(null);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeText(newCatName, 80);
    if (!cleanName) return;
    const slug = toSlug(cleanName) || 'category';
    const catId = `mcat-${slug}-${Date.now().toString(36)}`.slice(0, 80);
    setWorkingId('add-cat');
    try {
      await setDoc(doc(db, 'productCategories', catId), {
        name: cleanName,
        slug,
        kind: newCatKind,
        description: `${cleanName} marketplace ${newCatKind} collection.`,
        order: categories.length + 1,
        isActive: true,
        updatedAt: serverTimestamp(),
      });
      setNewCatName('');
      await Promise.all([loadMarketplaceAdminData(), refreshMarketplace()]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `productCategories/${catId}`);
    } finally {
      setWorkingId(null);
    }
  };

  // --- COMPUTED METRICS ---
  const pendingApplications = applications.filter((a) => a.status === 'pending');
  const pendingBeats = beats.filter((b) => b.status === 'pending_review');
  const openDisputes = disputes.filter((d) => d.status === 'open' || d.status === 'under_review');

  const producerBalances = useMemo(() => {
    const map: Record<
      string,
      { producerUid: string; stageName: string; grossCents: number; netCents: number; paidCents: number }
    > = {};
    for (const p of producers) {
      map[p.producerUid] = {
        producerUid: p.producerUid,
        stageName: p.stageName,
        grossCents: 0,
        netCents: 0,
        paidCents: 0,
      };
    }
    for (const er of earnings) {
      if (er.payoutStatus === 'refunded') continue;
      if (!map[er.producerUid]) {
        map[er.producerUid] = {
          producerUid: er.producerUid,
          stageName: er.producerUid,
          grossCents: 0,
          netCents: 0,
          paidCents: 0,
        };
      }
      map[er.producerUid].grossCents += er.grossCents;
      map[er.producerUid].netCents += er.netCents;
    }
    for (const pay of payouts) {
      if (pay.status === 'cancelled') continue;
      if (!map[pay.producerUid]) {
        map[pay.producerUid] = {
          producerUid: pay.producerUid,
          stageName: pay.producerName,
          grossCents: 0,
          netCents: 0,
          paidCents: 0,
        };
      }
      map[pay.producerUid].paidCents += pay.amountCents;
    }
    return Object.values(map);
  }, [producers, earnings, payouts]);

  const totalOrderVolumeCents = orders
    .filter((o) => o.paymentStatus !== 'refunded')
    .reduce((sum, o) => sum + o.subtotalCents, 0);
  const totalCommissionCents = commissions
    .filter((c) => c.status !== 'refunded')
    .reduce((sum, c) => sum + c.commissionCents, 0);

  const filteredApplications = applications.filter((a) =>
    appFilter === 'all' ? true : a.status === appFilter,
  );
  const filteredBeats = beats.filter((b) =>
    beatFilter === 'all' ? true : b.status === beatFilter,
  );

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Pending Producer Apps', value: pendingApplications.length, icon: UserCheck },
          { label: 'Beats Pending Review', value: pendingBeats.length, icon: Disc3 },
          { label: 'Approved Producers', value: producers.filter((p) => p.status === 'approved').length, icon: Users },
          { label: 'Platform Commission', value: formatMoney(totalCommissionCents, 'USD'), icon: DollarSign },
          { label: 'Open Disputes', value: openDisputes.length, icon: AlertTriangle },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="fluent-card rounded-2xl p-4"
            >
              <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-slate-400 mb-1">
                <span>{kpi.label}</span>
                <Icon className="w-3.5 h-3.5 text-[#0078D4] dark:text-[#50B0F0]" />
              </div>
              <p className="font-mono font-bold text-xl tabular-nums text-[#1A1A1A] dark:text-[#F5F5F5]">
                {loading ? '—' : kpi.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Sub-Navigation */}
      <div className="flex flex-wrap gap-2">
        {[
          {
            id: 'applications',
            label: `Producer Applications (${pendingApplications.length} pending)`,
          },
          { id: 'beats', label: `Beat Moderation (${beats.length})` },
          { id: 'users', label: `Users & Producers (${users.length})` },
          { id: 'orders', label: `Orders & Disputes (${orders.length})` },
          { id: 'payouts', label: 'Payouts, Licences & Settings' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setSubTab(t.id as MarketSubTab);
              setStatusMessage(null);
            }}
            className={`px-4 py-2 rounded-xl text-xs font-semibold min-h-[40px] transition-colors ${
              subTab === t.id
                ? 'fluent-btn-primary'
                : 'fluent-card text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4] dark:hover:border-[#50B0F0]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {statusMessage && (
        <div className="rounded-xl border border-[#0078D4]/30 bg-[#0078D4]/10 px-4 py-3 text-xs font-medium text-[#0F6CBD] dark:text-[#50B0F0]">
          {statusMessage}
        </div>
      )}

      {/* 1. PRODUCER APPLICATIONS */}
      {subTab === 'applications' && (
        <div className="fluent-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-xl text-[#1A1A1A] dark:text-[#F5F5F5]">Producer Onboarding Applications</h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Only approved producers can upload and publish beats in the Track Market.
              </p>
            </div>
            <div className="flex gap-1.5">
              {(['all', 'pending', 'approved', 'rejected'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setAppFilter(f)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition ${
                    appFilter === f
                      ? 'fluent-btn-primary font-semibold'
                      : 'bg-[#F3F6FA] dark:bg-[#1C1C1C] text-[#475569] dark:text-slate-300 border border-slate-900/10 dark:border-white/10 hover:border-[#0078D4] dark:hover:border-[#50B0F0]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {filteredApplications.length === 0 ? (
            <p className="text-sm text-[#64748B] dark:text-slate-400 py-6">
              No producer applications match this filter.
            </p>
          ) : (
            <div className="space-y-4">
              {filteredApplications.map((app) => (
                <div
                  key={app.id}
                  className="rounded-2xl border border-slate-900/10 dark:border-white/10 bg-[#F3F6FA]/60 dark:bg-[#1C1C1C]/60 p-5 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display font-bold text-base text-[#1A1A1A] dark:text-[#F5F5F5]">{app.stageName}</h3>
                        <span className="font-mono text-[11px] uppercase px-2 py-0.5 rounded bg-white dark:bg-[#252525] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5]">
                          {app.status}
                        </span>
                      </div>
                      <p className="text-xs text-[#64748B] dark:text-slate-400">
                        {app.applicantEmail} · Genres: {app.primaryGenres}
                        {app.dawSetup ? ` · DAW: ${app.dawSetup}` : ''}
                      </p>
                      {app.portfolioLink && (
                        <a
                          href={app.portfolioLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-[#0078D4] dark:text-[#50B0F0] underline break-all"
                        >
                          {app.portfolioLink}
                        </a>
                      )}
                      <p className="text-xs text-[#475569] dark:text-slate-300 pt-1">
                        {app.bio}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center pt-2 border-t border-slate-900/10 dark:border-white/10">
                    <input
                      type="text"
                      placeholder="Review notes for applicant..."
                      value={appNotesDraft[app.id] ?? app.reviewNotes ?? ''}
                      onChange={(e) =>
                        setAppNotesDraft((prev) => ({ ...prev, [app.id]: e.target.value }))
                      }
                      className="md:col-span-2 px-3 py-2 rounded-xl text-xs bg-white dark:bg-[#252525] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                    />
                    <div className="flex items-center gap-2 justify-end">
                      <button
                        type="button"
                        disabled={workingId === app.id}
                        onClick={() => void handleProducerApplicationDecision(app, 'approved')}
                        className="fluent-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={workingId === app.id}
                        onClick={() => void handleProducerApplicationDecision(app, 'rejected')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-500/40 text-red-500 text-xs font-semibold hover:bg-red-500/10 disabled:opacity-50 transition"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Reject
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. BEAT MODERATION */}
      {subTab === 'beats' && (
        <div className="fluent-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-xl text-[#1A1A1A] dark:text-[#F5F5F5]">Track Market Beat Moderation</h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Review uploaded previews, metadata, and licence tiers before or after publishing.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'pending_review', 'approved', 'draft', 'unpublished', 'rejected', 'suspended'] as const).map(
                (f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setBeatFilter(f)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                      beatFilter === f
                        ? 'fluent-btn-primary font-semibold'
                        : 'bg-[#F3F6FA] dark:bg-[#1C1C1C] text-[#475569] dark:text-slate-300 border border-slate-900/10 dark:border-white/10 hover:border-[#0078D4] dark:hover:border-[#50B0F0]'
                    }`}
                  >
                    {f.replace('_', ' ')}
                  </button>
                ),
              )}
            </div>
          </div>

          {filteredBeats.length === 0 ? (
            <p className="text-sm text-[#64748B] dark:text-slate-400 py-6">
              No beats found in this moderation status.
            </p>
          ) : (
            <div className="space-y-4">
              {filteredBeats.map((beat) => (
                <div
                  key={beat.id}
                  className="rounded-2xl border border-slate-900/10 dark:border-white/10 bg-[#F3F6FA]/60 dark:bg-[#1C1C1C]/60 p-4 space-y-3"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => playMarketplaceBeat(beat, filteredBeats)}
                        aria-label={`Play preview of ${beat.title}`}
                        className="fluent-btn-primary w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                      >
                        <Play className="w-4 h-4 fill-current" />
                      </button>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display font-bold text-sm text-[#1A1A1A] dark:text-[#F5F5F5] truncate">{beat.title}</h3>
                          <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-white dark:bg-[#252525] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5]">
                            {beat.status.replace('_', ' ')}
                          </span>
                          {beat.isFeatured && (
                            <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-[#0078D4]/15 text-[#0078D4] dark:text-[#50B0F0]">
                              Featured
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#64748B] dark:text-slate-400 truncate">
                          By {beat.producerName} · {beat.genre} · {beat.bpm} BPM · {beat.musicalKey} · Base{' '}
                          {formatMoney(beat.basePriceCents, beat.currency)} · Sales: {beat.salesCount}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={workingId === beat.id}
                        onClick={() => void handleBeatModeration(beat, 'approved', true)}
                        className="fluent-btn-primary px-3 py-1.5 rounded-lg text-xs font-semibold"
                      >
                        Approve & Publish
                      </button>
                      <button
                        type="button"
                        disabled={workingId === beat.id}
                        onClick={() => void handleBeatModeration(beat, 'unpublished', false)}
                        className="px-3 py-1.5 rounded-lg border border-slate-900/15 dark:border-white/15 bg-white dark:bg-[#252525] text-xs font-semibold text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4] dark:hover:border-[#50B0F0] transition"
                      >
                        Unpublish
                      </button>
                      <button
                        type="button"
                        disabled={workingId === beat.id}
                        onClick={() => void handleBeatModeration(beat, 'rejected', false)}
                        className="px-3 py-1.5 rounded-lg border border-red-500/40 text-red-500 text-xs font-semibold hover:bg-red-500/10 transition"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={workingId === beat.id}
                        onClick={() => void handleToggleBeatFeatured(beat)}
                        title="Toggle Featured"
                        className={`p-2 rounded-lg border transition ${
                          beat.isFeatured
                            ? 'border-[#0078D4] dark:border-[#50B0F0] text-[#0078D4] dark:text-[#50B0F0] bg-[#0078D4]/10 dark:bg-[#50B0F0]/10'
                            : 'border-slate-900/15 dark:border-white/15 bg-white dark:bg-[#252525] text-[#64748B] dark:text-slate-400 hover:border-[#0078D4] dark:hover:border-[#50B0F0]'
                        }`}
                      >
                        <Star className="w-3.5 h-3.5" />
                      </button>

                      {confirmDeleteBeatId === beat.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleDeleteBeat(beat.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteBeatId(null)}
                            className="px-2 py-1.5 rounded-lg border border-slate-900/15 dark:border-white/15 bg-white dark:bg-[#252525] text-xs text-[#1A1A1A] dark:text-[#F5F5F5]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteBeatId(beat.id)}
                          className="p-2 rounded-lg text-red-500 hover:bg-red-500/10"
                          aria-label={`Delete ${beat.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <input
                    type="text"
                    placeholder="Moderation note (visible to producer on rejection/review)..."
                    value={beatNotesDraft[beat.id] ?? beat.moderationNotes ?? ''}
                    onChange={(e) =>
                      setBeatNotesDraft((prev) => ({ ...prev, [beat.id]: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-[#252525] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. USERS & PRODUCERS */}
      {subTab === 'users' && (
        <div className="space-y-6">
          <div className="fluent-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display font-bold text-xl text-[#1A1A1A] dark:text-[#F5F5F5]">Marketplace Producer Storefronts</h2>
            {producers.length === 0 ? (
              <p className="text-sm text-[#64748B] dark:text-slate-400">No registered producer storefronts yet.</p>
            ) : (
              <div className="divide-y divide-slate-900/10 dark:divide-white/10">
                {producers.map((prof) => (
                  <div
                    key={prof.producerUid}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-[#1A1A1A] dark:text-[#F5F5F5] flex items-center gap-1.5">
                        <span>{prof.stageName}</span>
                        {prof.verifiedBadge && (
                          <BadgeCheck className="w-4 h-4 text-[#0078D4] dark:text-[#50B0F0]" />
                        )}
                      </p>
                      <p className="text-xs text-[#64748B] dark:text-slate-400 font-mono">
                        /producers/{prof.slug} · status: {prof.status} · sales: {prof.totalSalesCount}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={workingId === prof.producerUid}
                        onClick={() => void handleToggleProducerFlag(prof, 'verifiedBadge')}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                          prof.verifiedBadge
                            ? 'border-[#0078D4] dark:border-[#50B0F0] text-[#0078D4] dark:text-[#50B0F0] bg-[#0078D4]/10 dark:bg-[#50B0F0]/10'
                            : 'border-slate-900/15 dark:border-white/15 bg-white dark:bg-[#252525] text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4] dark:hover:border-[#50B0F0]'
                        }`}
                      >
                        <Award className="w-3.5 h-3.5" />
                        {prof.verifiedBadge ? 'Verified' : 'Verify'}
                      </button>
                      <button
                        type="button"
                        disabled={workingId === prof.producerUid}
                        onClick={() => void handleToggleProducerFlag(prof, 'isFeatured')}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                          prof.isFeatured
                            ? 'fluent-btn-primary border-transparent'
                            : 'border-slate-900/15 dark:border-white/15 bg-white dark:bg-[#252525] text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4] dark:hover:border-[#50B0F0]'
                        }`}
                      >
                        <Star className="w-3.5 h-3.5" />
                        {prof.isFeatured ? 'Featured' : 'Feature'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="fluent-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display font-bold text-xl text-[#1A1A1A] dark:text-[#F5F5F5]">Registered User Accounts & Roles</h2>
            {users.length === 0 ? (
              <p className="text-sm text-[#64748B] dark:text-slate-400">No user records found.</p>
            ) : (
              <div className="divide-y divide-slate-900/10 dark:divide-white/10">
                {users.map((u) => {
                  const hasProducer =
                    u.role === 'producer' || Boolean(u.roles?.includes('producer'));
                  return (
                    <div
                      key={u.uid}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-[#1A1A1A] dark:text-[#F5F5F5]">{u.displayName}</p>
                        <p className="text-xs text-[#64748B] dark:text-slate-400 font-mono truncate">
                          UID: {u.uid} · role: {u.role} · roles: {(u.roles || [u.role]).join(', ')} · status:{' '}
                          {u.status}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {hasProducer ? (
                          <button
                            type="button"
                            disabled={workingId === u.uid}
                            onClick={() => void handleGrantOrRevokeProducer(u, false)}
                            className="px-3 py-1.5 rounded-lg border border-slate-900/15 dark:border-white/15 bg-white dark:bg-[#252525] text-xs font-semibold text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4] dark:hover:border-[#50B0F0] transition"
                          >
                            Revoke Producer
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={workingId === u.uid}
                            onClick={() => void handleGrantOrRevokeProducer(u, true)}
                            className="fluent-btn-primary px-3 py-1.5 rounded-lg text-xs font-semibold"
                          >
                            Grant Producer
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={workingId === u.uid}
                          onClick={() => void handleToggleUserStatus(u)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                            u.status === 'suspended'
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                              : 'border border-red-500/40 text-red-500 hover:bg-red-500/10'
                          }`}
                        >
                          {u.status === 'suspended' ? (
                            <>
                              <ShieldCheck className="w-3.5 h-3.5" />
                              Reactivate
                            </>
                          ) : (
                            <>
                              <ShieldAlert className="w-3.5 h-3.5" />
                              Suspend
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. ORDERS, COMMISSIONS & DISPUTES */}
      {subTab === 'orders' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="fluent-card rounded-2xl p-5">
              <span className="text-xs text-[#64748B] dark:text-slate-400">Gross Order Volume</span>
              <p className="font-mono font-bold text-2xl tabular-nums mt-1 text-[#1A1A1A] dark:text-[#F5F5F5]">
                {formatMoney(totalOrderVolumeCents, 'USD')}
              </p>
            </div>
            <div className="fluent-card rounded-2xl p-5">
              <span className="text-xs text-[#64748B] dark:text-slate-400">Kulzbeat Platform Commission</span>
              <p className="font-mono font-bold text-2xl tabular-nums mt-1 text-[#0078D4] dark:text-[#50B0F0]">
                {formatMoney(totalCommissionCents, 'USD')}
              </p>
            </div>
            <div className="fluent-card rounded-2xl p-5">
              <span className="text-xs text-[#64748B] dark:text-slate-400">Verified Orders</span>
              <p className="font-mono font-bold text-2xl tabular-nums mt-1 text-[#1A1A1A] dark:text-[#F5F5F5]">
                {orders.filter((o) => o.paymentStatus === 'verified').length}
              </p>
            </div>
          </div>

          {/* Disputes & Refund Queue */}
          <div className="fluent-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display font-bold text-xl text-[#1A1A1A] dark:text-[#F5F5F5]">Disputes & Refund Requests</h2>
            {disputes.length === 0 ? (
              <p className="text-sm text-[#64748B] dark:text-slate-400">No marketplace disputes filed.</p>
            ) : (
              <div className="space-y-4">
                {disputes.map((disp) => (
                  <div
                    key={disp.id}
                    className="rounded-xl border border-slate-900/10 dark:border-white/10 bg-[#F3F6FA]/60 dark:bg-[#1C1C1C]/60 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-sm text-[#1A1A1A] dark:text-[#F5F5F5]">
                          Order {disp.orderNumber} · {disp.type.replace('_', ' ')}
                        </p>
                        <p className="text-xs text-[#64748B] dark:text-slate-400 font-mono">
                          Buyer: {disp.buyerUid} · Producer: {disp.producerUid} · Status: {disp.status}
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-[#475569] dark:text-slate-300">{disp.reason}</p>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
                      <input
                        type="text"
                        placeholder="Admin resolution notes..."
                        value={disputeNotesDraft[disp.id] ?? disp.resolutionNotes ?? ''}
                        onChange={(e) =>
                          setDisputeNotesDraft((prev) => ({ ...prev, [disp.id]: e.target.value }))
                        }
                        className="md:col-span-2 px-3 py-2 rounded-xl text-xs bg-white dark:bg-[#252525] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                      />
                      <div className="flex flex-wrap gap-2 justify-end">
                        <button
                          type="button"
                          disabled={workingId === disp.id}
                          onClick={() => void handleDisputeDecision(disp, 'resolved')}
                          className="fluent-btn-primary px-3 py-1.5 rounded-lg text-xs font-semibold"
                        >
                          Resolve
                        </button>
                        <button
                          type="button"
                          disabled={workingId === disp.id || disp.status === 'refunded'}
                          onClick={() => void handleDisputeDecision(disp, 'refunded')}
                          className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-700 disabled:opacity-50 transition"
                        >
                          Refund & Revoke
                        </button>
                        <button
                          type="button"
                          disabled={workingId === disp.id}
                          onClick={() => void handleDisputeDecision(disp, 'dismissed')}
                          className="px-3 py-1.5 rounded-lg border border-slate-900/15 dark:border-white/15 bg-white dark:bg-[#252525] text-xs text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4] dark:hover:border-[#50B0F0] transition"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Orders Log */}
          <div className="fluent-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display font-bold text-xl text-[#1A1A1A] dark:text-[#F5F5F5]">Marketplace Orders</h2>
            {orders.length === 0 ? (
              <p className="text-sm text-[#64748B] dark:text-slate-400">No marketplace orders recorded yet.</p>
            ) : (
              <div className="divide-y divide-slate-900/10 dark:divide-white/10">
                {orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-sm text-[#1A1A1A] dark:text-[#F5F5F5]">{ord.orderNumber}</p>
                      <p className="text-[#64748B] dark:text-slate-400">
                        {ord.buyerName} ({ord.buyerEmail}) · {ord.itemCount} item(s) ·{' '}
                        {ord.paymentMethod} ({ord.paymentMode})
                      </p>
                    </div>
                    <div className="text-left sm:text-right font-mono tabular-nums">
                      <p className="font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">{formatMoney(ord.subtotalCents, ord.currency)}</p>
                      <p className="text-[#64748B] dark:text-slate-400">
                        Fee: {formatMoney(ord.platformCommissionCents, ord.currency)} ·{' '}
                        <span className="uppercase">{ord.paymentStatus}</span>
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. PAYOUTS, LICENCES, CATEGORIES & MARKETPLACE SETTINGS */}
      {subTab === 'payouts' && (
        <div className="space-y-6">
          {/* Marketplace Settings & Seed */}
          <div className="fluent-card rounded-2xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-xl text-[#1A1A1A] dark:text-[#F5F5F5]">
                  Marketplace Commission & Upload Limits
                </h2>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  Configure platform commission percentages, default currency, and file size caps.
                </p>
              </div>
              <button
                type="button"
                disabled={workingId === 'seed-mkt'}
                onClick={() => void handleSeedMarketplaceDefaults()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-900/15 dark:border-white/15 bg-white dark:bg-[#252525] text-xs font-semibold text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4] dark:hover:border-[#50B0F0] transition"
              >
                <Database className="w-3.5 h-3.5 text-[#0078D4] dark:text-[#50B0F0]" />
                <span>Sync Default Licences & Categories</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">
                  Platform Commission (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={mktSettings.commissionRatePercent}
                  onChange={(e) =>
                    setMktSettings({
                      ...mktSettings,
                      commissionRatePercent: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl text-sm font-mono bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Default Currency</label>
                <select
                  value={mktSettings.defaultCurrency}
                  onChange={(e) =>
                    setMktSettings({
                      ...mktSettings,
                      defaultCurrency: e.target.value as MarketplaceCurrency,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                >
                  <option value="USD">USD ($)</option>
                  <option value="NGN">NGN (₦)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="EUR">EUR (€)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Max Artwork (MB)</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={mktSettings.maxArtworkSizeMb}
                  onChange={(e) =>
                    setMktSettings({
                      ...mktSettings,
                      maxArtworkSizeMb: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl text-sm font-mono bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Max Preview MP3 (MB)</label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={mktSettings.maxPreviewSizeMb}
                  onChange={(e) =>
                    setMktSettings({
                      ...mktSettings,
                      maxPreviewSizeMb: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl text-sm font-mono bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">
                  Max Master Deliverable (MB)
                </label>
                <input
                  type="number"
                  min={1}
                  max={2048}
                  value={mktSettings.maxMasterSizeMb}
                  onChange={(e) =>
                    setMktSettings({
                      ...mktSettings,
                      maxMasterSizeMb: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl text-sm font-mono bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer text-[#1A1A1A] dark:text-[#F5F5F5]">
                  <input
                    type="checkbox"
                    checked={mktSettings.autoPayoutsEnabled}
                    onChange={(e) =>
                      setMktSettings({
                        ...mktSettings,
                        autoPayoutsEnabled: e.target.checked,
                      })
                    }
                    className="accent-[#0078D4] dark:accent-[#50B0F0]"
                  />
                  <span>Automatic Payouts Enabled</span>
                </label>
              </div>
            </div>

            <button
              type="button"
              disabled={workingId === 'mkt-settings'}
              onClick={() => void saveMarketplaceSettings()}
              className="fluent-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-semibold"
            >
              <Check className="w-4 h-4" />
              <span>Save Marketplace Settings</span>
            </button>
          </div>

          {/* Manual Producer Payouts */}
          <div className="fluent-card rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2">
              <Wallet className="w-5 h-5 text-[#0078D4] dark:text-[#50B0F0]" />
              <h2 className="font-display font-bold text-xl text-[#1A1A1A] dark:text-[#F5F5F5]">
                Producer Balances & Manual Payout Statements
              </h2>
            </div>

            {producerBalances.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {producerBalances.map((bal) => {
                  const payable = Math.max(0, bal.netCents - bal.paidCents);
                  return (
                    <div
                      key={bal.producerUid}
                      className="rounded-xl border border-slate-900/10 dark:border-white/10 bg-[#F3F6FA]/60 dark:bg-[#1C1C1C]/60 p-3.5 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">{bal.stageName}</p>
                        <p className="text-[#64748B] dark:text-slate-400 font-mono">
                          Net Earned: {formatMoney(bal.netCents, 'USD')} · Paid:{' '}
                          {formatMoney(bal.paidCents, 'USD')}
                        </p>
                      </div>
                      <span className="font-mono font-bold text-[#0078D4] dark:text-[#50B0F0]">
                        Due: {formatMoney(payable, 'USD')}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            <form onSubmit={handleRecordPayout} className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <select
                required
                value={payoutProducerUid}
                onChange={(e) => setPayoutProducerUid(e.target.value)}
                className="px-3 py-2 rounded-xl text-xs bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              >
                <option value="">Select Producer...</option>
                {producers.map((p) => (
                  <option key={p.producerUid} value={p.producerUid}>
                    {p.stageName} ({p.producerUid.slice(0, 8)})
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                placeholder="Amount (e.g. 50.00)"
                value={payoutAmountDollars}
                onChange={(e) => setPayoutAmountDollars(e.target.value)}
                className="px-3 py-2 rounded-xl text-xs font-mono bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
              <select
                value={payoutCurrency}
                onChange={(e) => setPayoutCurrency(e.target.value as MarketplaceCurrency)}
                className="px-3 py-2 rounded-xl text-xs bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              >
                <option value="USD">USD</option>
                <option value="NGN">NGN</option>
                <option value="GBP">GBP</option>
                <option value="EUR">EUR</option>
              </select>
              <input
                type="text"
                required
                placeholder="Payout Method (e.g. Bank Transfer, Paystack)"
                value={payoutMethod}
                onChange={(e) => setPayoutMethod(e.target.value)}
                className="px-3 py-2 rounded-xl text-xs bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
              <input
                type="text"
                placeholder="Transfer Reference"
                value={payoutRef}
                onChange={(e) => setPayoutRef(e.target.value)}
                className="px-3 py-2 rounded-xl text-xs font-mono bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
              <input
                type="text"
                maxLength={FIELD_LIMITS.shortDescMax}
                placeholder="Settlement notes (optional)"
                value={payoutNotes}
                onChange={(e) => setPayoutNotes(e.target.value)}
                className="px-3 py-2 rounded-xl text-xs bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
              <button
                type="submit"
                disabled={workingId === 'record-payout'}
                className="fluent-btn-primary sm:col-span-3 justify-self-start px-5 py-2.5 rounded-xl text-xs font-semibold"
              >
                Record Manual Payout
              </button>
            </form>

            {payouts.length > 0 && (
              <div className="divide-y divide-slate-900/10 dark:divide-white/10 pt-2">
                {payouts.slice(0, 10).map((pay) => (
                  <div key={pay.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-[#1A1A1A] dark:text-[#F5F5F5]">{pay.producerName}</p>
                      <p className="text-[#64748B] dark:text-slate-400 font-mono">
                        {pay.reference} · {pay.method}
                      </p>
                    </div>
                    <span className="font-mono font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
                      {formatMoney(pay.amountCents, pay.currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Categories & Licence Templates */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="fluent-card rounded-2xl p-6 space-y-4">
              <h3 className="font-display font-bold text-lg text-[#1A1A1A] dark:text-[#F5F5F5]">Marketplace Categories & Moods</h3>
              <form onSubmit={handleAddCategory} className="flex gap-2">
                <input
                  type="text"
                  required
                  placeholder="New category name..."
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl text-xs bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
                <select
                  value={newCatKind}
                  onChange={(e) =>
                    setNewCatKind(e.target.value as 'genre' | 'mood' | 'collection')
                  }
                  className="px-2.5 py-2 rounded-xl text-xs bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                >
                  <option value="genre">Genre</option>
                  <option value="mood">Mood</option>
                  <option value="collection">Collection</option>
                </select>
                <button
                  type="submit"
                  className="fluent-btn-primary px-3 py-2 rounded-xl text-xs font-semibold"
                >
                  Add
                </button>
              </form>
              <div className="divide-y divide-slate-900/10 dark:divide-white/10 text-xs">
                {categories.map((cat) => (
                  <div key={cat.id} className="py-2 flex items-center justify-between">
                    <span className="text-[#1A1A1A] dark:text-[#F5F5F5]">
                      <strong>{cat.name}</strong> <span className="text-[#64748B] dark:text-slate-400">({cat.kind})</span>
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await updateDoc(doc(db, 'productCategories', cat.id), {
                          isActive: !cat.isActive,
                          updatedAt: serverTimestamp(),
                        });
                        await Promise.all([loadMarketplaceAdminData(), refreshMarketplace()]);
                      }}
                      className="text-xs underline text-[#0078D4] dark:text-[#50B0F0]"
                    >
                      {cat.isActive ? 'Active' : 'Hidden'}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="fluent-card rounded-2xl p-6 space-y-4">
              <h3 className="font-display font-bold text-lg text-[#1A1A1A] dark:text-[#F5F5F5]">Licence Tier Templates</h3>
              <div className="divide-y divide-slate-900/10 dark:divide-white/10 text-xs">
                {licences.map((lic) => (
                  <div key={lic.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
                        {lic.name} — {formatMoney(lic.defaultPriceCents, lic.currency)}
                      </p>
                      <p className="text-[#64748B] dark:text-slate-400">
                        {lic.includedFormats} · {lic.streamLimit}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await updateDoc(doc(db, 'productLicences', lic.id), {
                          isActive: !lic.isActive,
                          updatedAt: serverTimestamp(),
                        });
                        await Promise.all([loadMarketplaceAdminData(), refreshMarketplace()]);
                      }}
                      className="text-xs underline text-[#0078D4] dark:text-[#50B0F0]"
                    >
                      {lic.isActive ? 'Active' : 'Disabled'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
