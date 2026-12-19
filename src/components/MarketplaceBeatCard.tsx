import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, Pause, Play, ShoppingBag } from 'lucide-react';
import { useAudioPlayer } from '../contexts/AudioPlayerContext';
import { useAuth } from '../contexts/AuthContext';
import { useMarketplace } from '../contexts/MarketplaceContext';
import { formatMoney } from '../lib/validation';
import type { MarketplaceProduct } from '../types/kulzbeat';

interface MarketplaceBeatCardProps {
  product: MarketplaceProduct;
  queueList?: MarketplaceProduct[];
}

export const MarketplaceBeatCard: React.FC<MarketplaceBeatCardProps> = ({
  product,
  queueList,
}) => {
  const { currentTrack, isPlaying } = useAudioPlayer();
  const { user, isEmailVerified } = useAuth();
  const { favouriteProductIds, toggleFavourite, playMarketplaceBeat } = useMarketplace();
  const navigate = useNavigate();

  const isThisPlaying = currentTrack?.id === product.id && isPlaying;
  const isFavourited = favouriteProductIds.has(product.id);

  const enabledOptions = product.licenceOptions.filter(
    (opt) => opt.enabled !== false && !(opt.isExclusive && product.exclusiveSold),
  );
  const lowestPriceCents =
    enabledOptions.length > 0
      ? Math.min(...enabledOptions.map((o) => o.priceCents))
      : product.basePriceCents;

  const handleToggleFav = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user || !isEmailVerified) {
      navigate(`/auth?mode=login&next=${encodeURIComponent(`/market/${product.id}`)}`);
      return;
    }
    await toggleFavourite(product);
  };

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl fluent-card fluent-card-hover">
      <div className="relative aspect-square w-full overflow-hidden bg-[#252525]">
        {product.artworkUrl ? (
          <img
            src={product.artworkUrl}
            alt={product.title}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0F6CBD]/20 to-[#1C1C1C] text-xs font-bold tracking-widest text-slate-400">
            KULZBEAT
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

        <button
          type="button"
          onClick={() => playMarketplaceBeat(product, queueList)}
          aria-label={isThisPlaying ? `Pause ${product.title}` : `Preview ${product.title}`}
          className="absolute bottom-3 left-3 flex h-11 w-11 items-center justify-center rounded-full fluent-btn-primary"
        >
          {isThisPlaying ? <Pause className="h-5 w-5" /> : <Play className="ml-0.5 h-5 w-5" />}
        </button>

        <button
          type="button"
          onClick={(e) => void handleToggleFav(e)}
          aria-label={isFavourited ? 'Remove from favourites' : 'Save to favourites'}
          className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-black/55 backdrop-blur-md text-white transition hover:bg-black/75"
        >
          <Heart
            className={`h-4 w-4 ${isFavourited ? 'fill-[#50B0F0] text-[#50B0F0]' : 'text-white'}`}
          />
        </button>

        <div className="absolute bottom-3 right-3 text-right text-xs font-medium text-slate-200 tabular-nums">
          <span>{product.bpm} BPM</span>
          <span className="mx-1.5 text-slate-400">·</span>
          <span>{product.musicalKey}</span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link
              to={`/market/${product.id}`}
              className="block truncate font-display text-base font-bold text-[#1A1A1A] hover:text-[#0078D4] dark:text-[#F5F5F5] dark:hover:text-[#50B0F0] transition-colors"
            >
              {product.title}
            </Link>
            <Link
              to={`/producers/${product.producerSlug}`}
              className="mt-0.5 block truncate text-xs font-medium text-[#64748B] hover:text-[#1A1A1A] dark:text-slate-400 dark:hover:text-[#F5F5F5]"
            >
              by {product.producerName}
            </Link>
          </div>
        </div>

        <p className="mt-2.5 text-xs text-[#64748B] dark:text-slate-400">
          {product.genre} · {product.mood}
          {product.exclusiveSold ? ' · Exclusive Sold' : ''}
        </p>

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-900/6 pt-3.5 dark:border-white/8">
          <div>
            <span className="block text-[11px] uppercase tracking-wider text-[#64748B] dark:text-slate-400">
              From
            </span>
            <span className="text-base font-bold text-[#0F6CBD] tabular-nums dark:text-[#50B0F0]">
              {formatMoney(lowestPriceCents, product.currency)}
            </span>
          </div>

          <Link
            to={`/market/${product.id}`}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg fluent-btn-primary px-3.5 py-2 text-xs font-semibold"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            Select Licence
          </Link>
        </div>
      </div>
    </article>
  );
};
