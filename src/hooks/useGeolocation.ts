import { useState, useCallback } from 'react';
import { GeoLocationState } from '../types';
import { KERALA_CITY_CENTERS } from '../utils/distance';

const STORAGE_LAST_LOCATION_KEY = 'foodeee_last_location_v1';

export function useGeolocation() {
  const [geoState, setGeoState] = useState<GeoLocationState>(() => {
    // Check if user previously selected a manual city
    try {
      const saved = localStorage.getItem(STORAGE_LAST_LOCATION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          latitude: parsed.latitude,
          longitude: parsed.longitude,
          cityName: parsed.cityName || 'Kochi',
          error: null,
          isLoading: false,
          isPermissionGranted: false,
        };
      }
    } catch {
      // ignore
    }

    // Default starting point: Kochi, Kerala
    return {
      latitude: KERALA_CITY_CENTERS.kochi.lat,
      longitude: KERALA_CITY_CENTERS.kochi.lng,
      cityName: 'Kochi (Default)',
      error: null,
      isLoading: false,
      isPermissionGranted: false,
    };
  });

  const requestCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoState(prev => ({
        ...prev,
        error: 'Geolocation is not supported by your browser.',
        isLoading: false,
      }));
      return;
    }

    setGeoState(prev => ({ ...prev, isLoading: true, error: null }));

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          cityName: 'Current Location',
          error: null,
          isLoading: false,
          isPermissionGranted: true,
        };
        setGeoState(coords);
        try {
          localStorage.setItem(STORAGE_LAST_LOCATION_KEY, JSON.stringify(coords));
        } catch {
          // ignore
        }
      },
      (err) => {
        let msg = 'Unable to retrieve location.';
        if (err.code === err.PERMISSION_DENIED) {
          msg = 'Location permission was denied. You can select a city manually below.';
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          msg = 'Location information is currently unavailable.';
        } else if (err.code === err.TIMEOUT) {
          msg = 'Location request timed out.';
        }
        setGeoState(prev => ({
          ...prev,
          error: msg,
          isLoading: false,
          isPermissionGranted: false,
        }));
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      }
    );
  }, []);

  const setManualCity = useCallback((cityKey: string) => {
    const city = KERALA_CITY_CENTERS[cityKey];
    if (city) {
      const coords = {
        latitude: city.lat,
        longitude: city.lng,
        cityName: city.name,
        error: null,
        isLoading: false,
        isPermissionGranted: false,
      };
      setGeoState(coords);
      try {
        localStorage.setItem(STORAGE_LAST_LOCATION_KEY, JSON.stringify(coords));
      } catch {
        // ignore
      }
    }
  }, []);

  return {
    ...geoState,
    requestCurrentLocation,
    setManualCity,
  };
}
