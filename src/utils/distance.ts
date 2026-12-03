/**
 * Calculate the great-circle distance between two points on the Earth
 * using the Haversine formula.
 *
 * @param lat1 Latitude of point 1 in degrees
 * @param lon1 Longitude of point 1 in degrees
 * @param lat2 Latitude of point 2 in degrees
 * @param lon2 Longitude of point 2 in degrees
 * @returns Distance in kilometers
 */
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth's mean radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Format distance in km to human friendly string:
 * e.g., "450 m" or "2.4 km"
 */
export function formatDistance(distanceKm: number | undefined | null): string {
  if (distanceKm === undefined || distanceKm === null || isNaN(distanceKm)) {
    return '';
  }
  if (distanceKm < 1) {
    const meters = Math.round(distanceKm * 1000);
    return `${meters} m`;
  }
  return `${distanceKm.toFixed(1)} km`;
}

/**
 * Common Kerala center coordinates for manual location fallback
 */
export const KERALA_CITY_CENTERS: Record<string, { lat: number; lng: number; name: string }> = {
  kochi: { lat: 9.9656, lng: 76.2421, name: 'Kochi (Fort Kochi)' },
  kozhikode: { lat: 11.2588, lng: 75.7804, name: 'Kozhikode (Calicut)' },
  thrissur: { lat: 10.5276, lng: 76.2144, name: 'Thrissur (Round)' },
  palakkad: { lat: 10.7867, lng: 76.6548, name: 'Palakkad (Fort)' },
  trivandrum: { lat: 8.5241, lng: 76.9366, name: 'Thiruvananthapuram' },
};
