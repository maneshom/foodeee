import React, { useState, useMemo } from 'react';
import {
  Map as MapIcon,
  List,
  Search,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  Circle,
  Compass,
  X,
  MapPin,
  Maximize2,
  Navigation,
} from 'lucide-react';
import { SavedPlace } from '../types';
import { LeafletMap } from '../features/maps/LeafletMap';
import { RestaurantCard } from '../features/restaurants/RestaurantCard';
import { formatDistance } from '../utils/distance';

interface MapPageProps {
  places: SavedPlace[];
  userLat: number | null;
  userLng: number | null;
  currentCityName: string | null;
  onRequestGPS: () => void;
  isGpsLoading: boolean;
  onSelectPlace: (place: SavedPlace) => void;
  onToggleFavorite: (placeId: string) => void;
  onToggleVisited: (placeId: string) => void;
  onLogVisit: (place: SavedPlace) => void;
  onOpenAddModal: () => void;
}

export const MapPage: React.FC<MapPageProps> = ({
  places,
  userLat,
  userLng,
  currentCityName,
  onRequestGPS,
  isGpsLoading,
  onSelectPlace,
  onToggleFavorite,
  onToggleVisited,
  onLogVisit,
  onOpenAddModal,
}) => {
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [mapSearch, setMapSearch] = useState('');
  const [selectedPlace, setSelectedPlace] = useState<SavedPlace | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'want_to_visit' | 'visited'>('all');
  const [radiusKm, setRadiusKm] = useState<number | null>(null);
  const [fitBoundsTrigger, setFitBoundsTrigger] = useState(0);

  const visiblePlaces = useMemo(() => {
    return places.filter((p) => {
      if (statusFilter !== 'all' && p.visitStatus !== statusFilter) {
        return false;
      }
      if (radiusKm !== null && p.distanceKm !== undefined && p.distanceKm > radiusKm) {
        return false;
      }
      if (mapSearch.trim()) {
        const q = mapSearch.toLowerCase();
        const matchesName = p.restaurant.name.toLowerCase().includes(q);
        const matchesCity = p.restaurant.city.toLowerCase().includes(q);
        const matchesCuisine = p.restaurant.cuisine.toLowerCase().includes(q);
        const matchesAddress = p.restaurant.address.toLowerCase().includes(q);
        if (!matchesName && !matchesCity && !matchesCuisine && !matchesAddress) {
          return false;
        }
      }
      return true;
    });
  }, [places, statusFilter, radiusKm, mapSearch]);

  const activeSelected = useMemo(() => {
    if (!selectedPlace) return null;
    return visiblePlaces.find((p) => p.id === selectedPlace.id) || null;
  }, [visiblePlaces, selectedPlace]);

  const cyclePin = (direction: -1 | 1) => {
    if (visiblePlaces.length === 0) return;
    if (!activeSelected) {
      setSelectedPlace(visiblePlaces[0]);
      return;
    }
    const idx = visiblePlaces.findIndex((p) => p.id === activeSelected.id);
    const nextIdx = (idx + direction + visiblePlaces.length) % visiblePlaces.length;
    setSelectedPlace(visiblePlaces[nextIdx]);
  };

  const centerLat = activeSelected
    ? activeSelected.restaurant.latitude
    : userLat || (visiblePlaces.length > 0 ? visiblePlaces[0].restaurant.latitude : 9.9656);

  const centerLng = activeSelected
    ? activeSelected.restaurant.longitude
    : userLng || (visiblePlaces.length > 0 ? visiblePlaces[0].restaurant.longitude : 76.2421);

  return (
    <div className="space-y-3">
      {/* Top Bar: Search, Status Filter, Radius & View Mode Switch */}
      <div className="bg-white p-3.5 rounded-3xl border border-stone-200/80 shadow-soft-sm space-y-2.5">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-2.5" />
            <input
              type="text"
              value={mapSearch}
              onChange={(e) => setMapSearch(e.target.value)}
              placeholder="Search places, city, or cuisine on map..."
              aria-label="Search places on map"
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-cream-50 border border-stone-200 focus:outline-none focus:ring-2 focus:ring-forest-700"
            />
          </div>

          {/* Status Filters & View Toggle */}
          <div className="flex items-center justify-between sm:justify-end gap-2">
            <div className="flex items-center bg-cream-200/80 p-1 rounded-xl text-xs font-semibold">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-2.5 py-1.5 rounded-lg transition-all ${
                  statusFilter === 'all'
                    ? 'bg-forest-900 text-white shadow-sm'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                All ({places.length})
              </button>
              <button
                onClick={() => setStatusFilter('want_to_visit')}
                className={`px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1 ${
                  statusFilter === 'want_to_visit'
                    ? 'bg-food-orange text-white shadow-sm'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Circle className="w-2.5 h-2.5 fill-current" />
                <span className="hidden xs:inline">Want to Visit</span>
                <span className="xs:hidden">To Visit</span>
              </button>
              <button
                onClick={() => setStatusFilter('visited')}
                className={`px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1 ${
                  statusFilter === 'visited'
                    ? 'bg-forest-900 text-white shadow-sm'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                <span>Visited</span>
              </button>
            </div>

            {/* Map / List View Switcher */}
            <div className="flex items-center bg-cream-200/80 p-1 rounded-xl border border-stone-200/60">
              <button
                onClick={() => setViewMode('map')}
                className={`p-1.5 rounded-lg transition-colors ${
                  viewMode === 'map'
                    ? 'bg-white text-forest-900 shadow-sm'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
                title="Map View"
                aria-label="Map View"
              >
                <MapIcon className="w-4 h-4" />
              </button>
              <button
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

        {/* Distance Nearby Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none text-[11px] border-t border-stone-100 pt-2">
          <span className="text-stone-500 font-bold uppercase tracking-wider shrink-0 flex items-center gap-1 mr-1">
            <MapPin className="w-3 h-3 text-food-orange" /> Near {currentCityName || 'You'}:
          </span>
          {[
            { label: 'All distances', val: null },
            { label: '2 km', val: 2 },
            { label: '5 km', val: 5 },
            { label: '10 km', val: 10 },
            { label: '25 km', val: 25 },
          ].map((opt, idx) => (
            <button
              key={idx}
              onClick={() => setRadiusKm(opt.val)}
              className={`px-2.5 py-1 rounded-full font-semibold shrink-0 transition-colors ${
                radiusKm === opt.val
                  ? 'bg-forest-900 text-white'
                  : 'bg-cream-100 text-stone-600 hover:bg-cream-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Area */}
      {viewMode === 'map' ? (
        <div className="relative h-[calc(100vh-250px)] md:h-[calc(100vh-220px)] min-h-[450px] flex flex-col">
          <div className="flex-1 w-full h-full">
            <LeafletMap
              places={visiblePlaces}
              centerLat={centerLat}
              centerLng={centerLng}
              zoom={activeSelected ? 14 : radiusKm ? 12 : 11}
              userLat={userLat}
              userLng={userLng}
              selectedPlaceId={activeSelected?.id}
              fitBoundsTrigger={fitBoundsTrigger}
              onSelectPlace={(p) => setSelectedPlace(p)}
              onOpenDetails={(p) => onSelectPlace(p)}
            />
          </div>

          {/* Floating Map Controls (Top-Left below Legend) */}
          <div className="absolute top-12 left-3 z-20 flex items-center gap-2">
            <button
              onClick={() => {
                setSelectedPlace(null);
                onRequestGPS();
              }}
              disabled={isGpsLoading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/95 hover:bg-white backdrop-blur-md text-xs font-bold text-forest-950 shadow-soft border border-stone-200/80 transition-all active:scale-95"
              title="Use Current GPS Location"
            >
              <Compass
                className={`w-3.5 h-3.5 text-food-orange ${isGpsLoading ? 'animate-spin' : ''}`}
              />
              <span>{isGpsLoading ? 'Locating...' : 'My Location'}</span>
            </button>

            {visiblePlaces.length > 1 && (
              <button
                onClick={() => {
                  setSelectedPlace(null);
                  setFitBoundsTrigger((n) => n + 1);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/95 hover:bg-white backdrop-blur-md text-xs font-bold text-forest-950 shadow-soft border border-stone-200/80 transition-all active:scale-95"
                title="Show all visible pins"
              >
                <Maximize2 className="w-3.5 h-3.5 text-forest-700" />
                <span className="hidden xs:inline">Fit All ({visiblePlaces.length})</span>
              </button>
            )}
          </div>

          {/* Interactive Bottom Selected Card Floating Preview */}
          {activeSelected && (
            <div className="absolute bottom-4 left-3 right-3 sm:left-auto sm:right-4 sm:w-[400px] z-20 animate-sheet-up">
              <div
                onClick={() => onSelectPlace(activeSelected)}
                className="relative bg-white/98 backdrop-blur-xl rounded-3xl p-3.5 shadow-card-hover border border-stone-200/90 flex items-center gap-3.5 cursor-pointer hover:border-forest-600 transition-all group"
              >
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedPlace(null);
                  }}
                  className="absolute -top-2.5 -right-2 w-7 h-7 rounded-full bg-white shadow-soft border border-stone-200 flex items-center justify-center text-stone-500 hover:text-stone-900"
                  aria-label="Close preview"
                >
                  <X className="w-3.5 h-3.5" />
                </button>

                <img
                  src={activeSelected.restaurant.coverImageUrl}
                  alt={activeSelected.restaurant.name}
                  className="w-20 h-20 rounded-2xl object-cover shrink-0 bg-cream-200"
                />

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-forest-700 truncate">
                      {activeSelected.restaurant.cuisine}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                        activeSelected.visitStatus === 'visited'
                          ? 'bg-forest-100 text-forest-900'
                          : 'bg-food-lightOrange text-food-darkOrange'
                      }`}
                    >
                      {activeSelected.visitStatus === 'visited' ? 'Visited' : 'Want to Visit'}
                    </span>
                  </div>

                  <h4 className="font-extrabold text-sm text-forest-950 truncate mt-0.5 group-hover:text-forest-700">
                    {activeSelected.restaurant.name}
                  </h4>

                  <p className="text-[11px] text-stone-500 truncate">
                    {activeSelected.restaurant.address}, {activeSelected.restaurant.city}
                  </p>

                  <div className="flex items-center justify-between mt-1.5 pt-1 border-t border-stone-100">
                    <span className="text-[11px] font-bold text-food-orange">
                      {activeSelected.distanceKm !== undefined
                        ? `${formatDistance(activeSelected.distanceKm)} away`
                        : activeSelected.restaurant.priceRange}
                    </span>

                    <div className="flex items-center gap-1">
                      {visiblePlaces.length > 1 && (
                        <>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              cyclePin(-1);
                            }}
                            className="w-6 h-6 rounded-full bg-cream-100 hover:bg-cream-200 flex items-center justify-center text-stone-600"
                            title="Previous restaurant"
                            aria-label="Previous restaurant"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              cyclePin(1);
                            }}
                            className="w-6 h-6 rounded-full bg-cream-100 hover:bg-cream-200 flex items-center justify-center text-stone-600"
                            title="Next restaurant"
                            aria-label="Next restaurant"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                            `${activeSelected.restaurant.name} ${activeSelected.restaurant.address} ${activeSelected.restaurant.city}`
                          )}`;
                          window.open(gmapsUrl, '_blank', 'noopener,noreferrer');
                        }}
                        className="w-6 h-6 rounded-full bg-forest-50 hover:bg-forest-100 flex items-center justify-center text-forest-800"
                        title="Open Google Maps directions"
                        aria-label="Open Google Maps directions"
                      >
                        <Navigation className="w-3 h-3" />
                      </button>
                      <div className="w-6 h-6 rounded-full bg-forest-900 group-hover:bg-food-orange text-white flex items-center justify-center transition-colors">
                        <ChevronRight className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : visiblePlaces.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {visiblePlaces.map((place) => (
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
      ) : (
        <div className="text-center py-14 px-4 bg-white rounded-3xl border border-stone-200 space-y-3">
          <p className="text-sm font-bold text-forest-950">No restaurants match the map filters</p>
          <div className="flex items-center justify-center gap-2">
            <button
              onClick={() => {
                setStatusFilter('all');
                setRadiusKm(null);
                setMapSearch('');
              }}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-forest-900 text-cream-100"
            >
              Reset Map Filters
            </button>
            <button
              onClick={onOpenAddModal}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-cream-200 text-forest-950"
            >
              + Add Restaurant
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
