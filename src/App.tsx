import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { ActiveTab, SavedPlace, Collection, SourceInput } from './types';
import { useGeolocation } from './hooks/useGeolocation';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { calculateDistanceKm } from './utils/distance';
import { parseShareTargetParams } from './services/socialUrlParser';
import { restaurantService, NewRestaurantInput } from './services/restaurantService';
import { offlineStorage } from './services/offlineStorage';
import { supabase, isSupabaseConfigured } from './services/supabaseClient';

import { ToastProvider, useToast } from './components/feedback/ToastProvider';
import { ErrorBoundary } from './components/feedback/ErrorBoundary';
import { TopHeader } from './components/navigation/TopHeader';
import { BottomNav } from './components/navigation/BottomNav';
import { DesktopSidebar } from './components/navigation/DesktopSidebar';

import { ExplorePage } from './pages/ExplorePage';
import { MapPage } from './pages/MapPage';
import { SavedPage } from './pages/SavedPage';
import { CollectionsPage } from './pages/CollectionsPage';
import { ProfilePage } from './pages/ProfilePage';

import { AddRestaurantModal } from './features/restaurants/AddRestaurantModal';
import { RestaurantDetailModal } from './features/restaurants/RestaurantDetailModal';
import { LogVisitModal } from './features/memory/LogVisitModal';
import { AuthModal } from './features/auth/AuthModal';
import { AiImportModal } from './features/aiIdentification/AiImportModal';

