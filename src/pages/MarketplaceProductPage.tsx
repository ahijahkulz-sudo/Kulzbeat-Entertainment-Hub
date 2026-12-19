import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Heart,
  Lock,
  Pause,
  Play,
  ShieldCheck,
  ShoppingBag,
  Star,
  UserPlus,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { MarketplaceBeatCard } from '../components/MarketplaceBeatCard';
import { useAudioPlayer } from '../contexts/AudioPlayerContext';
import { useAuth } from '../contexts/AuthContext';
import { useMarketplace } from '../contexts/MarketplaceContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { FIELD_LIMITS, formatMoney, generateSafeDocId, sanitizeText } from '../lib/validation';
import type {
  MarketplaceLicenceOption,
  MarketplaceProduct,
  ProductReview,
} from '../types/kulzbeat';

export const MarketplaceProductPage: React.FC = () => {
  const { productId } = useParams<{ productId: string }>();
  const navigate = useNavigate();
  const { user, isEmailVerified } = useAuth();
  const { currentTrack, isPlaying } = useAudioPlayer();
  const {
    products,
    producers,
    cartItems,
    favouriteProductIds,
    followedProducerIds,
    followerCounts,
    addToCart,
    toggleFavourite,
    toggleFollowProducer,
    playMarketplaceBeat,
  } = useMarketplace();

  const [fetchedProduct, setFetchedProduct] = useState<MarketplaceProduct | null>(null);
  const [loadingProduct, setLoadingProduct] = useState(true);
  const [selectedLicenceId, setSelectedLicenceId] = useState<string>('');
  const [addedBanner, setAddedBanner] = useState<string | null>(null);

  // Reviews
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);

  const contextMatch = useMemo(
    () => products.find((p) => p.id === productId) || null,
    [products, productId],
  );

  useEffect(() => {
    let active = true;
    const loadProduct = async () => {
      if (contextMatch) {
        setFetchedProduct(contextMatch);
        setLoadingProduct(false);
        return;
      }
      if (!productId) {
        setLoadingProduct(false);
        return;
      }
      try {
        const snap = await getDoc(doc(db, 'marketplaceProducts', productId));
        if (!active) return;
        if (snap.exists()) {
          setFetchedProduct({
            id: snap.id,
            ...(snap.data() as Omit<MarketplaceProduct, 'id'>),
          });
        } else {
          setFetchedProduct(null);
        }
      } catch {
        if (active) setFetchedProduct(null);
      } finally {
        if (active) setLoadingProduct(false);
      }
    };
    void loadProduct();
    return () => {
      active = false;
    };
  }, [productId, contextMatch]);

  const product = fetchedProduct || contextMatch;

  useEffect(() => {
    if (!product) return;
    const firstEnabled = product.licenceOptions.find(
      (opt) => opt.enabled !== false && !(opt.isExclusive && product.exclusiveSold),
    );
    if (firstEnabled) {
      setSelectedLicenceId(firstEnabled.licenceId);
    }
  }, [product]);

  useEffect(() => {
    if (!productId) return;
    let active = true;
    const loadReviews = async () => {
      try {
        const snap = await getDocs(
          query(
            collection(db, 'reviews'),
            where('productId', '==', productId),
            where('status', '==', 'published'),
            limit(30),
          ),
        );
        if (!active) return;
        setReviews(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProductReview, 'id'>) })),
        );
      } catch {
        // Ignore if offline
      }
    };
    void loadReviews();
    return () => {
      active = false;
    };
  }, [productId]);

  const producerProfile = useMemo(
    () => producers.find((p) => p.producerUid === product?.producerUid) || null,
    [producers, product?.producerUid],
  );

  const relatedBeats = useMemo(() => {
    if (!product) return [];
    return products
      .filter(
        (p) =>
          p.id !== product.id &&
          (p.producerUid === product.producerUid || p.genre === product.genre),
      )
      .slice(0, 4);
  }, [products, product]);

  if (loadingProduct) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-[#64748B] dark:text-slate-400">
        Loading beat details...
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
          Marketplace Beat Not Found
        </h1>
        <p className="mt-2 text-sm text-[#64748B] dark:text-slate-400">
          This beat may have been unpublished or removed by its producer.
        </p>
        <Link
          to="/market"
          className="mt-6 inline-flex min-h-[44px] items-center rounded-xl fluent-btn-primary px-5 py-2.5 text-sm font-semibold"
        >
          Return to Track Market
        </Link>
      </div>
    );
  }

  const selectedLicence: MarketplaceLicenceOption | undefined = product.licenceOptions.find(
    (l) => l.licenceId === selectedLicenceId,
  );
  const isThisPlaying = currentTrack?.id === product.id && isPlaying;
  const isFavourited = favouriteProductIds.has(product.id);
  const isFollowingProducer = followedProducerIds.has(product.producerUid);
  const inCartWithLicence = cartItems.some(
    (c) => c.productId === product.id && c.licenceId === selectedLicence?.licenceId,
  );

  const handleAddToCart = async (goToCheckout: boolean) => {
    if (!selectedLicence) return;
    if (selectedLicence.isExclusive && product.exclusiveSold) return;
    if (product.isSample) {
      setAddedBanner(
        'Note: This is a labelled sample demonstration listing. Live purchases apply to real producer uploads.',
      );
      if (goToCheckout && (!user || !isEmailVerified)) {
        navigate(`/auth?mode=login&next=${encodeURIComponent('/checkout')}`);
        return;
      }
    }
    await addToCart(product, selectedLicence);
    setAddedBanner(`Added "${product.title}" (${selectedLicence.name}) to your cart.`);
    if (goToCheckout) {
      if (!user || !isEmailVerified) {
        navigate(`/auth?mode=login&next=${encodeURIComponent('/checkout')}`);
      } else {
        navigate('/checkout');
      }
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isEmailVerified) {
      navigate(`/auth?mode=login&next=${encodeURIComponent(`/market/${product.id}`)}`);
      return;
    }
    if (comment.trim().length < 3) {
      setReviewNotice('Please write at least a brief review comment.');
      return;
    }
    setSubmittingReview(true);
    setReviewNotice(null);
    const reviewId = generateSafeDocId('rev');
    try {
      // Check if user has a verified purchase of this beat
      const purchaseCheck = await getDocs(
        query(
          collection(db, 'orderItems'),
          where('buyerUid', '==', user.uid),
          where('productId', '==', product.id),
          limit(1),
        ),
      );
      const verifiedPurchase = !purchaseCheck.empty;

      const payload = {
        productId: product.id,
        producerUid: product.producerUid,
        reviewerUid: user.uid,
        reviewerName: sanitizeText(user.displayName || 'Artist', FIELD_LIMITS.nameMax),
        verifiedPurchase,
        rating,
        comment: sanitizeText(comment, 1000),
        status: 'published' as const,
        createdAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'reviews', reviewId), payload);
      setReviews((prev) => [{ id: reviewId, ...payload, createdAt: new Date() }, ...prev]);
      setComment('');
      setReviewNotice('Review posted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `reviews/${reviewId}`);
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <Link
        to="/market"
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-[#64748B] hover:text-[#0078D4] dark:text-slate-400 dark:hover:text-[#50B0F0] transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Track Market
      </Link>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Artwork & Producer Card */}
        <div className="space-y-6 lg:col-span-5">
          <div className="relative aspect-square overflow-hidden rounded-2xl fluent-card bg-[#1C1C1C]">
            {product.artworkUrl ? (
              <img
                src={product.artworkUrl}
                alt={product.title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-sm font-bold tracking-widest text-slate-400">
                KULZBEAT
              </div>
            )}
            <button
              type="button"
              onClick={() => playMarketplaceBeat(product)}
              className="absolute bottom-5 left-5 inline-flex min-h-[48px] items-center gap-2.5 rounded-full fluent-btn-primary px-5 py-3 text-sm font-semibold shadow-xl"
            >
              {isThisPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
              {isThisPlaying ? 'Pause Preview' : 'Play Audio Preview'}
            </button>
          </div>

          <div className="rounded-2xl fluent-card p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
              Produced By
            </p>
            <div className="mt-3 flex items-center justify-between gap-4">
              <Link
                to={`/producers/${product.producerSlug}`}
                className="flex min-w-0 items-center gap-3"
              >
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#1C1C1C]">
                  {producerProfile?.avatarUrl ? (
                    <img
                      src={producerProfile.avatarUrl}
                      alt={product.producerName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs font-bold text-[#50B0F0]">
                      {product.producerName.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-base font-bold text-[#1A1A1A] hover:text-[#0078D4] dark:text-[#F5F5F5] dark:hover:text-[#50B0F0] transition-colors">
                    {product.producerName}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                    {followerCounts[product.producerUid] || 0} Followers · View Storefront
                  </p>
                </div>
              </Link>

              {producerProfile && (
                <button
                  type="button"
                  onClick={() => {
                    if (!user || !isEmailVerified) {
                      navigate(`/auth?mode=login&next=${encodeURIComponent(`/market/${product.id}`)}`);
                      return;
                    }
                    void toggleFollowProducer(producerProfile);
                  }}
                  className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    isFollowingProducer
                      ? 'fluent-btn-primary'
                      : 'border border-slate-900/15 text-[#1A1A1A] hover:border-[#0078D4]/40 dark:border-white/15 dark:text-[#F5F5F5] dark:hover:border-[#50B0F0]/40'
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  {isFollowingProducer ? 'Following' : 'Follow'}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Metadata, Licence Selection & Purchase */}
        <div className="space-y-6 lg:col-span-7">
          <div className="rounded-2xl fluent-card p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-mono font-semibold uppercase tracking-[0.18em] text-[#0078D4] dark:text-[#50B0F0]">
                  {product.category} · {product.genre}
                </p>
                <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#1A1A1A] dark:text-[#F5F5F5]">
                  {product.title}
                </h1>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!user || !isEmailVerified) {
                    navigate(`/auth?mode=login&next=${encodeURIComponent(`/market/${product.id}`)}`);
                    return;
                  }
                  void toggleFavourite(product);
                }}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-900/15 px-3.5 py-2 text-xs font-semibold text-[#1A1A1A] hover:border-[#0078D4]/40 dark:border-white/15 dark:text-[#F5F5F5] dark:hover:border-[#50B0F0]/40 transition-colors"
              >
                <Heart
                  className={`h-4 w-4 ${isFavourited ? 'fill-[#0078D4] text-[#0078D4] dark:fill-[#50B0F0] dark:text-[#50B0F0]' : ''}`}
                />
                {isFavourited ? 'Saved' : 'Save Beat'}
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 border-y border-slate-900/10 py-4 text-sm sm:grid-cols-4 dark:border-white/10">
              <div>
                <span className="block text-xs text-[#64748B] dark:text-slate-400">Tempo</span>
                <span className="font-semibold text-[#1A1A1A] tabular-nums dark:text-[#F5F5F5]">
                  {product.bpm} BPM
                </span>
              </div>
              <div>
                <span className="block text-xs text-[#64748B] dark:text-slate-400">Key</span>
                <span className="font-semibold text-[#1A1A1A] dark:text-[#F5F5F5]">
                  {product.musicalKey}
                </span>
              </div>
              <div>
                <span className="block text-xs text-[#64748B] dark:text-slate-400">Mood</span>
                <span className="font-semibold text-[#1A1A1A] dark:text-[#F5F5F5]">
                  {product.mood}
                </span>
              </div>
              <div>
                <span className="block text-xs text-[#64748B] dark:text-slate-400">Deliverable</span>
                <span className="font-semibold text-[#1A1A1A] dark:text-[#F5F5F5]">
                  {product.masterFormat}
                </span>
              </div>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#475569] dark:text-slate-300">
              {product.description}
            </p>
            {product.instrumentation && (
              <p className="mt-2 text-xs text-[#64748B] dark:text-slate-400">
                <strong>Instrumentation:</strong> {product.instrumentation}
              </p>
            )}

            {/* Licence Selection */}
            <div className="mt-6">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#1A1A1A] dark:text-[#F5F5F5]">
                Select Licence Option
              </h2>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {product.licenceOptions
                  .filter((opt) => opt.enabled !== false)
                  .map((option) => {
                    const unavailable = option.isExclusive && product.exclusiveSold;
                    const isSelected = selectedLicence?.licenceId === option.licenceId;
                    return (
                      <button
                        key={option.licenceId}
                        type="button"
                        disabled={unavailable}
                        onClick={() => setSelectedLicenceId(option.licenceId)}
                        className={`rounded-xl border p-4 text-left transition ${
                          unavailable
                            ? 'cursor-not-allowed border-slate-900/10 bg-[#F3F6FA] opacity-55 dark:border-white/10 dark:bg-[#1C1C1C]'
                            : isSelected
                              ? 'border-[#0078D4] bg-[#0078D4]/8 ring-2 ring-[#0078D4]/30 dark:border-[#50B0F0] dark:bg-[#50B0F0]/12 dark:ring-[#50B0F0]/30'
                              : 'border-slate-900/10 bg-[#F3F6FA] hover:border-[#0078D4]/40 dark:border-white/10 dark:bg-[#1C1C1C] dark:hover:border-[#50B0F0]/40'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
                            {option.name}
                          </span>
                          <span className="text-base font-bold text-[#0078D4] tabular-nums dark:text-[#50B0F0]">
                            {unavailable
                              ? 'Sold'
                              : formatMoney(option.priceCents, option.currency || product.currency)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-[#475569] dark:text-slate-300">
                          {option.includedFormats}
                        </p>
                        <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                          {option.streamLimit}
                        </p>
                      </button>
                    );
                  })}
              </div>
            </div>

            {/* Active Licence Terms Box */}
            {selectedLicence && (
              <div className="mt-5 rounded-xl border border-slate-900/10 bg-[#F3F6FA] p-4 dark:border-white/10 dark:bg-[#1C1C1C]">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#475569] dark:text-slate-300">
                  <span>{selectedLicence.name} Usage Terms</span>
                  <span>{selectedLicence.distributionLimit}</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
                  {selectedLicence.usageTerms}
                </p>
              </div>
            )}

            {addedBanner && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{addedBanner}</span>
              </div>
            )}

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={!selectedLicence || (selectedLicence.isExclusive && product.exclusiveSold)}
                onClick={() => void handleAddToCart(false)}
                className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-900/15 bg-[#F3F6FA] px-5 py-3 text-sm font-semibold text-[#1A1A1A] hover:border-[#0078D4]/40 disabled:opacity-50 dark:border-white/15 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:hover:border-[#50B0F0]/40"
              >
                {inCartWithLicence ? <Check className="h-4 w-4 text-[#0078D4] dark:text-[#50B0F0]" /> : <ShoppingBag className="h-4 w-4" />}
                {inCartWithLicence ? 'Selected in Cart' : 'Add to Cart'}
              </button>

              <button
                type="button"
                disabled={!selectedLicence || (selectedLicence.isExclusive && product.exclusiveSold)}
                onClick={() => void handleAddToCart(true)}
                className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl fluent-btn-primary px-5 py-3 text-sm font-semibold disabled:opacity-50"
              >
                <ShieldCheck className="h-4 w-4" />
                Buy &amp; Download{selectedLicence ? ` · ${formatMoney(selectedLicence.priceCents, selectedLicence.currency || product.currency)}` : ''}
              </button>
            </div>

            <p className="mt-3 flex items-center gap-1.5 text-xs text-[#64748B] dark:text-slate-400">
              <Lock className="h-3.5 w-3.5 text-[#0078D4] dark:text-[#50B0F0]" />
              Original master deliverables unlock securely after verified purchase, complete with an order-linked licence certificate.
            </p>
          </div>

          {/* Reviews */}
          <div className="rounded-2xl fluent-card p-6">
            <h2 className="font-display text-base font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
              Reviews ({reviews.length})
            </h2>

            {reviews.length === 0 ? (
              <p className="mt-2 text-xs text-[#64748B] dark:text-slate-400">
                No reviews posted for this beat yet.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-xl border border-slate-900/10 bg-[#F3F6FA] p-3.5 dark:border-white/10 dark:bg-[#1C1C1C]"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
                        {rev.reviewerName}
                        {rev.verifiedPurchase && ' · Verified Buyer'}
                      </span>
                      <span className="flex items-center gap-1 font-semibold text-[#0078D4] dark:text-[#50B0F0] tabular-nums">
                        <Star className="h-3.5 w-3.5 fill-current" />
                        {rev.rating}/5
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-[#475569] dark:text-slate-300">
                      {rev.comment}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleSubmitReview} className="mt-5 space-y-3 border-t border-slate-900/10 pt-4 dark:border-white/10">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-300">
                  Leave a Review
                </label>
                <select
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                  className="rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-2.5 py-1 text-xs text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5]"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} Stars
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                rows={2}
                maxLength={1000}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share your feedback on the mix quality, groove, or arrangement..."
                className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3 py-2 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5]"
              />
              {reviewNotice && (
                <p className="text-xs text-[#0078D4] dark:text-[#50B0F0]">{reviewNotice}</p>
              )}
              <button
                type="submit"
                disabled={submittingReview}
                className="rounded-xl fluent-btn-primary px-4 py-2 text-xs font-semibold min-h-[38px]"
              >
                {submittingReview ? 'Posting...' : 'Post Review'}
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Related Beats */}
      {relatedBeats.length > 0 && (
        <section className="mt-14">
          <h2 className="mb-5 font-display text-xl font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
            Related Beats
          </h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {relatedBeats.map((beat) => (
              <MarketplaceBeatCard key={beat.id} product={beat} queueList={relatedBeats} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
