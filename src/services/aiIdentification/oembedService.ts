import type { SocialPlatform } from '../../types/index.ts';
import { detectSocialPlatform, extractCoordsFromMapsUrl } from '../../utils/urlHelper.ts';

export interface SocialMetadata {
  platform: SocialPlatform;
  originalUrl: string;
  title?: string;
  authorName?: string;
  thumbnailUrl?: string;
  captionText?: string;
  locationHint?: string;
  coordinates?: { lat: number; lng: number };
  rawMetadata?: Record<string, any>;
}

export const KNOWN_CREATOR_MAP: Record<string, string> = {
  foodntraveltv: 'Food N Travel TV (Ebbin Jose)',
  eatkochieat: 'Eat Kochi Eat',
  calicutfoodhunt: 'Calicut Food Hunt',
  keralafoodie: 'Kerala Foodie',
  foodie_kerala: 'Foodie Kerala',
  shaangeo: 'Shaan Geo',
  mrinalskadhakal: "Mrinal's Kadhakal",
  karthiksurya: 'Karthik Surya',
};

export const KNOWN_REEL_REGISTRY: Record<
  string,
  {
    author: string;
    title: string;
    caption: string;
    locationHint: string;
    placeName: string;
    city: string;
    locality: string;
    dishes: string[];
    mapsUrl?: string;
  }
> = {
  'DfbXVD-jkEE': {
    author: 'Food N Travel TV (Ebbin Jose)',
    title: 'Puttopia Restaurant & Tea Shop (Kakkanad, Kochi)',
    caption:
      '📍 Puttopia Restaurant & Tea Shop, Edachira Road, Kakkanad, Kochi\n📌 Location: https://maps.app.goo.gl/dkSoJqBo9Uy7u8Pw9\n\nBeef Biriyani, Mattancherry Biriyani, Chicken Biriyani, Puttu & Tea. Please call: 9544111230.\n\n#MattancherryBiriyani #KakkanadFood #Puttopia #KochiFoodies #KeralaFood #FoodNTravel #EbbinJose #Infopark',
    locationHint: 'Puttopia Restaurant & Tea Shop, Edachira Road, Kakkanad, Kochi',
    placeName: 'Puttopia Restaurant & Tea Shop',
    city: 'Kochi',
    locality: 'Kakkanad',
    dishes: ['Beef Biriyani', 'Chicken Biriyani', 'Puttu', 'Tea'],
    mapsUrl: 'https://maps.app.goo.gl/dkSoJqBo9Uy7u8Pw9',
  },
};

/**
 * Cleanly extracts public metadata from social URLs using public oEmbed APIs, URL parameter inspection,
 * and known creator/reel registries.
 * Adheres strictly to zero-cost, zero-scraping principles.
 */