const FoodeeeContent: React.FC = () => {
  const { showToast } = useToast();
  const isOnline = useOnlineStatus();

  const [activeTab, setActiveTab] = useState<ActiveTab>('explore');
  const [places, setPlaces] = useState<SavedPlace[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Modals & Active selections
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [editingPlace, setEditingPlace] = useState<SavedPlace | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [selectedPlaceForDetail, setSelectedPlaceForDetail] = useState<SavedPlace | null>(null);
  const [selectedPlaceForLogVisit, setSelectedPlaceForLogVisit] = useState<SavedPlace | null>(null);
  const [prefilledShareUrl, setPrefilledShareUrl] = useState<string>('');
  const [prefilledShareNote, setPrefilledShareNote] = useState<string>('');
  const [installPromptEvent, setInstallPromptEvent] = useState<any>(null);

  // Authentication State
  const [userEmail, setUserEmail] = useState<string | undefined>(undefined);
  const [userId, setUserId] = useState<string | undefined>(undefined);

  // Geolocation Hook
  const {
    latitude: userLat,
    longitude: userLng,
    cityName: currentCityName,
    error: geoError,
    isLoading: isGpsLoading,
    requestCurrentLocation,
    setManualCity,
  } = useGeolocation();

  // Load initial data and setup Supabase Auth listener
  const refreshData = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const [fetchedPlaces, fetchedCollections] = await Promise.all([
        restaurantService.getSavedPlaces(),
        restaurantService.getCollections(),
      ]);
      setPlaces(fetchedPlaces);
      setCollections(fetchedCollections);
    } catch (err) {
      console.error('Error refreshing Foodeee data:', err);
      showToast('Could not load saved spots. Using local cache.', 'error');
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    refreshData(false);

    if (isSupabaseConfigured && supabase) {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session?.user) {
          setUserEmail(session.user.email);
          setUserId(session.user.id);
        }
      });

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        if (session?.user) {
          setUserEmail(session.user.email);
          setUserId(session.user.id);
        } else {
          setUserEmail(undefined);
          setUserId(undefined);
        }
        refreshData(false);
      });

      return () => {
        subscription.unsubscribe();
      };
    }
  }, [refreshData]);

  // PWA beforeinstallprompt listener
  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPromptEvent(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  // Handle Web Share Target params (?url=...&text=...&title=...)
  useEffect(() => {
    const sharedContent = parseShareTargetParams(new URLSearchParams(window.location.search));

    if (sharedContent.url) {
      setPrefilledShareUrl(sharedContent.url);
      setPrefilledShareNote(sharedContent.sharedText);
      // Directly launch the AI Social Identifier for automated extraction
      setIsAiModalOpen(true);
    }
  }, []);

  // Compute live proximity distance (km)
  const placesWithDistance = useMemo(() => {
    if (!userLat || !userLng) return places;

    return places.map((place) => {
      const dist = calculateDistanceKm(
        userLat,
        userLng,
        place.restaurant.latitude,
        place.restaurant.longitude
      );
      return {
        ...place,
        distanceKm: Math.round(dist * 10) / 10,
      };
    });
  }, [places, userLat, userLng]);

  // Keep detail modal synced with latest state
  const activePlaceInDetail = useMemo(() => {
    if (!selectedPlaceForDetail) return null;
    return (
      placesWithDistance.find((p) => p.id === selectedPlaceForDetail.id) ||
      selectedPlaceForDetail
    );
  }, [placesWithDistance, selectedPlaceForDetail]);

  // Actions
  const handleSaveRestaurant = async (
    data: NewRestaurantInput,
    editingPlaceId?: string
  ) => {
    if (editingPlaceId) {
      await restaurantService.updateSavedPlace(editingPlaceId, data);
      showToast(`Updated "${data.name}"!`);
    } else {
      await restaurantService.addRestaurant(data);
      showToast(`Saved "${data.name}" to your food vault!`);
    }
    setEditingPlace(null);
    await refreshData(true);
  };

  const handleToggleVisited = async (placeId: string) => {
    const updated = await restaurantService.toggleVisitStatus(placeId);
    if (updated) {
      showToast(
        updated.visitStatus === 'visited'
          ? `Marked "${updated.restaurant.name}" as Visited!`
          : `Moved "${updated.restaurant.name}" back to Want to Visit`,
        'info'
      );
    }
    await refreshData(true);
  };

  const handleToggleFavorite = async (placeId: string) => {
    const updated = await restaurantService.toggleFavorite(placeId);
    if (updated) {
      showToast(
        updated.isFavorite
          ? `Added "${updated.restaurant.name}" to Favorites`
          : `Removed "${updated.restaurant.name}" from Favorites`,
        'info'
      );
    }
    await refreshData(true);
  };

  const handleDeletePlace = async (placeId: string) => {
    await restaurantService.deleteSavedPlace(placeId);
    setSelectedPlaceForDetail(null);
    showToast('Removed restaurant from your saved vault', 'info');
    await refreshData(true);
  };

  const handleAddSourceToPlace = async (placeId: string, source: SourceInput) => {
    await restaurantService.addSourceToPlace(placeId, source);
    await refreshData(true);
  };

  const handleCreateCollection = async (
    name: string,
    description: string,
    icon: string,
    isPublic: boolean
  ) => {
    await restaurantService.createCollection(name, description, icon, isPublic);
    showToast(`Created collection "${name}"!`);
    await refreshData(true);
  };

  const handleUpdateCollection = async (
    collectionId: string,
    updates: { name: string; description: string; iconOrEmoji: string; isPublic: boolean }
  ) => {
    await restaurantService.updateCollection(collectionId, updates);
    showToast(`Updated collection "${updates.name}"`);
    await refreshData(true);
  };

  const handleDeleteCollection = async (collectionId: string) => {
    await restaurantService.deleteCollection(collectionId);
    showToast('Collection deleted', 'info');
    await refreshData(true);
  };

  const handleTogglePlaceInCollection = async (collectionId: string, placeId: string) => {
    await restaurantService.togglePlaceInCollection(collectionId, placeId);
    await refreshData(true);
  };

  const handleSaveVisit = async (
    restaurantId: string,
    visitData: {
      visitDate: string;
      orderedDishes: string[];
      spentAmount?: number;
      rating: number;
      wouldRevisit: boolean;
      notes?: string;
    }
  ) => {
    await restaurantService.logVisit(restaurantId, visitData);
    showToast('Food memory recorded!');
    await refreshData(true);
  };

  const handleResetData = () => {
    offlineStorage.resetDemoData();
    showToast('Demo data restored to Kerala hotspots', 'info');
    refreshData(true);
  };

  const handleSeedSampleData = async () => {
    await restaurantService.seedSampleDataToUserAccount();
    await refreshData(true);
  };

  const handleInstallApp = async () => {
    if (!installPromptEvent) return;
    installPromptEvent.prompt();
    await installPromptEvent.userChoice;
    setInstallPromptEvent(null);
  };

  const visitedCount = places.filter((p) => p.visitStatus === 'visited').length;

  return (
    <div className="min-h-screen flex flex-col bg-cream-100 text-stone-900 font-sans selection:bg-food-lightOrange selection:text-food-orange">
      {/* Top Header */}
      <TopHeader
        currentCityName={currentCityName}
        onSelectCity={setManualCity}
        onRequestGPS={requestCurrentLocation}
        isGpsLoading={isGpsLoading}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onOpenAddModal={() => {
          setEditingPlace(null);
          setIsAddModalOpen(true);
        }}
        onOpenAiModal={() => setIsAiModalOpen(true)}
        userEmail={userEmail}
        isOnline={isOnline}
      />

      <div className="flex-1 flex max-w-7xl w-full mx-auto">
        {/* Desktop Sidebar */}
        <DesktopSidebar
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onOpenAddModal={() => {
            setEditingPlace(null);
            setIsAddModalOpen(true);
          }}
          onOpenAiModal={() => setIsAiModalOpen(true)}
          savedCount={places.length}
          visitedCount={visitedCount}
          collectionsCount={collections.length}
        />

        {/* Main Content Area */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-safe md:pb-8 max-w-5xl w-full">
          {isLoading ? (
            <div className="space-y-6 animate-pulse">
              <div className="h-44 rounded-4xl bg-forest-900/15" />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-72 rounded-3xl bg-white border border-stone-200/70 p-4 space-y-3"
                  >
                    <div className="h-36 rounded-2xl bg-cream-200" />
                    <div className="h-4 w-2/3 rounded bg-cream-200" />
                    <div className="h-3 w-full rounded bg-cream-200/70" />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
              {activeTab === 'explore' && (
                <ExplorePage
                  places={placesWithDistance}
                  userLat={userLat}
                  userLng={userLng}
                  currentCityName={currentCityName}
                  geoError={geoError}
                  onSelectCity={setManualCity}
                  onRequestGPS={requestCurrentLocation}
                  isGpsLoading={isGpsLoading}
                  onSelectPlace={(place) => setSelectedPlaceForDetail(place)}
                  onToggleFavorite={handleToggleFavorite}
                  onToggleVisited={handleToggleVisited}
                  onLogVisit={(place) => setSelectedPlaceForLogVisit(place)}
                  onOpenAddModal={() => {
                    setEditingPlace(null);
                    setIsAddModalOpen(true);
                  }}
                  onOpenAiModal={() => setIsAiModalOpen(true)}
                />
              )}

              {activeTab === 'map' && (
                <MapPage
                  places={placesWithDistance}
                  userLat={userLat}
                  userLng={userLng}
                  currentCityName={currentCityName}
                  onRequestGPS={requestCurrentLocation}
                  isGpsLoading={isGpsLoading}
                  onSelectPlace={(place) => setSelectedPlaceForDetail(place)}
                  onToggleFavorite={handleToggleFavorite}
                  onToggleVisited={handleToggleVisited}
                  onLogVisit={(place) => setSelectedPlaceForLogVisit(place)}
                  onOpenAddModal={() => {
                    setEditingPlace(null);
                    setIsAddModalOpen(true);
                  }}
                />
              )}

              {activeTab === 'saved' && (
                <SavedPage
                  places={placesWithDistance}
                  onSelectPlace={(place) => setSelectedPlaceForDetail(place)}
                  onToggleFavorite={handleToggleFavorite}
                  onToggleVisited={handleToggleVisited}
                  onLogVisit={(place) => setSelectedPlaceForLogVisit(place)}
                  onOpenAddModal={() => {
                    setEditingPlace(null);
                    setIsAddModalOpen(true);
                  }}
                />
              )}

              {activeTab === 'collections' && (
                <CollectionsPage
                  collections={collections}
                  places={placesWithDistance}
                  onCreateCollection={handleCreateCollection}
                  onUpdateCollection={handleUpdateCollection}
                  onDeleteCollection={handleDeleteCollection}
                  onTogglePlaceInCollection={handleTogglePlaceInCollection}
                  onSelectPlace={(place) => setSelectedPlaceForDetail(place)}
                  onToggleFavorite={handleToggleFavorite}
                  onToggleVisited={handleToggleVisited}
                  onLogVisit={(place) => setSelectedPlaceForLogVisit(place)}
                />
              )}

              {activeTab === 'profile' && (
                <ProfilePage
                  places={placesWithDistance}
                  collections={collections}
                  userEmail={userEmail}
                  onOpenAuth={() => setIsAuthModalOpen(true)}
                  onResetData={handleResetData}
                  onSeedSampleData={handleSeedSampleData}
                  onSelectPlace={(place) => setSelectedPlaceForDetail(place)}
                  installPromptEvent={installPromptEvent}
                  onInstallApp={handleInstallApp}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <BottomNav
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenAddModal={() => {
          setEditingPlace(null);
          setIsAddModalOpen(true);
        }}
        onOpenAiModal={() => setIsAiModalOpen(true)}
      />

      {/* Add / Edit Restaurant Modal */}
      <AddRestaurantModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setEditingPlace(null);
          setPrefilledShareUrl('');
          setPrefilledShareNote('');
        }}
        onSave={handleSaveRestaurant}
        collections={collections}
        existingPlaces={places}
        prefilledUrl={prefilledShareUrl}
        prefilledNote={prefilledShareNote}
        editingPlace={editingPlace}
        onOpenAiModal={() => setIsAiModalOpen(true)}
      />

      {/* AI Social Restaurant Identifier Modal */}
      <AiImportModal
        isOpen={isAiModalOpen}
        onClose={() => {
          setIsAiModalOpen(false);
          setPrefilledShareUrl('');
          setPrefilledShareNote('');
        }}
        onSaved={async (newPlaces) => {
          await refreshData(true);
          setActiveTab('map');
          if (newPlaces && newPlaces.length > 0) {
            setSelectedPlaceForDetail(newPlaces[0]);
          }
        }}
        existingPlaces={places}
        collections={collections}
        prefilledUrl={prefilledShareUrl}
        prefilledCaption={prefilledShareNote}
      />

      {/* Restaurant Detail Modal */}
      <RestaurantDetailModal
        place={activePlaceInDetail}
        collections={collections}
        isOpen={Boolean(selectedPlaceForDetail)}
        onClose={() => setSelectedPlaceForDetail(null)}
        onToggleFavorite={handleToggleFavorite}
        onToggleVisited={handleToggleVisited}
        onDeletePlace={handleDeletePlace}
        onEditPlace={(place) => {
          setSelectedPlaceForDetail(null);
          setEditingPlace(place);
          setIsAddModalOpen(true);
        }}
        onOpenLogVisit={(place) => setSelectedPlaceForLogVisit(place)}
        onToggleCollection={handleTogglePlaceInCollection}
        onAddSource={handleAddSourceToPlace}
      />

      {/* Log Visit Modal */}
      <LogVisitModal
        place={selectedPlaceForLogVisit}
        isOpen={Boolean(selectedPlaceForLogVisit)}
        onClose={() => setSelectedPlaceForLogVisit(null)}
        onSaveVisit={handleSaveVisit}
      />

      {/* Authentication Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        userEmail={userEmail}
        onSignOut={() => {
          if (userId) {
            offlineStorage.clearUserCache(userId);
          }
          if (isSupabaseConfigured && supabase) {
            supabase.auth.signOut();
          }
          setUserEmail(undefined);
          setUserId(undefined);
          showToast('Signed out cleanly', 'info');
        }}
        onSignInSuccess={(email) => {
          setUserEmail(email);
          showToast(`Signed in as ${email}`);
        }}
      />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <FoodeeeContent />
      </ToastProvider>
    </ErrorBoundary>
  );
};
