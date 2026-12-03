import React, { useState, useEffect } from 'react';
import {
  X,
  MapPin,
  Heart,
  CheckCircle2,
  Circle,
  Share2,
  Navigation,
  Calendar,
  ExternalLink,
  Instagram,
  Youtube,
  Video,
  MessageSquare,
  Link as LinkIcon,
  Sparkles,
  Star,
  Trash2,
  BookOpen,
  Pencil,
  Plus,
  FolderHeart,
  Check,
} from 'lucide-react';
import { Collection, SavedPlace, SourceInput, VisitRecord } from '../../types';
import { formatCurrency, formatDate, shareRestaurant } from '../../utils/formatters';
import { parseSocialUrl } from '../../services/socialUrlParser';
import { MapPreview } from '../maps/MapPreview';
import { restaurantService } from '../../services/restaurantService';
import { useToast } from '../../components/feedback/ToastProvider';
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog';
import { useEscapeKey } from '../../hooks/useEscapeKey';

interface RestaurantDetailModalProps {
  place: SavedPlace | null;
  collections: Collection[];
  isOpen: boolean;
  onClose: () => void;
  onToggleFavorite: (placeId: string) => void;
  onToggleVisited: (placeId: string) => void;
  onDeletePlace: (placeId: string) => void;
  onEditPlace: (place: SavedPlace) => void;
  onOpenLogVisit: (place: SavedPlace) => void;
  onToggleCollection: (collectionId: string, placeId: string) => void;
  onAddSource: (placeId: string, source: SourceInput) => Promise<void>;
}

