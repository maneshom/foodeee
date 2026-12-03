export type SocialPlatform = 
  | 'instagram'
  | 'youtube'
  | 'tiktok'
  | 'google_maps'
  | 'whatsapp'
  | 'other';

export type VisitStatus = 'want_to_visit' | 'visited';

export type PriceRange = '₹' | '₹₹' | '₹₹₹' | '₹₹₹₹';

export type ExtractionStatus = 'pending' | 'completed' | 'failed' | 'partial';
export type ExtractionConfidence = 'high' | 'medium' | 'low';
export type IdentificationMethod = 
  | 'nlp_caption'
  | 'ocr_signboard'
  | 'video_keyframes'
  | 'maps_geocoding'
  | 'user_confirmed'
  | 'oembed'
  | 'hybrid';
export type VerificationStatus = 'auto_verified' | 'user_confirmed' | 'pending_review' | 'manual_override';
export type LocationSource = 'osm_nominatim' | 'maps_coords' | 'address_parsed' | 'user_specified' | 'approximate';

export interface SocialSource {
  id: string;
  userId?: string;
  sourcePlatform: SocialPlatform;
  originalUrl: string;
  extractedTitle?: string;
  extractedDescription?: string;
  authorName?: string;
  extractionStatus: ExtractionStatus;
  extractionConfidence: ExtractionConfidence;
  identificationMethod: IdentificationMethod;
  verificationStatus: VerificationStatus;
  extractionTimestamp: string;
  locationSource: LocationSource;
  rawExtractionMetadata?: Record<string, any>;
  createdAt: string;
}

export interface SourceRestaurant {
  id: string;
  sourceId: string;
  restaurantId: string;
  confidenceScore: number;
  isPrimary: boolean;
  detectionNotes?: string;
  createdAt: string;
}

export interface Restaurant {
  id: string;
  name: string;
  description: string;
  address: string;
  city: string;
  state: string;
  country: string;
  latitude: number;
  longitude: number;
  cuisine: string;
  priceRange: PriceRange;
  mustTryDishes: string[];
  coverImageUrl: string;
  phone?: string;
  openingHours?: string;
  isSample?: boolean;
  createdAt: string;
}

export interface SourceInput {
  id?: string;
  platform: SocialPlatform;
  sourceUrl: string;
  authorName?: string;
  postTitle?: string;
  extractedDescription?: string;
  extractionConfidence?: ExtractionConfidence;
  identificationMethod?: IdentificationMethod;
  locationSource?: LocationSource;
}

export interface RestaurantSource {
  id: string;
  restaurantId: string;
  userId?: string;
  platform: SocialPlatform;
  sourceUrl: string;
  authorName?: string;
  postTitle?: string;
  createdAt: string;
  sourcePlatform?: SocialPlatform;
  originalUrl?: string;
  extractedTitle?: string;
  extractedDescription?: string;
  extractionStatus?: ExtractionStatus;
  extractionConfidence?: ExtractionConfidence;
  identificationMethod?: IdentificationMethod;
  verificationStatus?: VerificationStatus;
  extractionTimestamp?: string;
  locationSource?: LocationSource;
  rawExtractionMetadata?: Record<string, any>;
}

export type ExtractionStage =
  | 'idle'
  | 'receiving'
  | 'analysing'
  | 'identifying'
  | 'locating'
  | 'duplicate_check'
  | 'complete'
  | 'failed';

export interface LocationBranch {
  name: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  source: LocationSource;
}

export interface RestaurantCandidate {
  tempId: string;
  name: string;
  branchName?: string;
  city: string;
  state: string;
  country: string;
  address: string;
  latitude: number;
  longitude: number;
  cuisine: string;
  priceRange: PriceRange;
  mustTryDishes: string[];
  notes: string;
  confidence: ExtractionConfidence;
  confidenceScore: number; // 0 to 1
  identificationMethod: IdentificationMethod;
  isExistingMatch: boolean;
  existingRestaurant?: Restaurant;
  branches: LocationBranch[];
  extractedFacts: string[];
  inferredDetails: string[];
  selectedBranchIndex: number;
  selectedToSave: boolean;
}

export interface AiIdentificationResult {
  sourceId: string;
  originalUrl: string;
  platform: SocialPlatform;
  postTitle?: string;
  authorName?: string;
  captionText?: string;
  ocrText?: string;
  speechText?: string;
  analysisNotices?: string[];
  candidates: RestaurantCandidate[];
  overallConfidence: ExtractionConfidence;
  status: ExtractionStatus;
  message: string;
  stageTimingsMs?: Record<string, number>;
}

export interface SavedPlace {
  id: string;
  userId: string;
  restaurantId: string;
  restaurant: Restaurant;
  sources: RestaurantSource[];
  visitStatus: VisitStatus;
  isFavorite: boolean;
  personalNotes?: string;
  personalRating?: number; // 1 to 5
  createdAt: string;
  updatedAt: string;
  distanceKm?: number; // Runtime computed based on user's active/current location
}

export interface Collection {
  id: string;
  userId: string;
  name: string;
  description?: string;
  iconOrEmoji?: string;
  coverImageUrl?: string;
  isPublic: boolean;
  itemCount?: number;
  placeIds?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CollectionItem {
  id: string;
  collectionId: string;
  savedPlaceId: string;
  addedAt: string;
}

export interface VisitRecord {
  id: string;
  userId: string;
  restaurantId: string;
  visitDate: string;
  orderedDishes: string[];
  spentAmount?: number;
  currency: string;
  rating: number; // 1 to 5
  wouldRevisit: boolean;
  notes?: string;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  email?: string;
  fullName?: string;
  username?: string;
  avatarUrl?: string;
  homeCity?: string;
  isDemoUser?: boolean;
}

export type ActiveTab = 'explore' | 'map' | 'saved' | 'collections' | 'profile';

export interface GeoLocationState {
  latitude: number | null;
  longitude: number | null;
  cityName: string | null;
  error: string | null;
  isLoading: boolean;
  isPermissionGranted: boolean;
}
