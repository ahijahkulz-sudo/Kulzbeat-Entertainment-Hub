import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  DEFAULT_LICENCE_TEMPLATES,
  DEFAULT_MARKETPLACE_SETTINGS,
  DEFAULT_PRODUCT_CATEGORIES,
  SAMPLE_MARKETPLACE_PRODUCERS,
  SAMPLE_MARKETPLACE_PRODUCTS,
} from '../data/defaults';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { sanitizeText, toMillisSafe } from '../lib/validation';
import type {
  CatalogueTrack,
  FavouriteProduct,
  MarketplaceLicenceOption,
  MarketplaceProduct,
  MarketplaceSettings,
  ProducerFollower,
  ProducerProfile,
  ProductCategory,
  ProductLicenceTemplate,
  ShoppingCartItem,
} from '../types/kulzbeat';
import { useAudioPlayer } from './AudioPlayerContext';
import { useAuth } from './AuthContext';

interface MarketplaceContextValue {
  loading: boolean;
  products: MarketplaceProduct[];
  usingSampleMarketplace: boolean;
  producers: ProducerProfile[];
  usingSampleProducers: boolean;
  categories: ProductCategory[];
  licenceTemplates: ProductLicenceTemplate[];
  marketplaceSettings: MarketplaceSettings;
  cartItems: ShoppingCartItem[];
  favouriteProductIds: Set<string>;
  followedProducerIds: Set<string>;
  followerCounts: Record<string, number>;
  addToCart: (product: MarketplaceProduct, licence: MarketplaceLicenceOption) => Promise<void>;
  removeFromCart: (productId: string, licenceId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  toggleFavourite: (product: MarketplaceProduct) => Promise<boolean>;
  toggleFollowProducer: (producer: ProducerProfile) => Promise<boolean>;
  playMarketplaceBeat: (product: MarketplaceProduct, queueList?: MarketplaceProduct[]) => void;
  refreshMarketplace: () => Promise<void>;
}

const MarketplaceContext = createContext<MarketplaceContextValue | undefined>(undefined);

const LOCAL_CART_KEY = 'kb_guest_marketplace_cart';

function toPlayerTrack(product: MarketplaceProduct): CatalogueTrack {
  return {
    id: product.id,
    title: product.title,
    category: 'Beats',
    genre: product.genre,
    bpm: product.bpm,
    musicalKey: product.musicalKey,
    mood: product.mood,
    duration: product.duration,
    durationSeconds: product.durationSeconds,
    instrumentation: product.instrumentation,
    credits: `Produced by ${product.producerName}`,
    description: product.description,
    artworkUrl: product.artworkUrl,
    previewAudioUrl: product.previewAudioUrl,
    licensingStatus: product.exclusiveSold ? 'Unavailable' : 'Available for Enquiry',
    licensingOptions: ['Non-Exclusive Commercial Use', 'Exclusive Licensing'],
    isPublished: product.isPublished,
    isFeatured: product.isFeatured,
    isSample: Boolean(product.isSample),
    createdBy: product.producerUid,
  };
}

export const MarketplaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isEmailVerified } = useAuth();
  const { playTrack } = useAudioPlayer();

  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<MarketplaceProduct[]>(SAMPLE_MARKETPLACE_PRODUCTS);
  const [usingSampleMarketplace, setUsingSampleMarketplace] = useState(true);
  const [producers, setProducers] = useState<ProducerProfile[]>(SAMPLE_MARKETPLACE_PRODUCERS);
  const [usingSampleProducers, setUsingSampleProducers] = useState(true);
  const [categories, setCategories] = useState<ProductCategory[]>(DEFAULT_PRODUCT_CATEGORIES);
  const [licenceTemplates, setLicenceTemplates] = useState<ProductLicenceTemplate[]>(
    DEFAULT_LICENCE_TEMPLATES,
  );
  const [marketplaceSettings, setMarketplaceSettings] = useState<MarketplaceSettings>(
    DEFAULT_MARKETPLACE_SETTINGS,
  );
  const [cartItems, setCartItems] = useState<ShoppingCartItem[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_CART_KEY);
      return saved ? (JSON.parse(saved) as ShoppingCartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [favourites, setFavourites] = useState<FavouriteProduct[]>([]);
  const [followers, setFollowers] = useState<ProducerFollower[]>([]);

  const refreshMarketplace = useCallback(async () => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [prodSnap, profSnap, catSnap, licSnap, settingsSnap, followSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, 'marketplaceProducts'),
            where('isPublished', '==', true),
            where('status', '==', 'approved'),
            limit(80),
          ),
        ),
        getDocs(
          query(
            collection(db, 'producerProfiles'),
            where('status', '==', 'approved'),
            limit(60),
          ),
        ),
        getDocs(
          query(collection(db, 'productCategories'), where('isActive', '==', true), limit(40)),
        ),
        getDocs(
          query(collection(db, 'productLicences'), where('isActive', '==', true), limit(20)),
        ),
        getDoc(doc(db, 'siteContent', 'marketplaceSettings')),
        getDocs(query(collection(db, 'producerFollowers'), limit(200))),
      ]);

      if (!prodSnap.empty) {
        const liveProducts = prodSnap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<MarketplaceProduct, 'id'>),
          }))
          .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt));
        setProducts(liveProducts);
        setUsingSampleMarketplace(false);
      } else {
        setProducts(SAMPLE_MARKETPLACE_PRODUCTS);
        setUsingSampleMarketplace(true);
      }

      if (!profSnap.empty) {
        const liveProducers = profSnap.docs
          .map((d) => ({
            producerUid: d.id,
            ...(d.data() as Omit<ProducerProfile, 'producerUid'>),
          }))
          .sort((a, b) => (b.totalSalesCount || 0) - (a.totalSalesCount || 0));
        setProducers(liveProducers);
        setUsingSampleProducers(false);
      } else {
        setProducers(SAMPLE_MARKETPLACE_PRODUCERS);
        setUsingSampleProducers(true);
      }

      if (!catSnap.empty) {
        setCategories(
          catSnap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<ProductCategory, 'id'>) }))
            .sort((a, b) => a.order - b.order),
        );
      } else {
        setCategories(DEFAULT_PRODUCT_CATEGORIES);
      }

      if (!licSnap.empty) {
        setLicenceTemplates(
          licSnap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<ProductLicenceTemplate, 'id'>) }))
            .sort((a, b) => a.order - b.order),
        );
      } else {
        setLicenceTemplates(DEFAULT_LICENCE_TEMPLATES);
      }

      if (settingsSnap.exists()) {
        setMarketplaceSettings({
          ...DEFAULT_MARKETPLACE_SETTINGS,
          ...(settingsSnap.data() as Partial<MarketplaceSettings>),
        });
      }

      setFollowers(
        followSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ProducerFollower, 'id'>),
        })),
      );
    } catch (err) {
      console.warn('Marketplace data fetch fallback:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshMarketplace();
  }, [refreshMarketplace]);

  // Sync authenticated buyer cart and favourites
  useEffect(() => {
    if (!user || !isEmailVerified) {
      setFavourites([]);
      return;
    }

    let cancelled = false;
    const syncUserCartAndFavs = async () => {
      try {
        const [cartSnap, favSnap] = await Promise.all([
          getDoc(doc(db, 'shoppingCarts', user.uid)),
          getDocs(
            query(collection(db, 'favourites'), where('userUid', '==', user.uid), limit(100)),
          ),
        ]);
        if (cancelled) return;

        if (cartSnap.exists()) {
          const remoteItems = (cartSnap.data().items || []) as ShoppingCartItem[];
          if (remoteItems.length > 0) {
            setCartItems(remoteItems);
            localStorage.removeItem(LOCAL_CART_KEY);
          } else {
            // Migrate guest items if any
            const guestRaw = localStorage.getItem(LOCAL_CART_KEY);
            const guestItems = guestRaw ? (JSON.parse(guestRaw) as ShoppingCartItem[]) : [];
            if (guestItems.length > 0) {
              await setDoc(doc(db, 'shoppingCarts', user.uid), {
                userUid: user.uid,
                items: guestItems,
                updatedAt: serverTimestamp(),
              });
              setCartItems(guestItems);
              localStorage.removeItem(LOCAL_CART_KEY);
            } else {
              setCartItems([]);
            }
          }
        } else {
          const guestRaw = localStorage.getItem(LOCAL_CART_KEY);
          const guestItems = guestRaw ? (JSON.parse(guestRaw) as ShoppingCartItem[]) : [];
          if (guestItems.length > 0) {
            await setDoc(doc(db, 'shoppingCarts', user.uid), {
              userUid: user.uid,
              items: guestItems,
              updatedAt: serverTimestamp(),
            });
            setCartItems(guestItems);
            localStorage.removeItem(LOCAL_CART_KEY);
          }
        }

        setFavourites(
          favSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<FavouriteProduct, 'id'>),
          })),
        );
      } catch {
        // Ignore read failure if offline
      }
    };

    void syncUserCartAndFavs();
    return () => {
      cancelled = true;
    };
  }, [user, isEmailVerified]);

  const persistCart = useCallback(
    async (nextItems: ShoppingCartItem[]) => {
      setCartItems(nextItems);
      if (user && isEmailVerified) {
        try {
          await setDoc(doc(db, 'shoppingCarts', user.uid), {
            userUid: user.uid,
            items: nextItems,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `shoppingCarts/${user.uid}`);
        }
      } else {
        try {
          localStorage.setItem(LOCAL_CART_KEY, JSON.stringify(nextItems));
        } catch {
          // Ignore storage error
        }
      }
    },
    [user, isEmailVerified],
  );

  const addToCart = useCallback(
    async (product: MarketplaceProduct, licence: MarketplaceLicenceOption) => {
      const nextItem: ShoppingCartItem = {
        productId: product.id,
        productTitle: product.title,
        producerUid: product.producerUid,
        producerName: product.producerName,
        producerSlug: product.producerSlug,
        artworkUrl: product.artworkUrl || '',
        licenceId: licence.licenceId,
        licenceName: licence.name,
        priceCents: licence.priceCents,
        currency: licence.currency || product.currency,
        isExclusive: licence.isExclusive,
        includedFormats: licence.includedFormats,
      };
      // Replace any previous tier for the same beat
      const filtered = cartItems.filter((item) => item.productId !== product.id);
      await persistCart([...filtered, nextItem]);
    },
    [cartItems, persistCart],
  );

  const removeFromCart = useCallback(
    async (productId: string, licenceId: string) => {
      const filtered = cartItems.filter(
        (item) => !(item.productId === productId && item.licenceId === licenceId),
      );
      await persistCart(filtered);
    },
    [cartItems, persistCart],
  );

  const clearCart = useCallback(async () => {
    await persistCart([]);
  }, [persistCart]);

  const favouriteProductIds = useMemo(
    () => new Set(favourites.map((f) => f.productId)),
    [favourites],
  );

  const followedProducerIds = useMemo(() => {
    if (!user) return new Set<string>();
    return new Set(
      followers.filter((f) => f.followerUid === user.uid).map((f) => f.producerUid),
    );
  }, [followers, user]);

  const followerCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const f of followers) {
      counts[f.producerUid] = (counts[f.producerUid] || 0) + 1;
    }
    return counts;
  }, [followers]);

  const toggleFavourite = useCallback(
    async (product: MarketplaceProduct): Promise<boolean> => {
      if (!user || !isEmailVerified) {
        return false;
      }
      const favId = `fav_${user.uid}_${product.id}`;
      const exists = favourites.some((f) => f.productId === product.id);
      try {
        if (exists) {
          await deleteDoc(doc(db, 'favourites', favId));
          setFavourites((prev) => prev.filter((f) => f.productId !== product.id));
          if (!product.isSample) {
            await updateDoc(doc(db, 'marketplaceProducts', product.id), {
              favouritesCount: Math.max(0, (product.favouritesCount || 1) - 1),
              updatedAt: serverTimestamp(),
            }).catch(() => {});
          }
          return false;
        }
        const record: FavouriteProduct = {
          id: favId,
          userUid: user.uid,
          productId: product.id,
          productTitle: sanitizeText(product.title, 140),
          producerName: sanitizeText(product.producerName, 100),
        };
        await setDoc(doc(db, 'favourites', favId), {
          userUid: record.userUid,
          productId: record.productId,
          productTitle: record.productTitle,
          producerName: record.producerName,
          createdAt: serverTimestamp(),
        });
        setFavourites((prev) => [...prev, record]);
        if (!product.isSample) {
          await updateDoc(doc(db, 'marketplaceProducts', product.id), {
            favouritesCount: increment(1),
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `favourites/${favId}`);
      }
    },
    [user, isEmailVerified, favourites],
  );

  const toggleFollowProducer = useCallback(
    async (producer: ProducerProfile): Promise<boolean> => {
      if (!user || !isEmailVerified) {
        return false;
      }
      const followId = `follow_${user.uid}_${producer.producerUid}`;
      const exists = followers.some(
        (f) => f.followerUid === user.uid && f.producerUid === producer.producerUid,
      );
      try {
        if (exists) {
          await deleteDoc(doc(db, 'producerFollowers', followId));
          setFollowers((prev) =>
            prev.filter(
              (f) => !(f.followerUid === user.uid && f.producerUid === producer.producerUid),
            ),
          );
          return false;
        }
        const record: ProducerFollower = {
          id: followId,
          followerUid: user.uid,
          producerUid: producer.producerUid,
          producerStageName: sanitizeText(producer.stageName, 100),
        };
        await setDoc(doc(db, 'producerFollowers', followId), {
          followerUid: record.followerUid,
          producerUid: record.producerUid,
          producerStageName: record.producerStageName,
          createdAt: serverTimestamp(),
        });
        setFollowers((prev) => [...prev, record]);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `producerFollowers/${followId}`);
      }
    },
    [user, isEmailVerified, followers],
  );

  const playMarketplaceBeat = useCallback(
    (product: MarketplaceProduct, queueList?: MarketplaceProduct[]) => {
      const mapped = toPlayerTrack(product);
      const mappedQueue = queueList ? queueList.map(toPlayerTrack) : undefined;
      playTrack(mapped, mappedQueue);

      if (user && isEmailVerified && !product.isSample) {
        void updateDoc(doc(db, 'marketplaceProducts', product.id), {
          playsCount: increment(1),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    },
    [playTrack, user, isEmailVerified],
  );

  return (
    <MarketplaceContext.Provider
      value={{
        loading,
        products,
        usingSampleMarketplace,
        producers,
        usingSampleProducers,
        categories,
        licenceTemplates,
        marketplaceSettings,
        cartItems,
        favouriteProductIds,
        followedProducerIds,
        followerCounts,
        addToCart,
        removeFromCart,
        clearCart,
        toggleFavourite,
        toggleFollowProducer,
        playMarketplaceBeat,
        refreshMarketplace,
      }}
    >
      {children}
    </MarketplaceContext.Provider>
  );
};

export function useMarketplace() {
  const ctx = useContext(MarketplaceContext);
  if (!ctx) throw new Error('useMarketplace must be used within MarketplaceProvider');
  return ctx;
}
