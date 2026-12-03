import type { Restaurant } from '../../types/index.ts';
import { calculateDistanceKm } from '../../utils/distance.ts';

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  existingRestaurant?: Restaurant;
  similarityScore: number;
  matchReason?: string;
}

/**
 * Normalizes restaurant name for comparison by removing common venue types, punctuation and whitespace.
 */
function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(restaurant|hotel|cafe|bistro|bakehouse|bakery|kitchen|dhaba|mess|house|the|kochi|cochin|calicut|kozhikode|thrissur|palakkad|kerala|india)\b/g, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

/**
 * Calculates Jaccard token similarity (0 to 1).
 */
function tokenSimilarity(a: string, b: string): number {
  const tokensA = new Set(a.toLowerCase().split(/\s+/).filter(Boolean));
  const tokensB = new Set(b.toLowerCase().split(/\s+/).filter(Boolean));

  if (tokensA.size === 0 || tokensB.size === 0) return 0;

  let intersection = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) intersection++;
  }

  const union = new Set([...tokensA, ...tokensB]).size;
  return union > 0 ? intersection / union : 0;
}

/**
 * Checks if a candidate restaurant matches any existing restaurant in the catalog or user's saved places.
 */
export function checkDuplicateRestaurant(
  candidateName: string,
  candidateCity: string,
  candidateLat: number,
  candidateLng: number,
  existingRestaurants: Restaurant[]
): DuplicateCheckResult {
  if (!existingRestaurants || existingRestaurants.length === 0) {
    return { isDuplicate: false, similarityScore: 0 };
  }

  const cleanCandName = candidateName.trim().toLowerCase();
  const cleanCandCity = candidateCity.trim().toLowerCase();
  const normCandName = normalizeName(candidateName);

  for (const existing of existingRestaurants) {
    const cleanExistingName = existing.name.trim().toLowerCase();
    const cleanExistingCity = existing.city.trim().toLowerCase();
    const normExistingName = normalizeName(existing.name);

    // 1. Exact match (case insensitive)
    if (cleanCandName === cleanExistingName && cleanCandCity === cleanExistingCity) {
      return {
        isDuplicate: true,
        existingRestaurant: existing,
        similarityScore: 1.0,
        matchReason: `Exact match with "${existing.name}" in ${existing.city}`,
      };
    }

    // 2. Proximity check if valid coordinates exist (< 250 meters)
    if (candidateLat && candidateLng && existing.latitude && existing.longitude) {
      const distKm = calculateDistanceKm(candidateLat, candidateLng, existing.latitude, existing.longitude);
      if (distKm <= 0.25) {
        // High spatial overlap
        const sim = tokenSimilarity(candidateName, existing.name);
        if (sim >= 0.3 || normCandName === normExistingName) {
          return {
            isDuplicate: true,
            existingRestaurant: existing,
            similarityScore: 0.95,
            matchReason: `Matches location within ${Math.round(distKm * 1000)}m and similar name "${existing.name}"`,
          };
        }
      }
    }

    // 3. Normalized venue name check in same city
    if (cleanCandCity === cleanExistingCity && normCandName.length >= 3 && normExistingName.length >= 3) {
      if (
        normCandName === normExistingName ||
        normCandName.includes(normExistingName) ||
        normExistingName.includes(normCandName)
      ) {
        return {
          isDuplicate: true,
          existingRestaurant: existing,
          similarityScore: 0.9,
          matchReason: `Core restaurant name matches "${existing.name}" in ${existing.city}`,
        };
      }

      const sim = tokenSimilarity(candidateName, existing.name);
      if (sim >= 0.7) {
        return {
          isDuplicate: true,
          existingRestaurant: existing,
          similarityScore: sim,
          matchReason: `High name similarity (${Math.round(sim * 100)}%) with "${existing.name}" in ${existing.city}`,
        };
      }
    }
  }

  return {
    isDuplicate: false,
    similarityScore: 0,
  };
}
