export {
  parseSocialUrl,
  detectSocialPlatform,
  isValidUrl,
  normalizeUrl,
  extractCoordsFromMapsUrl,
  extractFirstUrlFromText,
  parseShareTargetParams,
} from '../utils/urlHelper';

export type {
  SocialUrlStatus,
  ParsedSocialUrlResult,
  PlatformDetectionResult,
} from '../utils/urlHelper';
