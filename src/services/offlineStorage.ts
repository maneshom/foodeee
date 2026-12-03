import { SavedPlace, Collection, VisitRecord } from '../types';
import { SAMPLE_SAVED_PLACES, SAMPLE_COLLECTIONS } from '../data/sampleKeralaRestaurants';

const keyFor = (base: string, scope: string) => `foodeee_${base}_${scope}_v1`;

const SAMPLE_VISITS: VisitRecord[] = [
  {
    id: 'visit-1',
    userId: 'demo-user-id',
    restaurantId: 'rest-kochi-1',
    visitDate: '2025-01-28',
    orderedDishes: ['Dum Mutton Biriyani', 'Date Lime Pickle', 'Lime Tea'],
    spentAmount: 720,
    currency: 'INR',
    rating: 5,
    wouldRevisit: true,
    notes: 'Phenomenal aroma and melt-in-mouth mutton. Get there before 1:00 PM to avoid the rush.',
    createdAt: '2025-01-28T18:00:00Z',
  },
  {
    id: 'visit-2',
    userId: 'demo-user-id',
    restaurantId: 'rest-calicut-1',
    visitDate: '2025-01-20',
    orderedDishes: ['Malabar Biriyani', 'Aykoora Mango Fish Curry', 'Elaneer Payasam'],
    spentAmount: 940,
    currency: 'INR',
    rating: 5,
    wouldRevisit: true,
    notes: 'Classic Calicut perfection. Service was fast even during peak lunch.',
    createdAt: '2025-01-20T19:30:00Z',
  },
];

export const offlineStorage = {
  loadSavedPlaces(scope = 'demo'): SavedPlace[] {
    try {
      const stored = localStorage.getItem(keyFor('saved_places', scope));
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn('Failed reading saved places from storage:', e);
    }
    if (scope === 'demo') {
      this.saveSavedPlaces(SAMPLE_SAVED_PLACES, 'demo');
      return SAMPLE_SAVED_PLACES;
    }
    return [];
  },

  saveSavedPlaces(places: SavedPlace[], scope = 'demo'): void {
    try {
      localStorage.setItem(keyFor('saved_places', scope), JSON.stringify(places));
    } catch (e) {
      console.error('Failed writing saved places to storage:', e);
    }
  },

  loadCollections(scope = 'demo'): Collection[] {
    try {
      const stored = localStorage.getItem(keyFor('collections', scope));
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn('Failed reading collections from storage:', e);
    }
    if (scope === 'demo') {
      this.saveCollections(SAMPLE_COLLECTIONS, 'demo');
      return SAMPLE_COLLECTIONS;
    }
    return [];
  },

  saveCollections(collections: Collection[], scope = 'demo'): void {
    try {
      localStorage.setItem(keyFor('collections', scope), JSON.stringify(collections));
    } catch (e) {
      console.error('Failed writing collections to storage:', e);
    }
  },

  loadVisits(scope = 'demo'): VisitRecord[] {
    try {
      const stored = localStorage.getItem(keyFor('visits', scope));
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn('Failed reading visits from storage:', e);
    }
    if (scope === 'demo') {
      this.saveVisits(SAMPLE_VISITS, 'demo');
      return SAMPLE_VISITS;
    }
    return [];
  },

  saveVisits(visits: VisitRecord[], scope = 'demo'): void {
    try {
      localStorage.setItem(keyFor('visits', scope), JSON.stringify(visits));
    } catch (e) {
      console.error('Failed writing visits to storage:', e);
    }
  },

  clearUserCache(scope: string): void {
    if (scope === 'demo') return;
    localStorage.removeItem(keyFor('saved_places', scope));
    localStorage.removeItem(keyFor('collections', scope));
    localStorage.removeItem(keyFor('visits', scope));
  },

  resetDemoData(): void {
    localStorage.removeItem(keyFor('saved_places', 'demo'));
    localStorage.removeItem(keyFor('collections', 'demo'));
    localStorage.removeItem(keyFor('visits', 'demo'));
    // Clean legacy v1 un-scoped keys if present
    localStorage.removeItem('foodeee_saved_places_v1');
    localStorage.removeItem('foodeee_collections_v1');
    localStorage.removeItem('foodeee_visits_v1');
  },
};
