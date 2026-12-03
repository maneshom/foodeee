import React, { useState, useMemo } from 'react';
import {
  Search,
  Compass,
  MapPin,
  Sparkles,
  AlertCircle,
  Navigation,
  ChevronRight,
  Plus,
} from 'lucide-react';
import { SavedPlace } from '../types';
import { RestaurantCard } from '../features/restaurants/RestaurantCard';
import { KERALA_CITY_CENTERS, formatDistance } from '../utils/distance';

interface ExplorePageProps {
  places: SavedPlace[];
  userLat: number | null;
  userLng: number | null;
  currentCityName: string | null;
  geoError: string | null;
  onSelectCity: (cityKey: string) => void;
  onRequestGPS: () => void;
  isGpsLoading: boolean;
  onSelectPlace: (place: SavedPlace) => void;
  onToggleFavorite: (placeId: string) => void;
  onToggleVisited: (placeId: string) => void;
  onLogVisit: (place: SavedPlace) => void;
  onOpenAddModal: () => void;
  onOpenAiModal?: () => void;
}

const PAGE_SIZE = 9;

export const ExplorePage: React.FC<ExplorePageProps> = ({
  places,
  currentCityName,
  geoError,
  onSelectCity,
  onRequestGPS,
  isGpsLoading,
  onSelectPlace,
  onToggleFavorite,
  onToggleVisited,
  onLogVisit,
  onOpenAddModal,
  onOpenAiModal,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRadius, setSelectedRadius] = useState<number | null>(null);
  const [selectedCuisine, setSelectedCuisine] = useState<string>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const availableCuisines = useMemo(() => {
    const set = new Set<string>();
    places.forEach((p) => {
      if (p.restaurant.cuisine) set.add(p.restaurant.cuisine);
    });
    return Array.from(set);
  }, [places]);

  const sortedByProximity = useMemo(() => {
    return [...places].sort((a, b) => {
      if (a.distanceKm !== undefined && b.distanceKm !== undefined) {
        return a.distanceKm - b.distanceKm;
      }
      return 0;
    });
  }, [places]);

  const closestUnvisited = useMemo(() => {
    return sortedByProximity.find((p) => p.visitStatus === 'want_to_visit') || null;
  }, [sortedByProximity]);

  const filteredPlaces = useMemo(() => {
    return sortedByProximity.filter((place) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = place.restaurant.name.toLowerCase().includes(q);
        const matchesCuisine = place.restaurant.cuisine.toLowerCase().includes(q);
        const matchesCity = place.restaurant.city.toLowerCase().includes(q);
        const matchesDishes = place.restaurant.mustTryDishes?.some((d) =>
          d.toLowerCase().includes(q)
        );
        if (!matchesName && !matchesCuisine && !matchesCity && !matchesDishes) {
          return false;
        }
      }

      if (selectedCuisine !== 'all' && place.restaurant.cuisine !== selectedCuisine) {
        return false;
      }

      if (selectedRadius !== null && place.distanceKm !== undefined) {
        if (place.distanceKm > selectedRadius) {
          return false;
        }
      }

      return true;
    });
  }, [sortedByProximity, searchQuery, selectedRadius, selectedCuisine]);

  const paginatedPlaces = filteredPlaces.slice(0, visibleCount);
  const hasMore = filteredPlaces.length > visibleCount;

  const wantToVisitCount = places.filter((p) => p.visitStatus === 'want_to_visit').length;

  return (
    <div className="space-y-6">
      {/* Editorial Hero Banner */}
      <section className="relative rounded-4xl overflow-hidden bg-gradient-to-br from-forest-950 via-forest-900 to-forest-800 text-cream-100 p-6 sm:p-8 shadow-card-hover border border-forest-800/80">
        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-food-orange/20 text-food-honey border border-food-orange/30">
              <Sparkles className="w-3 h-3" />
              <span>Nearby Food Discovery</span>
            </span>
            <span className="text-[11px] font-medium text-sage-200 px-2.5 py-1 rounded-full bg-white/10">
              {wantToVisitCount} on wishlist &bull; {places.length} saved
            </span>
          </div>

          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-[1.12]">
            Good food near{' '}
            <span className="font-serif italic font-semibold text-food-honey">you.</span>
          </h2>

          <p className="text-xs sm:text-sm text-stone-300 leading-relaxed max-w-lg">
            Your saved Reels, Shorts, and trusted friend recommendations sorted by distance from{' '}
            <strong className="text-white">{currentCityName || 'Kochi'}</strong>.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-2.5">
            {onOpenAiModal && (
              <button
                onClick={onOpenAiModal}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold bg-food-orange hover:bg-food-darkOrange text-white shadow-soft transition-all active:scale-95 group"
              >
                <Sparkles className="w-4 h-4 text-food-honey group-hover:rotate-12 transition-transform" />
                <span>Magic AI Identify</span>
              </button>
            )}
            <button
              onClick={onRequestGPS}
              disabled={isGpsLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-xs font-bold bg-white/15 hover:bg-white/25 text-white backdrop-blur-md border border-white/20 transition-all active:scale-95"
            >
              <Compass className={`w-3.5 h-3.5 ${isGpsLoading ? 'animate-spin' : ''}`} />
              <span>{isGpsLoading ? 'Locating...' : 'Use My GPS'}</span>
            </button>
            <button
              onClick={onOpenAddModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-xs font-bold bg-white/10 hover:bg-white/20 text-stone-200 hover:text-white backdrop-blur-md border border-white/10 transition-all active:scale-95"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Manual Entry</span>
            </button>
          </div>
        </div>

        {/* Organic decorative radial glows */}
        <div className="absolute -right-12 -bottom-16 w-72 h-72 rounded-full bg-food-orange/15 blur-3xl pointer-events-none" />
        <div className="absolute right-20 -top-16 w-48 h-48 rounded-full bg-sage-400/10 blur-2xl pointer-events-none" />
      </section>

      {/* Geolocation Fallback Alert + Quick City Switcher */}
      {geoError && (
        <div className="p-4 rounded-2xl bg-amber-50/90 border border-amber-200 text-xs text-amber-900 space-y-2.5">
          <div className="flex items-center gap-2 font-semibold">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{geoError}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-amber-800 mr-1">Jump to hub:</span>
            {Object.entries(KERALA_CITY_CENTERS).map(([key, c]) => (
              <button
                key={key}
                onClick={() => onSelectCity(key)}
                className="px-3 py-1 rounded-full bg-white border border-amber-200 hover:bg-amber-100 text-[11px] font-semibold transition-colors"
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Closest Unvisited "Up Next Near You" Spotlight */}
      {closestUnvisited && !searchQuery && selectedRadius === null && selectedCuisine === 'all' && (
        <div
          onClick={() => onSelectPlace(closestUnvisited)}
          className="group relative bg-white rounded-3xl p-3.5 sm:p-4 border border-stone-200/80 shadow-soft hover:shadow-card transition-all cursor-pointer flex items-center gap-4"
        >
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden shrink-0 bg-cream-200">
            <img
              src={closestUnvisited.restaurant.coverImageUrl}
              alt={closestUnvisited.restaurant.name}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-0.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-food-darkOrange bg-food-lightOrange px-2 py-0.5 rounded-full">
                Next Up Nearby
              </span>
              {closestUnvisited.distanceKm !== undefined && (
                <span className="text-[11px] font-bold text-forest-800">
                  {formatDistance(closestUnvisited.distanceKm)} away
                </span>
              )}
            </div>
            <h3 className="font-extrabold text-sm sm:text-base text-forest-950 truncate group-hover:text-forest-700">
              {closestUnvisited.restaurant.name}
            </h3>
            <p className="text-xs text-stone-500 truncate mt-0.5">
              {closestUnvisited.restaurant.mustTryDishes?.[0]
                ? `Try ${closestUnvisited.restaurant.mustTryDishes[0]} • `
                : ''}
              {closestUnvisited.restaurant.address}, {closestUnvisited.restaurant.city}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={(e) => {
                e.stopPropagation();
                const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  `${closestUnvisited.restaurant.name} ${closestUnvisited.restaurant.address} ${closestUnvisited.restaurant.city}`
                )}`;
                window.open(gmapsUrl, '_blank', 'noopener,noreferrer');
              }}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-cream-200 hover:bg-cream-300 text-forest-950 transition-colors"
            >
              <Navigation className="w-3.5 h-3.5 text-food-orange" />
              <span>Go</span>
            </button>
            <div className="w-9 h-9 rounded-full bg-forest-900 text-white group-hover:bg-food-orange flex items-center justify-center transition-colors">
              <ChevronRight className="w-4 h-4" />
            </div>
          </div>
        </div>
      )}

      {/* Search & Distance Filters */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-stone-400 absolute left-4 top-3.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            placeholder="Search saved spots, biriyani, dosa, cafes..."
            aria-label="Search nearby saved spots"
            className="w-full pl-11 pr-14 py-3 rounded-2xl bg-white border border-stone-200/90 shadow-soft-sm focus:outline-none focus:ring-2 focus:ring-forest-700 text-sm placeholder:text-stone-400"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3.5 top-2.5 text-xs text-stone-500 hover:text-stone-800 font-bold px-2 py-1 rounded-lg hover:bg-stone-100"
            >
              Clear
            </button>
          )}
        </div>

        {/* Distance Radius Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none text-xs">
          <span className="text-stone-500 font-bold text-[11px] uppercase tracking-wider shrink-0 flex items-center gap-1">
            <MapPin className="w-3 h-3 text-food-orange" /> Radius:
          </span>
          {[
            { label: 'Any distance', value: null },
            { label: 'Within 2 km', value: 2 },
            { label: 'Within 5 km', value: 5 },
            { label: 'Within 10 km', value: 10 },
            { label: 'Within 25 km', value: 25 },
          ].map((item, idx) => {
            const isSelected = selectedRadius === item.value;
            return (
              <button
                key={idx}
                onClick={() => {
                  setSelectedRadius(item.value);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`px-3.5 py-1.5 rounded-full font-semibold shrink-0 transition-all active:scale-95 ${
                  isSelected
                    ? 'bg-forest-900 text-white shadow-soft-sm'
                    : 'bg-white text-stone-600 border border-stone-200 hover:bg-cream-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Cuisine Filter Pills */}
        {availableCuisines.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
            <button
              onClick={() => {
                setSelectedCuisine('all');
                setVisibleCount(PAGE_SIZE);
              }}
              className={`px-3 py-1.5 rounded-full font-semibold shrink-0 transition-all ${
                selectedCuisine === 'all'
                  ? 'bg-stone-800 text-white'
                  : 'bg-cream-200/80 text-stone-600 hover:bg-cream-300'
              }`}
            >
              All Cuisines
            </button>
            {availableCuisines.map((c) => (
              <button
                key={c}
                onClick={() => {
                  setSelectedCuisine(c);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`px-3 py-1.5 rounded-full font-semibold shrink-0 transition-all ${
                  selectedCuisine === c
                    ? 'bg-stone-800 text-white'
                    : 'bg-cream-200/80 text-stone-600 hover:bg-cream-300'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between text-xs text-stone-500 font-medium">
        <span>
          Showing <strong className="text-forest-950">{paginatedPlaces.length}</strong> of{' '}
          <strong className="text-forest-950">{filteredPlaces.length}</strong> spot
          {filteredPlaces.length === 1 ? '' : 's'}
          {selectedRadius !== null ? ` within ${selectedRadius} km` : ''}
        </span>
        <span className="text-[11px] text-stone-400">Sorted by proximity</span>
      </div>

      {/* Grid of Restaurant Cards */}
      {paginatedPlaces.length > 0 ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {paginatedPlaces.map((place) => (
              <RestaurantCard
                key={place.id}
                place={place}
                onClick={() => onSelectPlace(place)}
                onToggleFavorite={(e) => {
                  e.stopPropagation();
                  onToggleFavorite(place.id);
                }}
                onToggleVisited={(e) => {
                  e.stopPropagation();
                  onToggleVisited(place.id);
                }}
                onLogVisitClick={(e) => {
                  e.stopPropagation();
                  onLogVisit(place);
                }}
              />
            ))}
          </div>

          {hasMore && (
            <div className="flex justify-center pt-2">
              <button
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="px-6 py-2.5 rounded-2xl text-xs font-bold bg-white hover:bg-cream-200 text-forest-950 border border-stone-200 shadow-soft-sm transition-all active:scale-95"
              >
                Load More Spots ({filteredPlaces.length - paginatedPlaces.length} remaining)
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="text-center py-16 px-4 bg-white rounded-3xl border border-stone-200/80 shadow-soft-sm space-y-3">
          <div className="w-16 h-16 rounded-full bg-cream-200 text-forest-800 flex items-center justify-center mx-auto">
            <Compass className="w-8 h-8 text-food-orange" />
          </div>
          <h3 className="text-base font-bold text-forest-950">
            No saved food spots found in this radius
          </h3>
          <p className="text-xs text-stone-500 max-w-sm mx-auto">
            {selectedRadius !== null
              ? `No saved spots within ${selectedRadius} km of ${currentCityName || 'your location'}. Expand the radius or jump to another Kerala hub.`
              : 'Start by pasting a reel or adding a restaurant you want to visit.'}
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
            {selectedRadius !== null ? (
              <button
                onClick={() => setSelectedRadius(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-forest-900 text-cream-100 hover:bg-forest-800 transition-colors shadow-soft-sm"
              >
                Expand to Any Distance
              </button>
            ) : (
              <button
                onClick={onOpenAddModal}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-food-orange text-white hover:bg-food-darkOrange transition-colors shadow-soft-sm"
              >
                + Save First Restaurant
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
