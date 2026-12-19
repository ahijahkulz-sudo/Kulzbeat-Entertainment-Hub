import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Globe, MapPin, UserPlus } from 'lucide-react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { MarketplaceBeatCard } from '../components/MarketplaceBeatCard';
import { useAuth } from '../contexts/AuthContext';
import { useMarketplace } from '../contexts/MarketplaceContext';
import { db } from '../lib/firebase';
import type { MarketplaceProduct, ProducerProfile } from '../types/kulzbeat';

export const ProducerStorefrontPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user, isEmailVerified } = useAuth();
  const {
    producers,
    products,
    followedProducerIds,
    followerCounts,
    toggleFollowProducer,
  } = useMarketplace();

  const [fetchedProducer, setFetchedProducer] = useState<ProducerProfile | null>(null);
  const [fetchedBeats, setFetchedBeats] = useState<MarketplaceProduct[]>([]);
  const [loading, setLoading] = useState(true);

  const contextProducer = useMemo(
    () => producers.find((p) => p.slug === slug) || null,
    [producers, slug],
  );

  useEffect(() => {
    let active = true;
    const loadStorefront = async () => {
      if (contextProducer) {
        setFetchedProducer(contextProducer);
        setFetchedBeats(products.filter((b) => b.producerUid === contextProducer.producerUid));
        setLoading(false);
        return;
      }
      if (!slug) {
        setLoading(false);
        return;
      }
      try {
        const profSnap = await getDocs(
          query(
            collection(db, 'producerProfiles'),
            where('slug', '==', slug),
            where('status', '==', 'approved'),
            limit(1),
          ),
        );
        if (!active) return;
        if (!profSnap.empty) {
          const d = profSnap.docs[0];
          const prof = {
            producerUid: d.id,
            ...(d.data() as Omit<ProducerProfile, 'producerUid'>),
          };
          setFetchedProducer(prof);
          const beatSnap = await getDocs(
            query(
              collection(db, 'marketplaceProducts'),
              where('producerUid', '==', prof.producerUid),
              where('isPublished', '==', true),
              where('status', '==', 'approved'),
              limit(60),
            ),
          );
          if (active) {
            setFetchedBeats(
              beatSnap.docs.map((b) => ({
                id: b.id,
                ...(b.data() as Omit<MarketplaceProduct, 'id'>),
              })),
            );
          }
        }
      } catch {
        // Offline or missing
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadStorefront();
    return () => {
      active = false;
    };
  }, [slug, contextProducer, products]);

  const producer = fetchedProducer || contextProducer;
  const storefrontBeats = useMemo(() => {
    if (!producer) return [];
    const fromCtx = products.filter((b) => b.producerUid === producer.producerUid);
    return fromCtx.length > 0 ? fromCtx : fetchedBeats;
  }, [producer, products, fetchedBeats]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-[#64748B] dark:text-slate-400">
        Loading producer storefront...
      </div>
    );
  }

  if (!producer) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
          Producer Storefront Not Found
        </h1>
        <Link
          to="/producers"
          className="mt-6 inline-flex min-h-[44px] items-center rounded-xl fluent-btn-primary px-5 py-2.5 text-sm font-semibold"
        >
          Browse Producers
        </Link>
      </div>
    );
  }

  const isFollowing = followedProducerIds.has(producer.producerUid);
  const followersCount = followerCounts[producer.producerUid] || 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-14">
      <Link
        to="/producers"
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-[#64748B] hover:text-[#0078D4] dark:text-slate-400 dark:hover:text-[#50B0F0] transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        All Producers
      </Link>

      {/* Storefront Header */}
      <div className="overflow-hidden rounded-2xl fluent-card">
        <div className="relative h-48 w-full overflow-hidden bg-[#1C1C1C] sm:h-60">
          {producer.bannerUrl ? (
            <img
              src={producer.bannerUrl}
              alt={producer.stageName}
              className="h-full w-full object-cover opacity-80"
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-[#0F6CBD] via-[#0078D4] to-[#1C1C1C]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
        </div>

        <div className="px-6 pb-8 sm:px-8">
          <div className="-mt-12 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="flex items-end gap-4">
              <div className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl border-4 border-white bg-[#1C1C1C] shadow-lg dark:border-[#252525]">
                {producer.avatarUrl ? (
                  <img
                    src={producer.avatarUrl}
                    alt={producer.stageName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xl font-bold text-[#50B0F0]">
                    {producer.stageName.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>

              <div className="pb-1">
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#1A1A1A] sm:text-3xl dark:text-[#F5F5F5]">
                    {producer.stageName}
                  </h1>
                  {producer.verifiedBadge && (
                    <CheckCircle2
                      className="h-5 w-5 text-[#0078D4] dark:text-[#50B0F0]"
                      aria-label="Verified Producer"
                    />
                  )}
                </div>
                <p className="text-xs font-semibold text-[#0078D4] dark:text-[#50B0F0]">
                  {producer.genres.join(' · ')}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2 text-xs font-semibold text-[#475569] tabular-nums dark:border-white/10 dark:bg-[#1C1C1C] dark:text-slate-300">
                {storefrontBeats.length} Beats · {followersCount} Followers
                {producer.totalSalesCount > 0 ? ` · ${producer.totalSalesCount} Sales` : ''}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!user || !isEmailVerified) {
                    navigate(`/auth?mode=login&next=${encodeURIComponent(`/producers/${producer.slug}`)}`);
                    return;
                  }
                  void toggleFollowProducer(producer);
                }}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold transition ${
                  isFollowing
                    ? 'border border-[#0078D4]/40 bg-[#0078D4]/10 text-[#0F6CBD] dark:border-[#50B0F0]/40 dark:bg-[#50B0F0]/15 dark:text-[#50B0F0]'
                    : 'fluent-btn-primary'
                }`}
              >
                <UserPlus className="h-4 w-4" />
                {isFollowing ? 'Following Producer' : 'Follow Producer'}
              </button>
            </div>
          </div>

          <div className="mt-6 grid gap-6 border-t border-slate-900/10 pt-6 md:grid-cols-3 dark:border-white/10">
            <div className="md:col-span-2">
              <p className="text-sm leading-relaxed text-[#475569] dark:text-slate-300">
                {producer.bio}
              </p>
            </div>
            <div className="space-y-2 text-xs text-[#64748B] dark:text-slate-400">
              {(producer.city || producer.country) && (
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#0078D4] dark:text-[#50B0F0]" />
                  <span>{[producer.city, producer.country].filter(Boolean).join(', ')}</span>
                </div>
              )}
              {producer.socialLinks?.website && (
                <a
                  href={producer.socialLinks.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 hover:text-[#0078D4] dark:hover:text-[#50B0F0] transition-colors"
                >
                  <Globe className="h-4 w-4 text-[#0078D4] dark:text-[#50B0F0]" />
                  <span>Producer Website</span>
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Storefront Catalogue */}
      <section className="mt-10">
        <h2 className="mb-5 font-display text-xl font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
          Catalogue by {producer.stageName} ({storefrontBeats.length})
        </h2>

        {storefrontBeats.length === 0 ? (
          <div className="rounded-2xl fluent-card p-10 text-center text-sm text-[#64748B] dark:text-slate-400">
            This producer hasn&apos;t published beats yet. Follow them to check back on new releases.
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {storefrontBeats.map((beat) => (
              <MarketplaceBeatCard key={beat.id} product={beat} queueList={storefrontBeats} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