export const RestaurantDetailModal: React.FC<RestaurantDetailModalProps> = ({
  place,
  collections,
  isOpen,
  onClose,
  onToggleFavorite,
  onToggleVisited,
  onDeletePlace,
  onEditPlace,
  onOpenLogVisit,
  onToggleCollection,
  onAddSource,
}) => {
  const { showToast } = useToast();
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);
  const [visits, setVisits] = useState<VisitRecord[]>([]);
  const [showAddSource, setShowAddSource] = useState(false);
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [newSourceAuthor, setNewSourceAuthor] = useState('');
  const [isAddingSource, setIsAddingSource] = useState(false);

  useEscapeKey(isOpen && !showConfirmDelete, onClose);

  useEffect(() => {
    if (isOpen && place) {
      setShowConfirmDelete(false);
      setShowAddSource(false);
      restaurantService.getVisitsForRestaurant(place.restaurantId).then(setVisits);
    }
  }, [isOpen, place]);

  if (!isOpen || !place) return null;

  const {
    restaurant,
    sources,
    visitStatus,
    isFavorite,
    personalNotes,
    createdAt,
    personalRating,
  } = place;
  const isVisited = visitStatus === 'visited';

  const handleShare = async () => {
    const ok = await shareRestaurant(restaurant.name, restaurant.city, window.location.href);
    if (ok) {
      showToast(`Shared ${restaurant.name}`, 'info');
    }
  };

  const handleOpenGoogleMaps = () => {
    const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${restaurant.name} ${restaurant.address} ${restaurant.city}`
    )}`;
    window.open(gmapsUrl, '_blank', 'noopener,noreferrer');
  };

  const parsedNewSource = parseSocialUrl(newSourceUrl);

  const handleSubmitSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsedNewSource.isValid) {
      showToast(
        parsedNewSource.errorMessage || 'Please enter a valid web or social link.',
        'error'
      );
      return;
    }
    try {
      setIsAddingSource(true);
      await onAddSource(place.id, {
        platform: parsedNewSource.platform,
        sourceUrl: parsedNewSource.originalUrl,
        authorName:
          newSourceAuthor.trim() || parsedNewSource.extractedAuthor || undefined,
      });
      setNewSourceUrl('');
      setNewSourceAuthor('');
      setShowAddSource(false);
      showToast(`Added ${parsedNewSource.platformLabel} link!`);
    } finally {
      setIsAddingSource(false);
    }
  };

  const getPlatformIcon = (platform: string) => {
    switch (platform) {
      case 'instagram':
        return <Instagram className="w-4 h-4 text-pink-600" />;
      case 'youtube':
        return <Youtube className="w-4 h-4 text-red-600" />;
      case 'tiktok':
        return <Video className="w-4 h-4 text-stone-900" />;
      case 'whatsapp':
        return <MessageSquare className="w-4 h-4 text-emerald-600" />;
      case 'google_maps':
        return <MapPin className="w-4 h-4 text-blue-600" />;
      default:
        return <LinkIcon className="w-4 h-4 text-stone-600" />;
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-restaurant-title"
        onClick={onClose}
      >
        <div
          className="relative w-full sm:max-w-2xl bg-white rounded-t-[2rem] sm:rounded-3xl shadow-soft-lg overflow-hidden border border-stone-200 animate-sheet-up"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Cover Image Header */}
          <div className="relative aspect-[16/9] w-full bg-cream-200 overflow-hidden">
            <img
              src={restaurant.coverImageUrl}
              alt={restaurant.name}
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).src =
                  'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=800&q=80';
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/30" />

            {/* Top Actions */}
            <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-white/90 backdrop-blur-md text-stone-800 shadow-sm">
                  {restaurant.cuisine}
                </span>
                {restaurant.isSample && (
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-black/60 text-white backdrop-blur-md border border-white/15">
                    Sample Entry
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => onEditPlace(place)}
                  className="w-9 h-9 rounded-full bg-white/90 hover:bg-white text-stone-700 flex items-center justify-center backdrop-blur-md transition-colors"
                  title="Edit restaurant"
                  aria-label="Edit restaurant"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onToggleFavorite(place.id)}
                  className={`w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-md transition-all active:scale-90 ${
                    isFavorite
                      ? 'bg-food-orange text-white shadow-md'
                      : 'bg-white/90 text-stone-700 hover:bg-white'
                  }`}
                  title="Toggle favorite"
                  aria-label="Toggle favorite"
                >
                  <Heart className={`w-4 h-4 ${isFavorite ? 'fill-white stroke-white' : ''}`} />
                </button>
                <button
                  onClick={handleShare}
                  className="w-9 h-9 rounded-full bg-white/90 hover:bg-white text-stone-700 flex items-center justify-center backdrop-blur-md transition-colors"
                  title="Share restaurant"
                  aria-label="Share restaurant"
                >
                  <Share2 className="w-4 h-4" />
                </button>
                <button
                  onClick={onClose}
                  className="w-9 h-9 rounded-full bg-white/90 hover:bg-white text-stone-700 flex items-center justify-center backdrop-blur-md transition-colors"
                  title="Close"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Bottom Overlay Title & Status */}
            <div className="absolute bottom-4 left-4 right-4 text-white">
              <div className="flex items-center justify-between gap-2 mb-1">
                <h2
                  id="detail-restaurant-title"
                  className="text-xl sm:text-2xl font-black font-sans tracking-tight"
                >
                  {restaurant.name}
                </h2>
                <span className="font-bold text-sm px-2.5 py-0.5 rounded-lg bg-white/20 backdrop-blur-md">
                  {restaurant.priceRange}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-stone-200">
                <MapPin className="w-3.5 h-3.5 text-food-orange shrink-0" />
                <span>
                  {restaurant.address}, {restaurant.city}
                  {restaurant.state ? `, ${restaurant.state}` : ''}
                </span>
              </div>
            </div>
          </div>

          {/* Content Body */}
          <div className="p-6 space-y-6 max-h-[60vh] overflow-y-auto">
            {/* Status & Primary CTAs */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-cream-100 border border-stone-200/80">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onToggleVisited(place.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shadow-sm ${
                    isVisited ? 'bg-forest-900 text-white' : 'bg-food-orange text-white'
                  }`}
                >
                  {isVisited ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span>Visited</span>
                    </>
                  ) : (
                    <>
                      <Circle className="w-4 h-4 stroke-[2.5]" />
                      <span>Want to Visit</span>
                    </>
                  )}
                </button>
                {personalRating && (
                  <div className="flex items-center gap-1 bg-white px-2.5 py-1.5 rounded-xl border border-stone-200 text-xs font-bold text-stone-800">
                    <Star className="w-3.5 h-3.5 fill-food-gold text-food-gold" />
                    <span>{personalRating}/5</span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleOpenGoogleMaps}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white hover:bg-stone-50 text-forest-900 border border-stone-300 transition-colors"
                >
                  <Navigation className="w-3.5 h-3.5 text-forest-700" />
                  <span>Google Maps</span>
                </button>
                <button
                  onClick={() => onOpenLogVisit(place)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-forest-900 hover:bg-forest-800 text-cream-100 shadow-soft transition-all"
                >
                  <BookOpen className="w-3.5 h-3.5 text-food-orange" />
                  <span>Log Visit Memory</span>
                </button>
              </div>
            </div>

            {/* Description */}
            {restaurant.description && (
              <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                {restaurant.description}
              </p>
            )}

            {/* Must Try Dishes */}
            {restaurant.mustTryDishes && restaurant.mustTryDishes.length > 0 && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-2 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-food-orange" />
                  Must-Try Specialties
                </h4>
                <div className="flex flex-wrap gap-2">
                  {restaurant.mustTryDishes.map((dish, i) => (
                    <span
                      key={i}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-food-lightOrange text-food-darkOrange border border-orange-200"
                    >
                      {dish}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Personal Notes */}
            {personalNotes && (
              <div className="p-4 rounded-2xl bg-cream-50 border border-stone-200/80">
                <h4 className="text-xs font-bold text-stone-700 mb-1">Your Personal Notes</h4>
                <p className="text-xs text-stone-600 leading-relaxed italic">
                  "{personalNotes}"
                </p>
              </div>
            )}

            {/* Map Preview */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-food-orange" />
                  Location Preview
                </h4>
                <button
                  onClick={handleOpenGoogleMaps}
                  className="text-[11px] font-bold text-forest-800 hover:underline flex items-center gap-1"
                >
                  <span>Open Directions</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>
              <MapPreview
                latitude={restaurant.latitude}
                longitude={restaurant.longitude}
                name={restaurant.name}
                isVisited={isVisited}
                heightClass="h-44"
              />
            </div>

            {/* Original Social Media Sources (Multi-source support + Add Link) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  Original Social Media Sources ({sources?.length || 0})
                </h4>
                <button
                  type="button"
                  onClick={() => setShowAddSource(!showAddSource)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-forest-800 hover:text-food-orange transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showAddSource ? 'Cancel' : 'Add Source Link'}</span>
                </button>
              </div>

              {showAddSource && (
                <form
                  onSubmit={handleSubmitSource}
                  className="p-3 rounded-2xl bg-cream-50 border border-stone-200 space-y-2"
                >
                  <input
                    type="text"
                    required
                    value={newSourceUrl}
                    onChange={(e) => setNewSourceUrl(e.target.value)}
                    placeholder="Paste Instagram, YouTube, TikTok, or Maps URL..."
                    className="w-full text-xs px-3 py-2 rounded-xl border border-stone-300 bg-white focus:outline-none focus:ring-1 focus:ring-forest-700"
                  />
                  {parsedNewSource.status !== 'empty' && (
                    <p
                      className={`text-[11px] px-2.5 py-1.5 rounded-xl border ${
                        parsedNewSource.status === 'invalid'
                          ? 'bg-red-50 border-red-200 text-red-700'
                          : parsedNewSource.status === 'valid'
                          ? 'bg-forest-50 border-forest-200 text-forest-900'
                          : 'bg-amber-50 border-amber-200 text-amber-900'
                      }`}
                    >
                      {parsedNewSource.status === 'invalid'
                        ? parsedNewSource.errorMessage
                        : `${parsedNewSource.platformLabel} (${parsedNewSource.contentKind}) — ${parsedNewSource.statusMessage}`}
                    </p>
                  )}
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newSourceAuthor}
                      onChange={(e) => setNewSourceAuthor(e.target.value)}
                      placeholder={
                        parsedNewSource.extractedAuthor || 'Creator handle (optional)'
                      }
                      className="flex-1 text-xs px-3 py-2 rounded-xl border border-stone-300 bg-white focus:outline-none focus:ring-1 focus:ring-forest-700"
                    />
                    <button
                      type="submit"
                      disabled={isAddingSource}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-forest-900 text-cream-100 hover:bg-forest-800 disabled:opacity-50"
                    >
                      {isAddingSource ? 'Adding...' : 'Add Link'}
                    </button>
                  </div>
                </form>
              )}

              {sources && sources.length > 0 ? (
                <div className="space-y-2">
                  {sources.map((src) => (
                    <a
                      key={src.id}
                      href={src.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-3 rounded-2xl bg-white border border-stone-200 hover:border-forest-600 transition-colors group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-stone-100 flex items-center justify-center shrink-0">
                          {getPlatformIcon(src.platform)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-stone-800 group-hover:text-forest-800 transition-colors truncate">
                            {src.postTitle || src.sourceUrl}
                          </p>
                          <p className="text-[11px] text-stone-400 capitalize truncate">
                            {src.authorName ? `${src.authorName} on ` : ''}
                            {src.platform.replace('_', ' ')}
                          </p>
                        </div>
                      </div>
                      <ExternalLink className="w-4 h-4 text-stone-400 group-hover:text-forest-700 shrink-0 ml-2" />
                    </a>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-stone-400 italic">
                  No social links attached yet. Click "Add Source Link" to save a Reel or review URL.
                </p>
              )}
            </div>

            {/* Collections Toggle */}
            {collections.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1">
                  <FolderHeart className="w-3.5 h-3.5 text-food-orange" />
                  Collections
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {collections.map((col) => {
                    const isMember = Boolean(col.placeIds?.includes(place.id));
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => onToggleCollection(col.id, place.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                          isMember
                            ? 'bg-forest-900 text-cream-100 shadow-sm'
                            : 'bg-cream-100 text-stone-700 hover:bg-cream-200 border border-stone-200'
                        }`}
                      >
                        <span>{col.iconOrEmoji}</span>
                        <span>{col.name}</span>
                        {isMember && <Check className="w-3 h-3 text-food-orange" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Logged Food Memories for this Restaurant */}
            {visits.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  Your Visit Memories ({visits.length})
                </h4>
                <div className="space-y-2">
                  {visits.map((v) => (
                    <div
                      key={v.id}
                      className="p-3 rounded-2xl bg-cream-50 border border-stone-200/80 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-stone-700">
                          {formatDate(v.visitDate)}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-0.5 font-bold text-stone-800">
                            <Star className="w-3 h-3 fill-food-gold text-food-gold" />
                            {v.rating}/5
                          </span>
                          {v.spentAmount && (
                            <span className="font-bold text-forest-800">
                              {formatCurrency(v.spentAmount, v.currency)}
                            </span>
                          )}
                        </div>
                      </div>
                      {v.orderedDishes.length > 0 && (
                        <p className="text-[11px] text-stone-600">
                          <strong>Ordered:</strong> {v.orderedDishes.join(', ')}
                        </p>
                      )}
                      {v.notes && <p className="text-[11px] text-stone-600 italic">"{v.notes}"</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Restaurant Metadata / Timing */}
            <div className="grid grid-cols-2 gap-3 text-xs text-stone-600 pt-2 border-t border-stone-100">
              {restaurant.openingHours && (
                <div>
                  <span className="font-bold text-stone-700 block">Hours:</span>
                  <span>{restaurant.openingHours}</span>
                </div>
              )}
              {restaurant.phone && (
                <div>
                  <span className="font-bold text-stone-700 block">Phone:</span>
                  <span>{restaurant.phone}</span>
                </div>
              )}
              <div>
                <span className="font-bold text-stone-700 block">Saved On:</span>
                <span className="flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-stone-400" />
                  {formatDate(createdAt)}
                </span>
              </div>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="p-4 bg-cream-100 border-t border-stone-200/80 flex items-center justify-between">
            <button
              onClick={() => setShowConfirmDelete(true)}
              className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-700 font-semibold px-2.5 py-1.5 hover:bg-red-50 rounded-xl transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Saved Place</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                onClick={() => onEditPlace(place)}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl text-xs font-bold bg-white hover:bg-stone-50 text-forest-900 border border-stone-200 transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
              <button
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-stone-200 hover:bg-stone-300 text-stone-700 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        isOpen={showConfirmDelete}
        title="Remove Saved Restaurant?"
        description={`Are you sure you want to remove "${restaurant.name}" from your saved food vault?`}
        confirmLabel="Remove Place"
        onConfirm={() => {
          setShowConfirmDelete(false);
          onDeletePlace(place.id);
        }}
        onCancel={() => setShowConfirmDelete(false)}
      />
    </>
  );
};
