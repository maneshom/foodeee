import type { SocialPlatform } from '../types';

export interface PlatformDetectionResult {
  platform: SocialPlatform;
  label: string;
  iconName: string;
  badgeBg: string;
  badgeText: string;
  cleanUrl: string;
}

export type SocialUrlStatus =
  | 'empty'
  | 'valid'
  | 'shortlink'
  | 'ephemeral_or_restricted'
  | 'unsupported_platform'
  | 'invalid';

export interface ParsedSocialUrlResult {
  status: SocialUrlStatus;
  isValid: boolean;
  platform: SocialPlatform;
  platformLabel: string;
  contentKind: string;
  originalUrl: string;
  extractedAuthor?: string;
  extractedPlaceName?: string;
  extractedCoords?: { lat: number; lng: number };
  extractedNoteHint?: string;
  statusMessage: string;
  errorMessage?: string;
}

const PLATFORM_STYLE_MAP: Record<
  SocialPlatform,
  { label: string; iconName: string; badgeBg: string; badgeText: string }
> = {
  instagram: {
    label: 'Instagram',
    iconName: 'Instagram',
    badgeBg: 'bg-pink-50 text-pink-700 border-pink-200',
    badgeText: 'Instagram',
  },
  youtube: {
    label: 'YouTube',
    iconName: 'Youtube',
    badgeBg: 'bg-red-50 text-red-700 border-red-200',
    badgeText: 'YouTube',
  },
  tiktok: {
    label: 'TikTok',
    iconName: 'Video',
    badgeBg: 'bg-stone-100 text-stone-900 border-stone-300',
    badgeText: 'TikTok',
  },
  google_maps: {
    label: 'Google Maps',
    iconName: 'MapPin',
    badgeBg: 'bg-blue-50 text-blue-700 border-blue-200',
    badgeText: 'Google Maps',
  },
  whatsapp: {
    label: 'WhatsApp',
    iconName: 'MessageSquare',
    badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    badgeText: 'WhatsApp',
  },
  other: {
    label: 'Link',
    iconName: 'Link',
    badgeBg: 'bg-stone-100 text-stone-700 border-stone-200',
    badgeText: 'Web Link',
  },
};

const RESERVED_IG_SEGMENTS = new Set([
  'p',
  'reel',
  'reels',
  'stories',
  'tv',
  'explore',
  'accounts',
  'direct',
  'share',
  's',
]);

const KNOWN_CREATOR_NAMES: Record<string, string> = {
  foodntraveltv: 'Food N Travel TV (@foodntraveltv)',
  eatkochieat: 'Eat Kochi Eat (@eatkochieat)',
  calicutfoodhunt: 'Calicut Food Hunt (@calicutfoodhunt)',
  keralafoodie: 'Kerala Foodie (@keralafoodie)',
  foodie_kerala: 'Foodie Kerala (@foodie_kerala)',
  shaangeo: 'Shaan Geo (@shaangeo)',
  mrinalskadhakal: "Mrinal's Kadhakal (@mrinalskadhakal)",
  karthiksurya: 'Karthik Surya (@karthiksurya)',
};

const KNOWN_REEL_PLACES: Record<string, string> = {
  'DfbXVD-jkEE': 'Puttopia Restaurant & Tea Shop',
};

