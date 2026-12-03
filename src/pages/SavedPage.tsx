import React, { useState, useMemo } from 'react';
import {
  Bookmark,
  Search,
  ArrowUpDown,
  LayoutGrid,
  List,
  Plus,
} from 'lucide-react';
import { SavedPlace } from '../types';
import { RestaurantCard } from '../features/restaurants/RestaurantCard';

interface SavedPageProps {
  places: SavedPlace[];
  onSelectPlace: (place: SavedPlace) => void;
  onToggleFavorite: (placeId: string) => void;
  onToggleVisited: (placeId: string) => void;
  onLogVisit: (place: SavedPlace) => void;
  onOpenAddModal: () => void;
}

const PAGE_SIZE = 9;

export const SavedPage: React.FC<SavedPageProps> = ({
  places,
  onSelectPlace,
  onToggleFavorite,
  onToggleVisited,
  onLogVisit,
  onOpenAddModal,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [tabFilter, setTabFilter] = useState<'all' | 'want_to_visit' | 'visited' | 'favorite'>('all');
  const [cityFilter, setCityFilter] = useState<string>('all');
  const [cuisineFilter, setCuisineFilter] = useState<string>('all');
  const [priceFilter, setPriceFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'name' | 'distance' | 'rating'>('newest');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const availableCities = useMemo(() => {
    const set = new Set<string>();
    places.forEach((p) => {
      if (p.restaurant.city) set.add(p.restaurant.city);
    });
    return Array.from(set).sort();
  }, [places]);

  const availableCuisines = useMemo(() => {
    const set = new Set<string>();
    places.forEach((p) => {
      if (p.restaurant.cuisine) set.add(p.restaurant.cuisine);
    });
    return Array.from(set).sort();
  }, [places]);

  const filteredPlaces = useMemo(() => {
    return places
      .filter((place) => {
        if (tabFilter === 'want_to_visit' && place.visitStatus !== 'want_to_visit') return false;
        if (tabFilter === 'visited' && place.visitStatus !== 'visited') return false;
        if (tabFilter === 'favorite' && !place.isFavorite) return false;

        if (cityFilter !== 'all' && place.restaurant.city !== cityFilter) return false;
        if (cuisineFilter !== 'all' && place.restaurant.cuisine !== cuisineFilter) return false;
        if (priceFilter !== 'all' && place.restaurant.priceRange !== priceFilter) return false;

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchesName = place.restaurant.name.toLowerCase().includes(q);
          const matchesCuisine = place.restaurant.cuisine.toLowerCase().includes(q);
          const matchesCity = place.restaurant.city.toLowerCase().includes(q);
          const matchesNotes = place.personalNotes?.toLowerCase().includes(q);
          const matchesDishes = place.restaurant.mustTryDishes?.some((d) =>
            d.toLowerCase().includes(q)
          );
          if (!matchesName && !matchesCuisine && !matchesCity && !matchesNotes && !matchesDishes) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'newest') {
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
        if (sortBy === 'name') {
          return a.restaurant.name.localeCompare(b.restaurant.name);
        }
        if (sortBy === 'distance') {
          if (a.distanceKm !== undefined && b.distanceKm !== undefined) {
            return a.distanceKm - b.distanceKm;
          }
          return 0;
        }
        if (sortBy === 'rating') {
          return (b.personalRating || 0) - (a.personalRating || 0);
        }
        return 0;
      });
  }, [places, tabFilter, cityFilter, cuisineFilter, priceFilter, searchQuery, sortBy]);

  const paginatedPlaces = filteredPlaces.slice(0, visibleCount);
  const hasMore = filteredPlaces.length > visibleCount;

  return (
    <div className="space-y-5">
      {/* Page Title & Count */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-food-orange block mb-0.5">
            Personal Vault
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-forest-950 tracking-tight">
            Saved{' '}
            <span className="font-serif italic font-semibold text-forest-700">food spots</span>
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            {places.length} curated recommendation{places.length === 1 ? '' : 's'} ready to taste
          </p>
        </div>

        <button
          onClick={onOpenAddModal}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-xs font-bold bg-forest-900 hover:bg-forest-800 text-cream-100 shadow-soft transition-all active:scale-95"
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.75]" />
          <span>Add Recommendation</span>
        </button>
      </div>

      {/* Segmented Status Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none bg-cream-200/80 p-1.5 rounded-2xl border border-stone-200/70">
        {[
          { id: 'all', label: 'All Saved', count: places.length },
          {
            id: 'want_to_visit',
            label: 'Want to Visit',
            count: places.filter((p) => p.visitStatus === 'want_to_visit').length,
          },
          {
            id: 'visited',
            label: 'Visited',
            count: places.filter((p) => p.visitStatus === 'visited').length,
          },
          {
            id: 'favorite',
            label: 'Favorites',
            count: places.filter((p) => p.isFavorite).length,
          },
        ].map((tab) => {
          const isSelected = tabFilter === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setTabFilter(tab.id as any);
                setVisibleCount(PAGE_SIZE);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ${
                isSelected
                  ? 'bg-white text-forest-950 shadow-soft-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ${
                  isSelected
                    ? 'bg-food-lightOrange text-food-darkOrange'
                    : 'bg-stone-200/70 text-stone-600'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filter, Search, Sort & Grid/List Bar */}
      <div className="bg-white p-3.5 rounded-3xl border border-stone-200/80 shadow-soft-sm space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder="Search by restaurant name, dish, or notes..."
              aria-label="Search saved spots"
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-cream-50 border border-stone-200 focus:outline-none focus:ring-2 focus:ring-forest-700"
            />
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2">
            <div className="flex items-center gap-2">
              <ArrowUpDown className="w-3.5 h-3.5 text-stone-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                aria-label="Sort saved places"
                className="text-xs px-2.5 py-2 rounded-xl bg-cream-50 border border-stone-200 font-semibold text-stone-700 focus:outline-none focus:ring-2 focus:ring-forest-700"
              >
                <option value="newest">Recently Saved</option>
                <option value="name">Name (A–Z)</option>
                <option value="distance">Nearest to You</option>
                <option value="rating">Highest Rated</option>
              </select>
            </div>

            <div className="flex items-center bg-cream-200/80 p-1 rounded-xl border border-stone-200/60">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-lg transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-white text-forest-900 shadow-sm'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
                title="Grid View"
                aria-label="Grid View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded-lg transition-colors ${
                  viewMode === 'list'
                    ? 'bg-white text-forest-900 shadow-sm'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
                title="List View"
                aria-label="List View"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Secondary Filters */}
        <div className="flex flex-wrap items-center gap-2 pt-2.5 text-xs border-t border-stone-100">
          <span className="text-stone-400 font-bold text-[11px] uppercase tracking-wider">
            Filter:
          </span>

          <select
            value={cityFilter}
            onChange={(e) => {
              setCityFilter(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            aria-label="Filter by city"
            className="text-xs px-2.5 py-1.5 rounded-xl bg-cream-100 border border-stone-200 text-stone-700 font-semibold"
          >
            <option value="all">All Cities</option>
            {availableCities.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>

          <select
            value={cuisineFilter}
            onChange={(e) => {
              setCuisineFilter(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            aria-label="Filter by cuisine"
            className="text-xs px-2.5 py-1.5 rounded-xl bg-cream-100 border border-stone-200 text-stone-700 font-semibold max-w-[170px]"
          >
            <option value="all">All Cuisines</option>
            {availableCuisines.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={priceFilter}
            onChange={(e) => {
              setPriceFilter(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            aria-label="Filter by price range"
            className="text-xs px-2.5 py-1.5 rounded-xl bg-cream-100 border border-stone-200 text-stone-700 font-semibold"
          >
            <option value="all">All Prices</option>
            <option value="₹">₹ (Budget)</option>
            <option value="₹₹">₹₹ (Moderate)</option>
            <option value="₹₹₹">₹₹₹ (Premium)</option>
            <option value="₹₹₹₹">₹₹₹₹ (Fine Dine)</option>
          </select>

          {(cityFilter !== 'all' ||
            cuisineFilter !== 'all' ||
            priceFilter !== 'all' ||
            searchQuery) && (
            <button
              onClick={() => {
                setCityFilter('all');
                setCuisineFilter('all');
                setPriceFilter('all');
                setSearchQuery('');
              }}
              className="text-[11px] font-bold text-food-orange hover:underline ml-auto"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Places Grid or List */}
      {paginatedPlaces.length > 0 ? (
        <>
          <div
            className={
              viewMode === 'grid'
                ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5'
                : 'flex flex-col gap-3'
            }
          >
            {paginatedPlaces.map((place) => (
              <RestaurantCard
                key={place.id}
                place={place}
                variant={viewMode}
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
                Load More ({filteredPlaces.length - paginatedPlaces.length} remaining)
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="text-center py-16 px-4 bg-white rounded-3xl border border-stone-200/80 shadow-soft-sm space-y-3">
          <div className="w-16 h-16 rounded-full bg-cream-200 text-forest-800 flex items-center justify-center mx-auto">
            <Bookmark className="w-8 h-8 text-food-orange" />
          </div>
          <h3 className="text-base font-bold text-forest-950">No matching restaurants</h3>
          <p className="text-xs text-stone-500 max-w-sm mx-auto">
            Try adjusting your search criteria or add another recommendation from your social feeds.
          </p>
          <div className="pt-2">
            <button
              onClick={onOpenAddModal}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-forest-900 text-cream-100 hover:bg-forest-800 transition-colors shadow-soft-sm"
            >
              + Add Recommendation
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
