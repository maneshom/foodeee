import React from 'react';
import {
  Heart,
  MapPin,
  CheckCircle2,
  Circle,
  ExternalLink,
  Share2,
  Navigation,
  Instagram,
  Youtube,
  Video,
  MessageSquare,
  Link as LinkIcon,
  Sparkles,
  Star,
} from 'lucide-react';
import { SavedPlace } from '../../types';
import { formatDistance } from '../../utils/distance';
import { shareRestaurant } from '../../utils/formatters';
import { useToast } from '../../components/feedback/ToastProvider';

interface RestaurantCardProps {
  place: SavedPlace;
  variant?: 'grid' | 'list';
  onClick: () => void;
  onToggleFavorite: (e: React.MouseEvent) => void;
  onToggleVisited: (e: React.MouseEvent) => void;
  onLogVisitClick?: (e: React.MouseEvent) => void;
}

export const RestaurantCard: React.FC<RestaurantCardProps> = ({
  place,
  variant = 'grid',
  onClick,
  onToggleFavorite,
  onToggleVisited,
  onLogVisitClick,
}) => {
  const { showToast } = useToast();
  const { restaurant, sources, visitStatus, isFavorite, distanceKm, personalRating } = place;
  const isVisited = visitStatus === 'visited';

  const getPlatformIcon = (platform: string) => {
    switch (platform) {
      case 'instagram':
        return <Instagram className="w-3 h-3 text-pink-600" />;
      case 'youtube':
        return <Youtube className="w-3 h-3 text-red-600" />;
      case 'tiktok':
        return <Video className="w-3 h-3 text-stone-800" />;
      case 'whatsapp':
        return <MessageSquare className="w-3 h-3 text-emerald-600" />;
      case 'google_maps':
        return <MapPin className="w-3 h-3 text-blue-600" />;
      default:
        return <LinkIcon className="w-3 h-3 text-stone-600" />;
    }
  };

  const renderSourceBadge = () => {
    if (!sources || sources.length === 0) return null;
    const primary = sources[0];

    return (
      <a
        href={primary.sourceUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/92 backdrop-blur-md shadow-soft-sm border border-white/60 hover:bg-white transition-all max-w-[205px]"
        title={`Original source: ${primary.platform}`}
      >
        {getPlatformIcon(primary.platform)}
        <span className="text-stone-800 truncate">
          {primary.authorName || primary.platform.replace('_', ' ')}
        </span>
        {sources.length > 1 && (
          <span className="text-[10px] font-extrabold text-food-orange shrink-0">
            +{sources.length - 1}
          </span>
        )}
        <ExternalLink className="w-2.5 h-2.5 text-stone-400 shrink-0" />
      </a>
    );
  };

  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const ok = await shareRestaurant(restaurant.name, restaurant.city, window.location.href);
    if (ok) {
      showToast(`Shared ${restaurant.name}`, 'info');
    }
  };

  const handleOpenGoogleMaps = (e: React.MouseEvent) => {
    e.stopPropagation();
    const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${restaurant.name} ${restaurant.address} ${restaurant.city}`
    )}`;
    window.open(gmapsUrl, '_blank', 'noopener,noreferrer');
  };

  if (variant === 'list') {
    return (
      <article
        onClick={onClick}
        className="group bg-white rounded-2xl p-3.5 sm:p-4 border border-stone-200/80 shadow-soft-sm hover:shadow-card hover:border-stone-300/80 transition-all duration-200 cursor-pointer flex items-center gap-3.5 sm:gap-4"
      >
        <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden bg-cream-200 shrink-0">
          <img
            src={restaurant.coverImageUrl}
            alt={restaurant.name}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            onError={(e) => {
              (e.target as HTMLImageElement).src =
                'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=800&q=80';
            }}
          />
        </div>

        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-forest-700">
                <span className="truncate">{restaurant.cuisine}</span>
                {restaurant.isSample && (
                  <span className="px-1.5 py-0.5 rounded bg-cream-200 text-stone-500 font-semibold normal-case tracking-normal">
                    Sample
                  </span>
                )}
              </div>
              <h3 className="font-extrabold text-sm sm:text-base text-forest-950 group-hover:text-forest-700 truncate mt-0.5">
                {restaurant.name}
              </h3>
              <p className="text-[11px] font-medium text-stone-500 truncate">
                {restaurant.city} &bull; {restaurant.priceRange}
                {distanceKm !== undefined ? ` • ${formatDistance(distanceKm)} away` : ''}
              </p>
            </div>
            <button
              onClick={onToggleFavorite}
              className={`p-2 rounded-full transition-all active:scale-90 shrink-0 ${
                isFavorite
                  ? 'text-food-orange bg-food-lightOrange animate-pop'
                  : 'text-stone-400 hover:text-stone-700 hover:bg-stone-100'
              }`}
              aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            >
              <Heart className={`w-4 h-4 ${isFavorite ? 'fill-food-orange' : ''}`} />
            </button>
          </div>

          <div className="flex items-center justify-between pt-1 gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              <button
                onClick={onToggleVisited}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition-all active:scale-95 ${
                  isVisited
                    ? 'bg-forest-100 text-forest-900 border border-forest-200'
                    : 'bg-food-lightOrange text-food-darkOrange border border-orange-200/80'
                }`}
              >
                {isVisited ? (
                  <>
                    <CheckCircle2 className="w-3 h-3 text-forest-700" />
                    <span>Visited</span>
                  </>
                ) : (
                  <>
                    <Circle className="w-3 h-3 text-food-orange stroke-[2.5]" />
                    <span>Want to Visit</span>
                  </>
                )}
              </button>
              {personalRating && (
                <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-stone-700 bg-cream-200/80 px-2 py-0.5 rounded-full">
                  <Star className="w-3 h-3 fill-food-gold text-food-gold" />
                  {personalRating}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <button
                onClick={handleOpenGoogleMaps}
                className="inline-flex items-center gap-1 text-forest-800 hover:text-food-orange font-semibold transition-colors"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Directions</span>
              </button>
              <button
                onClick={handleShare}
                className="p-1.5 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
                title="Share restaurant"
              >
                <Share2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      onClick={onClick}
      className="group relative bg-white rounded-3xl overflow-hidden border border-stone-200/75 shadow-card hover:shadow-card-hover hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col"
    >
      {/* Cover Photography */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-cream-200">
        <img
          src={restaurant.coverImageUrl}
          alt={restaurant.name}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
          onError={(e) => {
            (e.target as HTMLImageElement).src =
              'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=800&q=80';
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/25 pointer-events-none" />

        {/* Top Image Row: Only Source Badge + Favorite Heart */}
        <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between pointer-events-none gap-2">
          <div className="pointer-events-auto min-w-0">{renderSourceBadge()}</div>

          <button
            onClick={onToggleFavorite}
            className={`pointer-events-auto w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-md transition-all active:scale-90 shrink-0 shadow-soft-sm ${
              isFavorite
                ? 'bg-food-orange text-white animate-pop'
                : 'bg-white/90 text-stone-700 hover:bg-white'
            }`}
            aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          >
            <Heart className={`w-4 h-4 ${isFavorite ? 'fill-white stroke-white' : ''}`} />
          </button>
        </div>

        {/* Bottom Scrim Metadata: Clean Location + Price */}
        <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between text-white text-xs pointer-events-none">
          <div className="flex items-center gap-1.5 font-semibold drop-shadow-sm">
            <MapPin className="w-3.5 h-3.5 text-food-honey shrink-0" />
            <span>{restaurant.city}</span>
            {distanceKm !== undefined && (
              <>
                <span className="opacity-60">&bull;</span>
                <span className="text-food-honey font-bold">{formatDistance(distanceKm)}</span>
              </>
            )}
          </div>

          <span className="font-bold text-xs tracking-wide px-2 py-0.5 rounded-full bg-black/35 backdrop-blur-sm border border-white/15">
            {restaurant.priceRange}
          </span>
        </div>
      </div>

      {/* Card Body */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-2">
          {/* Eyebrow: Cuisine + Rating / Sample */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-forest-700 truncate">
              {restaurant.cuisine}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {restaurant.isSample && (
                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-cream-200 text-stone-500">
                  Sample
                </span>
              )}
              {personalRating && (
                <span className="inline-flex items-center gap-0.5 text-[11px] font-extrabold text-stone-800 bg-cream-200/80 px-2 py-0.5 rounded-full">
                  <Star className="w-3 h-3 fill-food-gold text-food-gold" />
                  {personalRating}
                </span>
              )}
            </div>
          </div>

          {/* Restaurant Title */}
          <h3 className="font-extrabold text-[17px] leading-snug text-forest-950 group-hover:text-forest-700 transition-colors line-clamp-1 tracking-tight">
            {restaurant.name}
          </h3>

          {/* Personal Tip / Description */}
          <p className="text-xs text-stone-600 line-clamp-2 leading-relaxed">
            {place.personalNotes ? `“${place.personalNotes}”` : restaurant.description}
          </p>

          {/* Must Try Dishes */}
          {restaurant.mustTryDishes && restaurant.mustTryDishes.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[10px] uppercase font-bold tracking-wider text-stone-400 flex items-center gap-0.5">
                <Sparkles className="w-2.5 h-2.5 text-food-orange" /> Try:
              </span>
              {restaurant.mustTryDishes.slice(0, 2).map((dish, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-cream-200/75 text-stone-800 border border-stone-200/60"
                >
                  {dish}
                </span>
              ))}
              {restaurant.mustTryDishes.length > 2 && (
                <span className="text-[10px] text-stone-400 font-semibold">
                  +{restaurant.mustTryDishes.length - 2}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Footer Action Bar */}
        <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-2">
          <button
            onClick={onToggleVisited}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold transition-all active:scale-95 ${
              isVisited
                ? 'bg-forest-100/90 text-forest-900 border border-forest-200 hover:bg-forest-100'
                : 'bg-food-lightOrange text-food-darkOrange border border-orange-200/80 hover:bg-orange-100/80'
            }`}
          >
            {isVisited ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-forest-700" />
                <span>Visited</span>
              </>
            ) : (
              <>
                <Circle className="w-3.5 h-3.5 text-food-orange stroke-[2.5]" />
                <span>Want to Visit</span>
              </>
            )}
          </button>

          <div className="flex items-center gap-1 text-xs text-stone-500">
            {isVisited && onLogVisitClick && (
              <button
                onClick={onLogVisitClick}
                className="text-[11px] font-bold text-food-orange hover:text-food-darkOrange px-2.5 py-1 rounded-full hover:bg-food-lightOrange transition-colors"
              >
                Log Memory
              </button>
            )}
            <button
              onClick={handleOpenGoogleMaps}
              className="p-1.5 rounded-full hover:bg-cream-200 text-stone-600 hover:text-forest-900 transition-colors"
              title="Open in Google Maps"
              aria-label="Open directions in Google Maps"
            >
              <Navigation className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleShare}
              className="p-1.5 rounded-full hover:bg-cream-200 text-stone-500 hover:text-stone-800 transition-colors"
              title="Share restaurant"
              aria-label="Share restaurant"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
