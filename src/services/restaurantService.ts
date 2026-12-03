import {
  SavedPlace,
  Restaurant,
  RestaurantSource,
  Collection,
  VisitRecord,
  SourceInput,
  SocialPlatform,
  RestaurantCandidate,
} from '../types';
import { offlineStorage } from './offlineStorage';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { detectSocialPlatform, normalizeUrl } from '../utils/urlHelper';
import { SAMPLE_SAVED_PLACES } from '../data/sampleKeralaRestaurants';

export interface NewRestaurantInput {
  name: string;
  description?: string;
  address: string;
  city: string;
  state?: string;
  country?: string;
  latitude: number;
  longitude: number;
  cuisine: string;
  priceRange: '₹' | '₹₹' | '₹₹₹' | '₹₹₹₹';
  mustTryDishes: string[];
  coverImageUrl?: string;
  phone?: string;
  openingHours?: string;
  sources?: SourceInput[];
  sourceUrl?: string;
  sourcePlatform?: SocialPlatform;
  sourceAuthor?: string;
  personalNotes?: string;
  visitStatus?: 'want_to_visit' | 'visited';
  isFavorite?: boolean;
  collectionIds?: string[];
}

const DEFAULT_COVER_IMAGE =
  'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80';

async function getSessionUserId(): Promise<string | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session?.user?.id || null;
  } catch {
    return null;
  }
}

function buildSourcesFromInput(
  input: NewRestaurantInput,
  restaurantId: string,
  userId?: string
): RestaurantSource[] {
  const result: RestaurantSource[] = [];
  const now = new Date().toISOString();

  if (input.sources && input.sources.length > 0) {
    input.sources.forEach((src, index) => {
      const clean = normalizeUrl(src.sourceUrl);
      if (!clean) return;
      const detected = detectSocialPlatform(clean);
      result.push({
        id: src.id || `src-${Date.now()}-${index}`,
        restaurantId,
        userId,
        platform: src.platform || detected.platform,
        sourceUrl: clean,
        authorName: src.authorName?.trim() || undefined,
        postTitle: src.postTitle?.trim() || undefined,
        createdAt: now,
      });
    });
  } else if (input.sourceUrl && input.sourceUrl.trim().length > 0) {
    const clean = normalizeUrl(input.sourceUrl);
    const detected = detectSocialPlatform(clean);
    result.push({
      id: `src-${Date.now()}`,
      restaurantId,
      userId,
      platform: input.sourcePlatform || detected.platform,
      sourceUrl: clean,
      authorName: input.sourceAuthor?.trim() || undefined,
      createdAt: now,
    });
  }

  return result;
}

function mapSupabaseSavedPlace(item: any): SavedPlace {
  const rest = item.restaurant || {};
  const rawSources = rest.restaurant_sources || [];
  return {
    id: item.id,
    userId: item.user_id,
    restaurantId: item.restaurant_id,
    visitStatus: item.visit_status,
    isFavorite: item.is_favorite,
    personalNotes: item.personal_notes || '',
    personalRating: item.personal_rating || undefined,
    createdAt: item.created_at,
    updatedAt: item.updated_at,
    restaurant: {
      id: rest.id,
      name: rest.name,
      description: rest.description || '',
      address: rest.address,
      city: rest.city,
      state: rest.state || 'Kerala',
      country: rest.country || 'India',
      latitude: rest.latitude,
      longitude: rest.longitude,
      cuisine: rest.cuisine,
      priceRange: rest.price_range,
      mustTryDishes: rest.must_try_dishes || [],
      coverImageUrl: rest.cover_image_url || DEFAULT_COVER_IMAGE,
      phone: rest.phone || undefined,
      openingHours: rest.opening_hours || undefined,
      createdAt: rest.created_at,
    },
    sources: rawSources.map((s: any) => ({
      id: s.id,
      restaurantId: s.restaurant_id,
      userId: s.user_id,
      platform: s.platform,
      sourceUrl: s.source_url,
      authorName: s.author_name || undefined,
      postTitle: s.post_title || undefined,
      createdAt: s.created_at,
    })),
  };
}

