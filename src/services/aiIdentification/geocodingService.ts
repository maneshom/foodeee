import type { LocationBranch, LocationSource } from '../../types/index.ts';
import { KERALA_CITY_CENTERS } from '../../utils/distance.ts';

interface NominatimResult {
  place_id: number;
  lat: string;
  lon: string;
  display_name: string;
  type?: string;
  class?: string;
  address?: {
    road?: string;
    suburb?: string;
    neighbourhood?: string;
    city?: string;
    town?: string;
    village?: string;
    state?: string;
    country?: string;
    postcode?: string;
  };
}

const GEOCODE_CACHE_KEY = 'foodeee_osm_geocode_cache_v2';
let lastNominatimCallTime = 0;

function getCachedGeocode(query: string): LocationBranch[] | null {
  try {
    const raw = localStorage.getItem(GEOCODE_CACHE_KEY);
    if (!raw) return null;
    const cache = JSON.parse(raw);
    return cache[query.toLowerCase().trim()] || null;
  } catch {
    return null;
  }
}

function setCachedGeocode(query: string, branches: LocationBranch[]) {
  try {
    const raw = localStorage.getItem(GEOCODE_CACHE_KEY);
    const cache = raw ? JSON.parse(raw) : {};
    cache[query.toLowerCase().trim()] = branches;
    localStorage.setItem(GEOCODE_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage quota
  }
}

/**
 * Ensures Nominatim rate limit (minimum 1 second between API calls).
 */
async function rateLimitNominatim(): Promise<void> {
  const now = Date.now();
  const timeSinceLast = now - lastNominatimCallTime;
  if (timeSinceLast < 1100) {
    await new Promise((resolve) => setTimeout(resolve, 1100 - timeSinceLast));
  }
  lastNominatimCallTime = Date.now();
}

/**
 * Searches OpenStreetMap Nominatim for restaurant locations and potential branches.
 * Complies strictly with OSM usage policy.
 */
export async function searchOsmLocations(
  name: string,
  city: string,
  locality?: string
): Promise<{ branches: LocationBranch[]; primarySource: LocationSource }> {
  const cleanName = name.trim();
  const cleanCity = city.trim() || 'Kochi';
  const query = locality 
    ? `${cleanName}, ${locality}, ${cleanCity}`
    : `${cleanName}, ${cleanCity}`;

  // 1. Check local cache first to avoid unnecessary network queries
  const cached = getCachedGeocode(query);
  if (cached && cached.length > 0) {
    return { branches: cached, primarySource: cached[0].source };
  }

  try {
    await rateLimitNominatim();

    const searchUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
      query
    )}&format=json&addressdetails=1&limit=5`;

    const res = await fetch(searchUrl, {
      headers: {
        Accept: 'application/json',
      },
    });

    if (res.ok) {
      const results: NominatimResult[] = await res.json();
      
      if (results && results.length > 0) {
        const branches: LocationBranch[] = results.map((item, idx) => {
          const lat = parseFloat(item.lat);
          const lng = parseFloat(item.lon);
          const suburb = item.address?.suburb || item.address?.neighbourhood || locality || '';
          const addressCity = item.address?.city || item.address?.town || cleanCity;
          
          return {
            name: `${cleanName}${suburb ? ` (${suburb})` : idx > 0 ? ` Branch #${idx + 1}` : ''}`,
            address: item.display_name.split(',').slice(0, 3).join(', ').trim(),
            city: addressCity,
            latitude: lat,
            longitude: lng,
            source: 'osm_nominatim',
          };
        });

        setCachedGeocode(query, branches);
        return { branches, primarySource: 'osm_nominatim' };
      }
    }
  } catch (err) {
    console.warn('[Foodeee Geocoding] Nominatim query failed or offline:', err);
  }

  // 2. Fallback: If exact venue name is not indexed on OSM, geocode city center safely without inventing coordinates
  const cityKey = cleanCity.toLowerCase();
  const fallbackCoords = KERALA_CITY_CENTERS[cityKey] || KERALA_CITY_CENTERS.kochi || { lat: 9.9312, lng: 76.2673 };
  const fallbackBranch: LocationBranch = {
    name: `${cleanName} (${cleanCity})`,
    address: locality ? `${locality}, ${cleanCity}, Kerala` : `${cleanCity}, Kerala, India`,
    city: cleanCity,
    latitude: fallbackCoords.lat,
    longitude: fallbackCoords.lng,
    source: 'approximate',
  };

  return { branches: [fallbackBranch], primarySource: 'approximate' };
}