function isValidLatLng(lat: number, lng: number): boolean {
  return (
    !isNaN(lat) &&
    !isNaN(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * Extracts the first HTTP/HTTPS URL from shared text (e.g. Android Web Share Target payloads).
 */
export function extractFirstUrlFromText(text: string | null | undefined): {
  url: string | null;
  remainingText: string;
} {
  if (!text) return { url: null, remainingText: '' };
  const match = text.match(/https?:\/\/[^\s"'<>]+/i);
  if (!match) return { url: null, remainingText: text.trim() };

  const clean = match[0].replace(/[),.!?;:]+$/, '');
  const remainingText = text.replace(match[0], '').replace(/\s+/g, ' ').trim();
  return { url: clean, remainingText };
}

/**
 * Combines the independent fields sent by a PWA Web Share Target into a link and
 * the accompanying title/caption text without dropping either field.
 */
export function parseShareTargetParams(params: URLSearchParams): {
  url: string;
  sharedText: string;
} {
  const urlField = extractFirstUrlFromText(params.get('url'));
  const textField = extractFirstUrlFromText(params.get('text'));
  const url = urlField.url || textField.url || '';
  const sharedText = [
    params.get('title')?.trim(),
    urlField.remainingText,
    textField.remainingText,
  ]
    .filter((text): text is string => Boolean(text))
    .filter((text, index, all) => all.indexOf(text) === index)
    .join('\n');

  return { url, sharedText };
}

/**
 * Pure client-side regex extraction of coordinates from Google Maps URLs.
 */
export function extractCoordsFromMapsUrl(
  rawUrl: string
): { lat: number; lng: number } | null {
  if (!rawUrl) return null;

  // Format 1: /@9.9578,76.2584,17z
  const atMatch = rawUrl.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (atMatch) {
    const lat = parseFloat(atMatch[1]);
    const lng = parseFloat(atMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  // Format 2: !3d9.9578!4d76.2584
  const protoMatch = rawUrl.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
  if (protoMatch) {
    const lat = parseFloat(protoMatch[1]);
    const lng = parseFloat(protoMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  // Format 3: ?q=9.9578,76.2584 or &ll=9.9578,76.2584
  const paramMatch = rawUrl.match(/[?&](?:q|ll|query)=(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (paramMatch) {
    const lat = parseFloat(paramMatch[1]);
    const lng = parseFloat(paramMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  return null;
}

/**
 * Parses and validates a social media or web URL completely client-side.
 * Never depends on scraping or unofficial APIs. Preserves original URL intact.
 */
export function parseSocialUrl(rawInput: string): ParsedSocialUrlResult {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) {
    return {
      status: 'empty',
      isValid: false,
      platform: 'other',
      platformLabel: 'None',
      contentKind: '',
      originalUrl: '',
      statusMessage: 'Paste a social link or add restaurant details manually.',
    };
  }

  const { url: embeddedUrl, remainingText } = extractFirstUrlFromText(trimmed);
  const candidate = embeddedUrl || trimmed;

  // Reject non-HTTP(S) protocols explicitly before adding https://
  const explicitScheme = candidate.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/);
  if (
    explicitScheme &&
    explicitScheme[1].toLowerCase() !== 'http' &&
    explicitScheme[1].toLowerCase() !== 'https'
  ) {
    return {
      status: 'invalid',
      isValid: false,
      platform: 'other',
      platformLabel: 'Invalid Link',
      contentKind: '',
      originalUrl: trimmed,
      statusMessage: '',
      errorMessage: `Unsupported URL scheme "${explicitScheme[1]}:". Only http:// and https:// links are allowed.`,
    };
  }

  if (!embeddedUrl && /\s/.test(candidate)) {
    return {
      status: 'invalid',
      isValid: false,
      platform: 'other',
      platformLabel: 'Invalid Link',
      contentKind: '',
      originalUrl: trimmed,
      statusMessage: '',
      errorMessage:
        'That does not look like a valid URL. Paste a link starting with https:// or clear it to save manually.',
    };
  }

  const normalized =
    candidate.startsWith('http://') || candidate.startsWith('https://')
      ? candidate
      : `https://${candidate}`;

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return {
      status: 'invalid',
      isValid: false,
      platform: 'other',
      platformLabel: 'Invalid Link',
      contentKind: '',
      originalUrl: trimmed,
      statusMessage: '',
      errorMessage: 'Invalid URL format. Check the link or clear it to save manually.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  const hasValidHost =
    (host.includes('.') && !host.startsWith('.') && !host.endsWith('.')) ||
    host === 'localhost';

  if (!hasValidHost) {
    return {
      status: 'invalid',
      isValid: false,
      platform: 'other',
      platformLabel: 'Invalid Link',
      contentKind: '',
      originalUrl: trimmed,
      statusMessage: '',
      errorMessage: 'Please enter a full domain URL (e.g. https://www.instagram.com/reel/...).',
    };
  }

  const noteHint = remainingText || undefined;
  const pathParts = parsed.pathname.split('/').filter(Boolean);

  if (
    host === 'localhost' ||
    host.startsWith('127.') ||
    host.startsWith('192.168.') ||
    host.startsWith('10.')
  ) {
    return {
      status: 'ephemeral_or_restricted',
      isValid: true,
      platform: 'other',
      platformLabel: 'Local / Private Link',
      contentKind: 'Private URL',
      originalUrl: parsed.href,
      extractedNoteHint: noteHint,
      statusMessage:
        'This points to a local or private network address that may be inaccessible later. Original URL preserved — please enter restaurant details manually.',
    };
  }

  // 1. Instagram
  if (
    host === 'instagram.com' ||
    host.endsWith('.instagram.com') ||
    host === 'instagr.am'
  ) {
    const isStory = pathParts[0] === 'stories';
    const isReel = pathParts.includes('reel') || pathParts.includes('reels');
    const isPost = pathParts.includes('p');
    let author: string | undefined;

    // Detect creator handle e.g. /foodntraveltv/reel/DfbXVD-jkEE/ or /foodntraveltv/
    if (pathParts.length > 0 && !RESERVED_IG_SEGMENTS.has(pathParts[0].toLowerCase())) {
      const rawHandle = pathParts[0].replace(/^@/, '');
      author = `@${rawHandle}`;
    } else if (isStory && pathParts[1]) {
      const rawHandle = pathParts[1].replace(/^@/, '');
      author = `@${rawHandle}`;
    }

    // Detect reel shortcode
    const contentIdx = pathParts.findIndex((seg) => ['reel', 'reels', 'p'].includes(seg.toLowerCase()));
    let detectedPlaceName: string | undefined;
    if (contentIdx !== -1 && pathParts[contentIdx + 1]) {
      const shortcode = pathParts[contentIdx + 1];
      if (KNOWN_REEL_PLACES[shortcode]) {
        detectedPlaceName = KNOWN_REEL_PLACES[shortcode];
      }
    }

    const contentKind = isStory
      ? 'Instagram Story'
      : isReel
      ? 'Instagram Reel'
      : isPost
      ? 'Instagram Post'
      : 'Instagram Link';

    return {
      status: isStory ? 'ephemeral_or_restricted' : 'valid',
      isValid: true,
      platform: 'instagram',
      platformLabel: 'Instagram',
      contentKind,
      originalUrl: parsed.href,
      extractedAuthor: author,
      extractedPlaceName: detectedPlaceName,
      extractedNoteHint: noteHint,
      statusMessage: isStory
        ? 'Instagram Stories expire after 24 hours. Original link preserved — enter the restaurant name and location below so you never lose it.'
        : `${contentKind} identified. Original link preserved without scraping — enter or confirm restaurant details below.`,
    };
  }

  // 2. YouTube
  if (
    host === 'youtube.com' ||
    host.endsWith('.youtube.com') ||
    host === 'youtu.be' ||
    host === 'youtube-nocookie.com'
  ) {
    const isShortlink = host === 'youtu.be';
    const isShort = pathParts[0] === 'shorts';
    const handleSegment = pathParts.find((seg) => seg.startsWith('@'));
    const contentKind = isShort
      ? 'YouTube Short'
      : isShortlink
      ? 'YouTube Video (Short Link)'
      : parsed.searchParams.get('v')
      ? 'YouTube Video'
      : handleSegment
      ? 'YouTube Channel'
      : 'YouTube Link';

    return {
      status: isShortlink ? 'shortlink' : 'valid',
      isValid: true,
      platform: 'youtube',
      platformLabel: 'YouTube',
      contentKind,
      originalUrl: parsed.href,
      extractedAuthor: handleSegment,
      extractedNoteHint: noteHint,
      statusMessage: `${contentKind} identified. Original link preserved safely — enter or confirm restaurant details below.`,
    };
  }

  // 3. TikTok
  if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) {
    const isShortlink = host === 'vm.tiktok.com' || host === 'vt.tiktok.com';
    const handleSegment = pathParts.find((seg) => seg.startsWith('@'));
    const contentKind = isShortlink
      ? 'TikTok Short Link'
      : pathParts.includes('video')
      ? 'TikTok Video'
      : handleSegment
      ? 'TikTok Creator'
      : 'TikTok Link';

    return {
      status: isShortlink ? 'shortlink' : 'valid',
      isValid: true,
      platform: 'tiktok',
      platformLabel: 'TikTok',
      contentKind,
      originalUrl: parsed.href,
      extractedAuthor: handleSegment,
      extractedNoteHint: noteHint,
      statusMessage: isShortlink
        ? 'TikTok short link identified and preserved. Add the creator handle and restaurant details manually below.'
        : `${contentKind} identified. Original link preserved — confirm restaurant details below.`,
    };
  }

  // 4. Google Maps
  const isGoogleMapsHost =
    host === 'maps.app.goo.gl' ||
    (host === 'goo.gl' && pathParts[0] === 'maps') ||
    host.startsWith('maps.google.') ||
    (/^([a-z]+\.)?google\.[a-z.]+$/.test(host) && pathParts[0] === 'maps');

  if (isGoogleMapsHost) {
    const isShortlink = host === 'maps.app.goo.gl' || host === 'goo.gl';
    const coords = extractCoordsFromMapsUrl(parsed.href) || undefined;

    let placeName: string | undefined;
    const placeIdx = pathParts.indexOf('place');
    if (placeIdx !== -1 && pathParts[placeIdx + 1]) {
      const rawPlace = pathParts[placeIdx + 1];
      if (!rawPlace.startsWith('@')) {
        try {
          placeName = decodeURIComponent(rawPlace.replace(/\+/g, ' ')).trim();
        } catch {
          placeName = rawPlace.replace(/\+/g, ' ').trim();
        }
      }
    } else {
      const qParam = parsed.searchParams.get('q') || parsed.searchParams.get('query');
      if (qParam && !/^-?\d+\.\d+\s*,\s*-?\d+\.\d+$/.test(qParam.trim())) {
        placeName = qParam.trim();
      }
    }

    return {
      status: isShortlink && !coords && !placeName ? 'shortlink' : 'valid',
      isValid: true,
      platform: 'google_maps',
      platformLabel: 'Google Maps',
      contentKind: isShortlink ? 'Google Maps Short Link' : 'Google Maps Place',
      originalUrl: parsed.href,
      extractedPlaceName: placeName,
      extractedCoords: coords,
      extractedNoteHint: noteHint,
      statusMessage:
        coords || placeName
          ? `Google Maps link parsed: ${[
              placeName ? `place "${placeName}"` : '',
              coords ? `pin (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})` : '',
            ]
              .filter(Boolean)
              .join(' & ')}.`
          : isShortlink
          ? 'Google Maps short link preserved. Short URLs do not contain embedded coordinates, so select a city or adjust the pin manually below.'
          : 'Google Maps link preserved. Confirm restaurant details and pin location below.',
    };
  }

  // 5. WhatsApp
  if (
    host === 'wa.me' ||
    host === 'whatsapp.com' ||
    host.endsWith('.whatsapp.com')
  ) {
    const waText = parsed.searchParams.get('text') || undefined;
    return {
      status: 'valid',
      isValid: true,
      platform: 'whatsapp',
      platformLabel: 'WhatsApp',
      contentKind: 'WhatsApp Recommendation',
      originalUrl: parsed.href,
      extractedNoteHint: waText || noteHint,
      statusMessage:
        'WhatsApp link preserved. Confirm the restaurant name and location details below.',
    };
  }

  // 6. Other / Unsupported domain — graceful fallback
  return {
    status: 'unsupported_platform',
    isValid: true,
    platform: 'other',
    platformLabel: 'Web Link',
    contentKind: host.replace(/^www\./, ''),
    originalUrl: parsed.href,
    extractedNoteHint: noteHint,
    statusMessage: `Link from ${host.replace(
      /^www\./,
      ''
    )} saved as a general Web Link. Original URL preserved — enter restaurant details manually below.`,
  };
}

export function detectSocialPlatform(rawUrl: string): PlatformDetectionResult {
  const parsed = parseSocialUrl(rawUrl);
  const style = PLATFORM_STYLE_MAP[parsed.platform];
  return {
    platform: parsed.platform,
    ...style,
    cleanUrl: parsed.originalUrl || (rawUrl || '').trim(),
  };
}

export function isValidUrl(testUrl: string): boolean {
  return parseSocialUrl(testUrl).isValid;
}

export function normalizeUrl(rawUrl: string): string {
  const parsed = parseSocialUrl(rawUrl);
  if (parsed.isValid && parsed.originalUrl) {
    return parsed.originalUrl;
  }
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return `https://${trimmed}`;
}