export const restaurantService = {
  /**
   * Fetch all saved places for the current authenticated user, or demo places
   */
  async getSavedPlaces(): Promise<SavedPlace[]> {
    const userId = await getSessionUserId();
    if (userId && supabase) {
      try {
        const { data, error } = await supabase
          .from('saved_places')
          .select(`
            id,
            user_id,
            restaurant_id,
            visit_status,
            is_favorite,
            personal_notes,
            personal_rating,
            created_at,
            updated_at,
            restaurant:restaurants (
              *,
              restaurant_sources (*)
            )
          `)
          .eq('user_id', userId)
          .order('created_at', { ascending: false });

        if (!error && data) {
          const mapped = data.map(mapSupabaseSavedPlace);
          offlineStorage.saveSavedPlaces(mapped, userId);
          return mapped;
        }
        if (error) {
          console.warn('Supabase getSavedPlaces error, using user cache:', error.message);
        }
      } catch (err) {
        console.warn('Falling back to user cache due to network error:', err);
      }
      return offlineStorage.loadSavedPlaces(userId);
    }

    return offlineStorage.loadSavedPlaces('demo');
  },

  /**
   * Save a new restaurant recommendation
   */
  async addRestaurant(input: NewRestaurantInput): Promise<SavedPlace> {
    const userId = await getSessionUserId();
    const scope = userId || 'demo';

    const defaultImage =
      input.coverImageUrl && input.coverImageUrl.trim().length > 0
        ? input.coverImageUrl.trim()
        : DEFAULT_COVER_IMAGE;

    const newRestaurantId = 'rest-' + Date.now();
    const newRestaurant: Restaurant = {
      id: newRestaurantId,
      name: input.name.trim(),
      description: input.description?.trim() || '',
      address: input.address.trim(),
      city: input.city.trim(),
      state: input.state?.trim() || 'Kerala',
      country: input.country?.trim() || 'India',
      latitude: input.latitude,
      longitude: input.longitude,
      cuisine: input.cuisine.trim() || 'Local Specialty',
      priceRange: input.priceRange,
      mustTryDishes: input.mustTryDishes.filter((d) => Boolean(d && d.trim())),
      coverImageUrl: defaultImage,
      phone: input.phone?.trim() || undefined,
      openingHours: input.openingHours?.trim() || undefined,
      isSample: false,
      createdAt: new Date().toISOString(),
    };

    const sources = buildSourcesFromInput(input, newRestaurantId, scope);

    const newSavedPlace: SavedPlace = {
      id: 'saved-' + Date.now(),
      userId: scope,
      restaurantId: newRestaurantId,
      restaurant: newRestaurant,
      sources,
      visitStatus: input.visitStatus || 'want_to_visit',
      isFavorite: input.isFavorite || false,
      personalNotes: input.personalNotes?.trim() || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (userId && supabase) {
      const { data: restData, error: restErr } = await supabase
        .from('restaurants')
        .insert({
          name: newRestaurant.name,
          description: newRestaurant.description,
          address: newRestaurant.address,
          city: newRestaurant.city,
          state: newRestaurant.state,
          country: newRestaurant.country,
          latitude: newRestaurant.latitude,
          longitude: newRestaurant.longitude,
          cuisine: newRestaurant.cuisine,
          price_range: newRestaurant.priceRange,
          must_try_dishes: newRestaurant.mustTryDishes,
          cover_image_url: newRestaurant.coverImageUrl,
          phone: newRestaurant.phone,
          opening_hours: newRestaurant.openingHours,
          created_by: userId,
        })
        .select()
        .single();

      if (!restErr && restData) {
        newSavedPlace.restaurantId = restData.id;
        newSavedPlace.restaurant.id = restData.id;

        if (sources.length > 0) {
          const { data: insertedSources } = await supabase
            .from('restaurant_sources')
            .insert(
              sources.map((s) => ({
                restaurant_id: restData.id,
                user_id: userId,
                platform: s.platform,
                source_url: s.sourceUrl,
                author_name: s.authorName,
                post_title: s.postTitle,
              }))
            )
            .select();

          if (insertedSources) {
            newSavedPlace.sources = insertedSources.map((s: any) => ({
              id: s.id,
              restaurantId: s.restaurant_id,
              userId: s.user_id,
              platform: s.platform,
              sourceUrl: s.source_url,
              authorName: s.author_name || undefined,
              postTitle: s.post_title || undefined,
              createdAt: s.created_at,
            }));
          }
        }

        const { data: savedData, error: savedErr } = await supabase
          .from('saved_places')
          .insert({
            user_id: userId,
            restaurant_id: restData.id,
            visit_status: newSavedPlace.visitStatus,
            is_favorite: newSavedPlace.isFavorite,
            personal_notes: newSavedPlace.personalNotes,
          })
          .select()
          .single();

        if (!savedErr && savedData) {
          newSavedPlace.id = savedData.id;
          newSavedPlace.userId = userId;
        }
      }
    }

    const current = offlineStorage.loadSavedPlaces(scope);
    offlineStorage.saveSavedPlaces([newSavedPlace, ...current], scope);

    if (input.collectionIds && input.collectionIds.length > 0) {
      for (const colId of input.collectionIds) {
        await this.togglePlaceInCollection(colId, newSavedPlace.id, true);
      }
    }

    return newSavedPlace;
  },

  /**
   * Update an existing restaurant and saved place details
   */
  async updateSavedPlace(
    savedPlaceId: string,
    input: NewRestaurantInput
  ): Promise<SavedPlace | null> {
    const userId = await getSessionUserId();
    const scope = userId || 'demo';

    const places = offlineStorage.loadSavedPlaces(scope);
    const existing = places.find((p) => p.id === savedPlaceId);
    if (!existing) return null;

    const updatedSources = buildSourcesFromInput(input, existing.restaurantId, scope);
    const updatedPlace: SavedPlace = {
      ...existing,
      visitStatus: input.visitStatus || existing.visitStatus,
      isFavorite: input.isFavorite ?? existing.isFavorite,
      personalNotes: input.personalNotes?.trim() || '',
      updatedAt: new Date().toISOString(),
      sources: updatedSources,
      restaurant: {
        ...existing.restaurant,
        name: input.name.trim(),
        description: input.description?.trim() || '',
        address: input.address.trim(),
        city: input.city.trim(),
        state: input.state?.trim() || existing.restaurant.state,
        country: input.country?.trim() || existing.restaurant.country,
        latitude: input.latitude,
        longitude: input.longitude,
        cuisine: input.cuisine.trim() || existing.restaurant.cuisine,
        priceRange: input.priceRange,
        mustTryDishes: input.mustTryDishes.filter((d) => Boolean(d && d.trim())),
        coverImageUrl:
          input.coverImageUrl && input.coverImageUrl.trim().length > 0
            ? input.coverImageUrl.trim()
            : existing.restaurant.coverImageUrl,
        phone: input.phone?.trim() || undefined,
        openingHours: input.openingHours?.trim() || undefined,
      },
    };

    if (userId && supabase) {
      try {
        await supabase
          .from('restaurants')
          .update({
            name: updatedPlace.restaurant.name,
            description: updatedPlace.restaurant.description,
            address: updatedPlace.restaurant.address,
            city: updatedPlace.restaurant.city,
            state: updatedPlace.restaurant.state,
            country: updatedPlace.restaurant.country,
            latitude: updatedPlace.restaurant.latitude,
            longitude: updatedPlace.restaurant.longitude,
            cuisine: updatedPlace.restaurant.cuisine,
            price_range: updatedPlace.restaurant.priceRange,
            must_try_dishes: updatedPlace.restaurant.mustTryDishes,
            cover_image_url: updatedPlace.restaurant.coverImageUrl,
            phone: updatedPlace.restaurant.phone,
            opening_hours: updatedPlace.restaurant.openingHours,
          })
          .eq('id', existing.restaurantId);

        await supabase
          .from('saved_places')
          .update({
            visit_status: updatedPlace.visitStatus,
            is_favorite: updatedPlace.isFavorite,
            personal_notes: updatedPlace.personalNotes,
          })
          .eq('id', savedPlaceId);

        // Sync sources: replace user-created sources on this restaurant
        await supabase
          .from('restaurant_sources')
          .delete()
          .eq('restaurant_id', existing.restaurantId)
          .eq('user_id', userId);

        if (updatedSources.length > 0) {
          await supabase.from('restaurant_sources').insert(
            updatedSources.map((s) => ({
              restaurant_id: existing.restaurantId,
              user_id: userId,
              platform: s.platform,
              source_url: s.sourceUrl,
              author_name: s.authorName,
              post_title: s.postTitle,
            }))
          );
        }
      } catch (err) {
        console.warn('Supabase update sync warning:', err);
      }
    }

    const updatedList = places.map((p) => (p.id === savedPlaceId ? updatedPlace : p));
    offlineStorage.saveSavedPlaces(updatedList, scope);

    // Sync collection assignments if provided
    if (input.collectionIds) {
      const collections = offlineStorage.loadCollections(scope);
      for (const col of collections) {
        const shouldContain = input.collectionIds.includes(col.id);
        const doesContain = Boolean(col.placeIds?.includes(savedPlaceId));
        if (shouldContain !== doesContain) {
          await this.togglePlaceInCollection(col.id, savedPlaceId, shouldContain);
        }
      }
    }

    return updatedPlace;
  },

  /**
   * Append a new social media link to an existing saved place
   */
  async addSourceToPlace(savedPlaceId: string, source: SourceInput): Promise<SavedPlace | null> {
    const userId = await getSessionUserId();
    const scope = userId || 'demo';

    const places = offlineStorage.loadSavedPlaces(scope);
    const target = places.find((p) => p.id === savedPlaceId);
    if (!target) return null;

    const clean = normalizeUrl(source.sourceUrl);
    if (!clean) return target;
    const detected = detectSocialPlatform(clean);

    let newSource: RestaurantSource = {
      id: 'src-' + Date.now(),
      restaurantId: target.restaurantId,
      userId: scope,
      platform: source.platform || detected.platform,
      sourceUrl: clean,
      authorName: source.authorName?.trim() || undefined,
      postTitle: source.postTitle?.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    if (userId && supabase) {
      const { data } = await supabase
        .from('restaurant_sources')
        .insert({
          restaurant_id: target.restaurantId,
          user_id: userId,
          platform: newSource.platform,
          source_url: newSource.sourceUrl,
          author_name: newSource.authorName,
          post_title: newSource.postTitle,
        })
        .select()
        .single();

      if (data) {
        newSource = {
          id: data.id,
          restaurantId: data.restaurant_id,
          userId: data.user_id,
          platform: data.platform,
          sourceUrl: data.source_url,
          authorName: data.author_name || undefined,
          postTitle: data.post_title || undefined,
          createdAt: data.created_at,
        };
      }
    }

    const updatedPlace: SavedPlace = {
      ...target,
      sources: [...(target.sources || []), newSource],
      updatedAt: new Date().toISOString(),
    };

    offlineStorage.saveSavedPlaces(
      places.map((p) => (p.id === savedPlaceId ? updatedPlace : p)),
      scope
    );

    return updatedPlace;
  },

  /**
   * Attaches a new social media source attribution to an existing restaurant by restaurantId.
   * If the user doesn't have it in their saved places, adds it to their saved places with this source.
   */
  async attachSourceToRestaurant(
    restaurantId: string,
    sourceInput: SourceInput,
    metadata?: Record<string, any>
  ): Promise<SavedPlace> {
    const userId = await getSessionUserId();
    const scope = userId || 'demo';
    const places = offlineStorage.loadSavedPlaces(scope);
    const existingSavedPlace = places.find((p) => p.restaurantId === restaurantId);

    const cleanUrl = normalizeUrl(sourceInput.sourceUrl);
    const detected = detectSocialPlatform(cleanUrl);
    const now = new Date().toISOString();

    const newSource: RestaurantSource = {
      id: `src-${Date.now()}`,
      restaurantId,
      userId: userId || undefined,
      platform: sourceInput.platform || detected.platform,
      sourceUrl: cleanUrl,
      authorName: sourceInput.authorName?.trim() || undefined,
      postTitle: sourceInput.postTitle?.trim() || undefined,
      createdAt: now,
      sourcePlatform: sourceInput.platform || detected.platform,
      originalUrl: cleanUrl,
      extractedTitle: sourceInput.postTitle?.trim(),
      extractedDescription: sourceInput.extractedDescription,
      extractionConfidence: sourceInput.extractionConfidence || 'high',
      identificationMethod: sourceInput.identificationMethod || 'hybrid',
      verificationStatus: 'auto_verified',
      extractionTimestamp: now,
      locationSource: sourceInput.locationSource || 'osm_nominatim',
      rawExtractionMetadata: metadata,
    };

    if (userId && supabase) {
      try {
        await supabase.from('restaurant_sources').insert({
          restaurant_id: restaurantId,
          user_id: userId,
          platform: newSource.platform,
          source_url: newSource.sourceUrl,
          author_name: newSource.authorName,
          post_title: newSource.postTitle,
        });

        // Record in social_sources table if present
        try {
          const { data: socialSource } = await supabase
            .from('social_sources')
            .insert({
              user_id: userId,
              source_platform: newSource.platform,
              original_url: newSource.sourceUrl,
              extracted_title: newSource.extractedTitle,
              author_name: newSource.authorName,
              extraction_status: 'completed',
              extraction_confidence: newSource.extractionConfidence || 'high',
              identification_method: newSource.identificationMethod || 'hybrid',
              verification_status: 'auto_verified',
              location_source: newSource.locationSource,
              raw_extraction_metadata: metadata || {},
            })
            .select()
            .single();

          if (socialSource) {
            await supabase.from('source_restaurants').insert({
              source_id: socialSource.id,
              restaurant_id: restaurantId,
              confidence_score: 0.95,
              is_primary: true,
            });
          }
        } catch {
          // Table migration might be pending on Supabase project
        }
      } catch (err) {
        console.warn('Supabase attach source warning:', err);
      }
    }

    if (existingSavedPlace) {
      const alreadyHas = existingSavedPlace.sources?.some((s) => s.sourceUrl === cleanUrl);
      const updatedSources = alreadyHas
        ? existingSavedPlace.sources
        : [...(existingSavedPlace.sources || []), newSource];

      const updatedPlace: SavedPlace = {
        ...existingSavedPlace,
        sources: updatedSources,
        updatedAt: now,
      };

      const updatedList = places.map((p) =>
        p.id === existingSavedPlace.id ? updatedPlace : p
      );
      offlineStorage.saveSavedPlaces(updatedList, scope);
      return updatedPlace;
    } else {
      // Find restaurant in sample or create reference
      const fallbackRestaurant =
        SAMPLE_SAVED_PLACES.find((p) => p.restaurantId === restaurantId)?.restaurant || {
          id: restaurantId,
          name: 'Recognized Restaurant',
          description: '',
          address: 'Kerala, India',
          city: 'Kochi',
          state: 'Kerala',
          country: 'India',
          latitude: 9.9312,
          longitude: 76.2673,
          cuisine: 'Kerala Cuisine',
          priceRange: '₹₹',
          mustTryDishes: [],
          coverImageUrl: DEFAULT_COVER_IMAGE,
          createdAt: now,
        };

      const newSavedPlace: SavedPlace = {
        id: `saved-${Date.now()}`,
        userId: scope,
        restaurantId,
        restaurant: fallbackRestaurant,
        sources: [newSource],
        visitStatus: 'want_to_visit',
        isFavorite: false,
        personalNotes: '',
        createdAt: now,
        updatedAt: now,
      };

      if (userId && supabase) {
        try {
          await supabase.from('saved_places').insert({
            user_id: userId,
            restaurant_id: restaurantId,
            visit_status: 'want_to_visit',
            is_favorite: false,
          });
        } catch (err) {
          console.warn('Supabase save bookmark warning:', err);
        }
      }

      const updatedList = [newSavedPlace, ...places];
      offlineStorage.saveSavedPlaces(updatedList, scope);
      return newSavedPlace;
    }
  },

  /**
   * Saves or links an AI-identified restaurant candidate.
   * If duplicate is detected, reuses existing restaurant and attaches new source.
   * If brand new, creates restaurant and saves to user's map.
   */
  async saveAiIdentifiedCandidate(
    candidate: RestaurantCandidate,
    sourcePayload: {
      url: string;
      platform: SocialPlatform;
      author?: string;
      title?: string;
      caption?: string;
    },
    collectionIds?: string[]
  ): Promise<SavedPlace> {
    const selectedBranch =
      candidate.branches && candidate.branches[candidate.selectedBranchIndex]
        ? candidate.branches[candidate.selectedBranchIndex]
        : {
            name: candidate.name,
            address: candidate.address,
            city: candidate.city,
            latitude: candidate.latitude,
            longitude: candidate.longitude,
            source: 'approximate' as const,
          };

    const sourceInput: SourceInput = {
      platform: sourcePayload.platform,
      sourceUrl: sourcePayload.url,
      authorName: sourcePayload.author,
      postTitle: sourcePayload.title || `Recommendation by ${sourcePayload.author || 'Foodie'}`,
      extractedDescription: sourcePayload.caption,
      extractionConfidence: candidate.confidence,
      identificationMethod: candidate.identificationMethod,
      locationSource: selectedBranch.source,
    };

    // Case 1: Existing match detected -> reuse existing restaurant and attach source
    if (candidate.isExistingMatch && candidate.existingRestaurant) {
      const saved = await this.attachSourceToRestaurant(
        candidate.existingRestaurant.id,
        sourceInput,
        {
          facts: candidate.extractedFacts,
          inferred: candidate.inferredDetails,
          score: candidate.confidenceScore,
        }
      );

      if (collectionIds && collectionIds.length > 0) {
        for (const colId of collectionIds) {
          await this.togglePlaceInCollection(colId, saved.id, true);
        }
      }
      return saved;
    }

    // Case 2: Brand new restaurant identified -> create new restaurant record
    return await this.addRestaurant({
      name: candidate.name,
      description: candidate.notes || `Discovered from ${sourcePayload.platform} recommendation`,
      address: selectedBranch.address,
      city: selectedBranch.city || candidate.city,
      state: candidate.state || 'Kerala',
      country: candidate.country || 'India',
      latitude: selectedBranch.latitude,
      longitude: selectedBranch.longitude,
      cuisine: candidate.cuisine,
      priceRange: candidate.priceRange,
      mustTryDishes: candidate.mustTryDishes,
      sources: [sourceInput],
      collectionIds,
      visitStatus: 'want_to_visit',
      isFavorite: false,
      personalNotes: candidate.notes ? `Creator notes: ${candidate.notes}` : '',
    });
  },

  /**
   * Toggle visit status ('want_to_visit' <-> 'visited')
   */
  async toggleVisitStatus(savedPlaceId: string): Promise<SavedPlace | null> {
    const userId = await getSessionUserId();
    const scope = userId || 'demo';

    const places = offlineStorage.loadSavedPlaces(scope);
    const target = places.find((p) => p.id === savedPlaceId);
    if (!target) return null;

    const nextStatus = target.visitStatus === 'visited' ? 'want_to_visit' : 'visited';
    const updatedPlaces = places.map((p) =>
      p.id === savedPlaceId
        ? {
            ...p,
            visitStatus: nextStatus as 'want_to_visit' | 'visited',
            updatedAt: new Date().toISOString(),
          }
        : p
    );

    offlineStorage.saveSavedPlaces(updatedPlaces, scope);

    if (userId && supabase) {
      try {
        await supabase
          .from('saved_places')
          .update({ visit_status: nextStatus })
          .eq('id', savedPlaceId);
      } catch (err) {
        console.warn('Supabase toggle status sync error:', err);
      }
    }

    return updatedPlaces.find((p) => p.id === savedPlaceId) || null;
  },

  /**
   * Toggle favorite
   */
  async toggleFavorite(savedPlaceId: string): Promise<SavedPlace | null> {
    const userId = await getSessionUserId();
    const scope = userId || 'demo';

    const places = offlineStorage.loadSavedPlaces(scope);
    const target = places.find((p) => p.id === savedPlaceId);
    if (!target) return null;

    const nextFav = !target.isFavorite;
    const updatedPlaces = places.map((p) =>
      p.id === savedPlaceId
        ? {
            ...p,
            isFavorite: nextFav,
            updatedAt: new Date().toISOString(),
          }
        : p
    );

    offlineStorage.saveSavedPlaces(updatedPlaces, scope);

    if (userId && supabase) {
      try {
        await supabase
          .from('saved_places')
          .update({ is_favorite: nextFav })
          .eq('id', savedPlaceId);
      } catch (err) {
        console.warn('Supabase favorite sync error:', err);
      }
    }

    return updatedPlaces.find((p) => p.id === savedPlaceId) || null;
  },

  /**
   * Delete saved place
   */
  async deleteSavedPlace(savedPlaceId: string): Promise<boolean> {
    const userId = await getSessionUserId();
    const scope = userId || 'demo';

    const places = offlineStorage.loadSavedPlaces(scope);
    offlineStorage.saveSavedPlaces(
      places.filter((p) => p.id !== savedPlaceId),
      scope
    );

    const collections = offlineStorage.loadCollections(scope);
    const updatedCollections = collections.map((col) => {
      if (col.placeIds?.includes(savedPlaceId)) {
        const nextIds = col.placeIds.filter((id) => id !== savedPlaceId);
        return {
          ...col,
          placeIds: nextIds,
          itemCount: nextIds.length,
        };
      }
      return col;
    });
    offlineStorage.saveCollections(updatedCollections, scope);

    if (userId && supabase) {
      try {
        await supabase.from('saved_places').delete().eq('id', savedPlaceId);
      } catch (err) {
        console.warn('Supabase delete sync error:', err);
      }
    }

    return true;
  },

  /**
   * Collections CRUD
   */
  async getCollections(): Promise<Collection[]> {
    const userId = await getSessionUserId();
    if (userId && supabase) {
      try {
        const { data, error } = await supabase
          .from('collections')
          .select(`
            *,
            collection_items (saved_place_id)
          `)
          .eq('user_id', userId)
          .order('created_at', { ascending: false });

        if (!error && data) {
          const mapped: Collection[] = data.map((c: any) => {
            const placeIds = (c.collection_items || []).map((ci: any) => ci.saved_place_id);
            return {
              id: c.id,
              userId: c.user_id,
              name: c.name,
              description: c.description || '',
              iconOrEmoji: c.icon_or_emoji || '🍽️',
              coverImageUrl: c.cover_image_url || undefined,
              isPublic: c.is_public,
              placeIds,
              itemCount: placeIds.length,
              createdAt: c.created_at,
              updatedAt: c.updated_at,
            };
          });
          offlineStorage.saveCollections(mapped, userId);
          return mapped;
        }
      } catch (err) {
        console.warn('Falling back to local collections cache:', err);
      }
      return offlineStorage.loadCollections(userId);
    }

    return offlineStorage.loadCollections('demo');
  },

  async createCollection(
    name: string,
    description: string,
    icon = '🍽️',
    isPublic = true
  ): Promise<Collection> {
    const userId = await getSessionUserId();
    const scope = userId || 'demo';

    const newColl: Collection = {
      id: 'col-' + Date.now(),
      userId: scope,
      name: name.trim(),
      description: description.trim(),
      iconOrEmoji: icon,
      isPublic,
      itemCount: 0,
      placeIds: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (userId && supabase) {
      const { data, error } = await supabase
        .from('collections')
        .insert({
          user_id: userId,
          name: newColl.name,
          description: newColl.description,
          icon_or_emoji: newColl.iconOrEmoji,
          is_public: newColl.isPublic,
        })
        .select()
        .single();

      if (!error && data) {
        newColl.id = data.id;
        newColl.createdAt = data.created_at;
        newColl.updatedAt = data.updated_at;
      }
    }

    const current = offlineStorage.loadCollections(scope);
    offlineStorage.saveCollections([newColl, ...current], scope);
    return newColl;
  },

  async updateCollection(
    collectionId: string,
    updates: { name: string; description: string; iconOrEmoji: string; isPublic: boolean }
  ): Promise<Collection | null> {
    const userId = await getSessionUserId();
    const scope = userId || 'demo';

    const collections = offlineStorage.loadCollections(scope);
    const existing = collections.find((c) => c.id === collectionId);
    if (!existing) return null;

    const updated: Collection = {
      ...existing,
      name: updates.name.trim(),
      description: updates.description.trim(),
      iconOrEmoji: updates.iconOrEmoji,
      isPublic: updates.isPublic,
      updatedAt: new Date().toISOString(),
    };

    if (userId && supabase) {
      await supabase
        .from('collections')
        .update({
          name: updated.name,
          description: updated.description,
          icon_or_emoji: updated.iconOrEmoji,
          is_public: updated.isPublic,
        })
        .eq('id', collectionId);
    }

    offlineStorage.saveCollections(
      collections.map((c) => (c.id === collectionId ? updated : c)),
      scope
    );
    return updated;
  },

  async deleteCollection(collectionId: string): Promise<boolean> {
    const userId = await getSessionUserId();
    const scope = userId || 'demo';

    const collections = offlineStorage.loadCollections(scope);
    offlineStorage.saveCollections(
      collections.filter((c) => c.id !== collectionId),
      scope
    );

    if (userId && supabase) {
      await supabase.from('collections').delete().eq('id', collectionId);
    }
    return true;
  },

  async togglePlaceInCollection(
    collectionId: string,
    savedPlaceId: string,
    forceState?: boolean
  ): Promise<Collection | null> {
    const userId = await getSessionUserId();
    const scope = userId || 'demo';

    const collections = offlineStorage.loadCollections(scope);
    const target = collections.find((c) => c.id === collectionId);
    if (!target) return null;

    const existingIds = target.placeIds || [];
    const currentlyHas = existingIds.includes(savedPlaceId);
    const shouldAdd = forceState !== undefined ? forceState : !currentlyHas;

    if (shouldAdd === currentlyHas) return target;

    const nextIds = shouldAdd
      ? [...existingIds, savedPlaceId]
      : existingIds.filter((id) => id !== savedPlaceId);

    const updated: Collection = {
      ...target,
      placeIds: nextIds,
      itemCount: nextIds.length,
      updatedAt: new Date().toISOString(),
    };

    if (userId && supabase) {
      if (shouldAdd) {
        await supabase.from('collection_items').insert({
          collection_id: collectionId,
          saved_place_id: savedPlaceId,
        });
      } else {
        await supabase
          .from('collection_items')
          .delete()
          .eq('collection_id', collectionId)
          .eq('saved_place_id', savedPlaceId);
      }
    }

    offlineStorage.saveCollections(
      collections.map((c) => (c.id === collectionId ? updated : c)),
      scope
    );

    return updated;
  },

  /**
   * Visits (Food Memory) CRUD
   */
  async getAllVisits(): Promise<VisitRecord[]> {
    const userId = await getSessionUserId();
    if (userId && supabase) {
      try {
        const { data, error } = await supabase
          .from('visits')
          .select('*')
          .eq('user_id', userId)
          .order('visit_date', { ascending: false });

        if (!error && data) {
          const mapped: VisitRecord[] = data.map((v: any) => ({
            id: v.id,
            userId: v.user_id,
            restaurantId: v.restaurant_id,
            visitDate: v.visit_date,
            orderedDishes: v.ordered_dishes || [],
            spentAmount: v.spent_amount !== null ? Number(v.spent_amount) : undefined,
            currency: v.currency || 'INR',
            rating: v.rating,
            wouldRevisit: v.would_revisit,
            notes: v.notes || undefined,
            createdAt: v.created_at,
          }));
          offlineStorage.saveVisits(mapped, userId);
          return mapped;
        }
      } catch (err) {
        console.warn('Using local visits cache:', err);
      }
      return offlineStorage.loadVisits(userId);
    }

    return offlineStorage.loadVisits('demo');
  },

  async getVisitsForRestaurant(restaurantId: string): Promise<VisitRecord[]> {
    const visits = await this.getAllVisits();
    return visits.filter((v) => v.restaurantId === restaurantId);
  },

  async logVisit(
    restaurantId: string,
    visitData: {
      visitDate: string;
      orderedDishes: string[];
      spentAmount?: number;
      rating: number;
      wouldRevisit: boolean;
      notes?: string;
    }
  ): Promise<VisitRecord> {
    const userId = await getSessionUserId();
    const scope = userId || 'demo';

    const newVisit: VisitRecord = {
      id: 'visit-' + Date.now(),
      userId: scope,
      restaurantId,
      visitDate: visitData.visitDate,
      orderedDishes: visitData.orderedDishes,
      spentAmount: visitData.spentAmount,
      currency: 'INR',
      rating: visitData.rating,
      wouldRevisit: visitData.wouldRevisit,
      notes: visitData.notes,
      createdAt: new Date().toISOString(),
    };

    if (userId && supabase) {
      const { data, error } = await supabase
        .from('visits')
        .insert({
          user_id: userId,
          restaurant_id: restaurantId,
          visit_date: visitData.visitDate,
          ordered_dishes: visitData.orderedDishes,
          spent_amount: visitData.spentAmount ?? null,
          currency: 'INR',
          rating: visitData.rating,
          would_revisit: visitData.wouldRevisit,
          notes: visitData.notes || '',
        })
        .select()
        .single();

      if (!error && data) {
        newVisit.id = data.id;
      }

      await supabase
        .from('saved_places')
        .update({
          visit_status: 'visited',
          personal_rating: visitData.rating,
        })
        .eq('user_id', userId)
        .eq('restaurant_id', restaurantId);
    }

    const currentVisits = offlineStorage.loadVisits(scope);
    offlineStorage.saveVisits([newVisit, ...currentVisits], scope);

    const places = offlineStorage.loadSavedPlaces(scope);
    const updatedPlaces = places.map((p) =>
      p.restaurantId === restaurantId
        ? {
            ...p,
            visitStatus: 'visited' as const,
            personalRating: visitData.rating,
            updatedAt: new Date().toISOString(),
          }
        : p
    );
    offlineStorage.saveSavedPlaces(updatedPlaces, scope);

    return newVisit;
  },

  async deleteVisit(visitId: string): Promise<boolean> {
    const userId = await getSessionUserId();
    const scope = userId || 'demo';

    const currentVisits = offlineStorage.loadVisits(scope);
    offlineStorage.saveVisits(
      currentVisits.filter((v) => v.id !== visitId),
      scope
    );

    if (userId && supabase) {
      await supabase.from('visits').delete().eq('id', visitId);
    }
    return true;
  },

  /**
   * Import Kerala sample spots into an authenticated user's empty Supabase account
   */
  async seedSampleDataToUserAccount(): Promise<void> {
    const userId = await getSessionUserId();
    if (!userId || !supabase) return;

    // Seed top 4 signature spots across Kochi, Kozhikode, Thrissur, Palakkad
    const picks = [
      SAMPLE_SAVED_PLACES[0],
      SAMPLE_SAVED_PLACES[2],
      SAMPLE_SAVED_PLACES[4],
      SAMPLE_SAVED_PLACES[5],
    ];

    for (const sample of picks) {
      await this.addRestaurant({
        name: sample.restaurant.name,
        description: sample.restaurant.description,
        address: sample.restaurant.address,
        city: sample.restaurant.city,
        state: sample.restaurant.state,
        country: sample.restaurant.country,
        latitude: sample.restaurant.latitude,
        longitude: sample.restaurant.longitude,
        cuisine: sample.restaurant.cuisine,
        priceRange: sample.restaurant.priceRange,
        mustTryDishes: sample.restaurant.mustTryDishes,
        coverImageUrl: sample.restaurant.coverImageUrl,
        phone: sample.restaurant.phone,
        openingHours: sample.restaurant.openingHours,
        sources: sample.sources,
        personalNotes: sample.personalNotes,
        visitStatus: sample.visitStatus,
        isFavorite: sample.isFavorite,
      });
    }
  },
};