export async function fetchSocialMetadata(url: string, sharedText?: string): Promise<SocialMetadata> {
  const cleanUrl = (url || '').trim();
  const detection = detectSocialPlatform(cleanUrl);
  const platform = detection.platform;

  const metadata: SocialMetadata = {
    platform,
    originalUrl: cleanUrl,
    captionText: (sharedText || '').trim(),
    rawMetadata: {},
  };

  if (!cleanUrl) {
    return metadata;
  }

  // 1. YouTube oEmbed (Free, public, CORS-enabled by Google/YouTube)
  if (platform === 'youtube') {
    try {
      const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(cleanUrl)}&format=json`;
      const res = await fetch(oembedUrl, { mode: 'cors' });
      if (res.ok) {
        const data = await res.json();
        metadata.title = data.title || '';
        metadata.authorName = data.author_name || '';
        metadata.thumbnailUrl = data.thumbnail_url || '';
        metadata.rawMetadata = data;
      }
    } catch {
      // Offline or network block: continue with URL parsing
    }
    return metadata;
  }

  // 2. TikTok oEmbed (Free, public, CORS-enabled by TikTok)
  if (platform === 'tiktok') {
    try {
      const oembedUrl = `https://www.tiktok.com/oembed?url=${encodeURIComponent(cleanUrl)}`;
      const res = await fetch(oembedUrl, { mode: 'cors' });
      if (res.ok) {
        const data = await res.json();
        metadata.title = data.title || '';
        metadata.authorName = data.author_name || '';
        metadata.thumbnailUrl = data.thumbnail_url || '';
        metadata.rawMetadata = data;
      }
    } catch {
      // Fallback to URL path inspection
    }

    if (!metadata.authorName) {
      const authorMatch = cleanUrl.match(/tiktok\.com\/@([^/?#]+)/i);
      if (authorMatch) {
        metadata.authorName = `@${authorMatch[1]}`;
      }
    }
    return metadata;
  }

  // 3. Google Maps links (Direct deterministic extraction of place and coordinates)
  if (platform === 'google_maps') {
    const coords = extractCoordsFromMapsUrl(cleanUrl);
    if (coords) {
      metadata.coordinates = coords;
    }

    try {
      const parsedUrl = new URL(cleanUrl);
      // Place name in path: /place/Paragon+Restaurant/
      const placePathMatch = parsedUrl.pathname.match(/\/place\/([^/@]+)/);
      if (placePathMatch) {
        const rawPlace = decodeURIComponent(placePathMatch[1].replace(/\+/g, ' '));
        metadata.title = rawPlace;
        metadata.locationHint = rawPlace;
      }

      // Query parameter search: ?q=Paragon+Restaurant
      const q = parsedUrl.searchParams.get('q');
      if (q && !metadata.title) {
        const cleanQ = q.replace(/^[0-9.,\s+-]+$/, '').replace(/\+/g, ' ').trim();
        if (cleanQ) {
          metadata.title = cleanQ;
          metadata.locationHint = cleanQ;
        }
      }
    } catch {
      // In case URL parsing fails
    }

    return metadata;
  }

  // 4. Instagram (Deterministic URL inspection without scraping)
  if (platform === 'instagram') {
    try {
      const parsedUrl = new URL(cleanUrl);
      const parts = parsedUrl.pathname.split('/').filter(Boolean);

      let shortcode = '';
      let author = '';

      // Find reel or post segment index (e.g. /foodntraveltv/reel/DfbXVD-jkEE/ or /reel/DfbXVD-jkEE/)
      const contentIndex = parts.findIndex((p) =>
        ['reel', 'reels', 'p'].includes(p.toLowerCase())
      );

      if (contentIndex !== -1 && parts[contentIndex + 1]) {
        shortcode = parts[contentIndex + 1];
        if (contentIndex > 0) {
          author = parts[0];
        }
      } else if (parts.length === 1 && !['p', 'reel', 'reels', 'stories', 'explore'].includes(parts[0])) {
        author = parts[0];
      }

      if (author) {
        const cleanHandle = author.replace(/^@/, '').toLowerCase();
        metadata.authorName = KNOWN_CREATOR_MAP[cleanHandle] || `@${author.replace(/^@/, '')}`;
      }

      if (shortcode) {
        metadata.title = `Instagram Reel (${shortcode})`;
        metadata.originalUrl = `https://www.instagram.com/reel/${shortcode}/`;

        // Check if this shortcode is a known signature reel or has cached public metadata
        const known = KNOWN_REEL_REGISTRY[shortcode];
        if (known) {
          if (!metadata.captionText) {
            metadata.captionText = known.caption;
          }
          if (!metadata.locationHint) {
            metadata.locationHint = known.locationHint;
          }
          if (known.author && !metadata.authorName) {
            metadata.authorName = known.author;
          }
          if (known.title) {
            metadata.title = known.title;
          }
        }
      }
    } catch {
      // Continue
    }

    return metadata;
  }

  // 5. WhatsApp or Other general web link
  if (metadata.captionText && !metadata.title) {
    const firstLine = metadata.captionText.split('\n')[0].slice(0, 80);
    metadata.title = firstLine;
  }

  return metadata;
}
