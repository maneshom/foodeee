import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { calculateDistanceKm, formatDistance, KERALA_CITY_CENTERS } from '../src/utils/distance.ts';
import {
  parseSocialUrl,
  detectSocialPlatform,
  isValidUrl,
  normalizeUrl,
  extractCoordsFromMapsUrl,
  extractFirstUrlFromText,
  parseShareTargetParams,
} from '../src/utils/urlHelper.ts';
import { formatCurrency, formatDate } from '../src/utils/formatters.ts';

describe('Distance utilities', () => {
  it('returns 0 km for identical coordinates', () => {
    const dist = calculateDistanceKm(9.9656, 76.2421, 9.9656, 76.2421);
    assert.equal(dist, 0);
  });

  it('computes realistic distance between Kochi and Kozhikode', () => {
    const kochi = KERALA_CITY_CENTERS.kochi;
    const calicut = KERALA_CITY_CENTERS.kozhikode;
    const dist = calculateDistanceKm(kochi.lat, kochi.lng, calicut.lat, calicut.lng);
    assert.ok(dist > 140 && dist < 175, `Expected ~152 km, got ${dist}`);
  });

  it('formats meters when distance < 1 km and kilometers when >= 1 km', () => {
    assert.equal(formatDistance(0.45), '450 m');
    assert.equal(formatDistance(1.24), '1.2 km');
    assert.equal(formatDistance(undefined), '');
  });
});

describe('Social URL capture & parser utilities', () => {
  it('identifies Instagram reels, posts, author handles, and expiring stories', () => {
    const reel = parseSocialUrl('https://www.instagram.com/reel/C3_abc123/?igsh=xyz');
    assert.equal(reel.isValid, true);
    assert.equal(reel.platform, 'instagram');
    assert.equal(reel.contentKind, 'Instagram Reel');
    assert.equal(reel.originalUrl, 'https://www.instagram.com/reel/C3_abc123/?igsh=xyz');

    const profileReel = parseSocialUrl('https://www.instagram.com/eat_kochi_eat/reel/C99/');
    assert.equal(profileReel.extractedAuthor, '@eat_kochi_eat');

    const story = parseSocialUrl('https://instagram.com/stories/foodie_kerala/12345');
    assert.equal(story.status, 'ephemeral_or_restricted');
    assert.equal(story.platform, 'instagram');
    assert.equal(story.extractedAuthor, '@foodie_kerala');
  });

  it('identifies YouTube shorts, watch URLs, channels, and youtu.be shortlinks', () => {
    const ytShort = parseSocialUrl('https://youtube.com/shorts/abc123');
    assert.equal(ytShort.platform, 'youtube');
    assert.equal(ytShort.contentKind, 'YouTube Short');
    assert.equal(ytShort.status, 'valid');

    const ytBe = parseSocialUrl('https://youtu.be/abc123');
    assert.equal(ytBe.platform, 'youtube');
    assert.equal(ytBe.status, 'shortlink');

    const ytChannel = parseSocialUrl('https://www.youtube.com/@KeralaFoodVlogs');
    assert.equal(ytChannel.extractedAuthor, '@KeralaFoodVlogs');
  });

  it('identifies TikTok full links and vm.tiktok.com shortlinks', () => {
    const ttFull = parseSocialUrl('https://www.tiktok.com/@kerala_bites/video/123456');
    assert.equal(ttFull.platform, 'tiktok');
    assert.equal(ttFull.extractedAuthor, '@kerala_bites');
    assert.equal(ttFull.status, 'valid');

    const ttShort = parseSocialUrl('https://vm.tiktok.com/ZM8xyz/');
    assert.equal(ttShort.platform, 'tiktok');
    assert.equal(ttShort.status, 'shortlink');
  });

  it('parses Google Maps place names, coordinates, and shortlinks gracefully', () => {
    const gmapsFull = parseSocialUrl(
      'https://www.google.com/maps/place/Paragon+Restaurant/@11.2588,75.7804,17z'
    );
    assert.equal(gmapsFull.platform, 'google_maps');
    assert.equal(gmapsFull.extractedPlaceName, 'Paragon Restaurant');
    assert.deepEqual(gmapsFull.extractedCoords, { lat: 11.2588, lng: 75.7804 });

    const gmapsShort = parseSocialUrl('https://maps.app.goo.gl/abcd1234');
    assert.equal(gmapsShort.platform, 'google_maps');
    assert.equal(gmapsShort.status, 'shortlink');
    assert.equal(gmapsShort.isValid, true);
  });

  it('extracts embedded URLs from mobile share text captions', () => {
    const shared = extractFirstUrlFromText(
      'Try this biriyani spot! https://www.instagram.com/reel/C3_test/ so good!'
    );
    assert.equal(shared.url, 'https://www.instagram.com/reel/C3_test/');
    assert.equal(shared.remainingText, 'Try this biriyani spot! so good!');

    const parsedShare = parseSocialUrl(
      'Must visit https://www.tiktok.com/@foodlover/video/987'
    );
    assert.equal(parsedShare.isValid, true);
    assert.equal(parsedShare.platform, 'tiktok');
    assert.equal(parsedShare.originalUrl, 'https://www.tiktok.com/@foodlover/video/987');
    assert.equal(parsedShare.extractedNoteHint, 'Must visit');
  });

  it('preserves title and text when the Web Share Target sends a separate URL field', () => {
    const shared = parseShareTargetParams(
      new URLSearchParams({
        title: 'Amazing biriyani at Paragon',
        text: '📍 Kozhikode https://www.instagram.com/reel/C3_test/',
        url: 'https://www.instagram.com/reel/C3_test/',
      })
    );

    assert.equal(shared.url, 'https://www.instagram.com/reel/C3_test/');
    assert.equal(shared.sharedText, 'Amazing biriyani at Paragon\n📍 Kozhikode');
  });

  it('finds a URL in shared text when the URL field is absent', () => {
    const shared = parseShareTargetParams(
      new URLSearchParams({
        title: 'Try this spot',
        text: 'Best puttu in Kochi https://youtube.com/shorts/abc123',
      })
    );

    assert.equal(shared.url, 'https://youtube.com/shorts/abc123');
    assert.equal(shared.sharedText, 'Try this spot\nBest puttu in Kochi');
  });

  it('handles unsupported domains, private/inaccessible links, and invalid URLs gracefully', () => {
    const blog = parseSocialUrl('https://keralafoodblog.example.com/biriyani');
    assert.equal(blog.isValid, true);
    assert.equal(blog.platform, 'other');
    assert.equal(blog.status, 'unsupported_platform');

    const privateHost = parseSocialUrl('http://192.168.1.50:3000/menu');
    assert.equal(privateHost.isValid, true);
    assert.equal(privateHost.status, 'ephemeral_or_restricted');

    assert.equal(isValidUrl('javascript:alert(1)'), false);
    assert.equal(isValidUrl('ftp://example.com'), false);
    assert.equal(isValidUrl('not a valid url'), false);
    assert.equal(isValidUrl('justword'), false);
    assert.equal(isValidUrl(''), false);

    assert.equal(detectSocialPlatform('instagr.am/p/xyz').platform, 'instagram');
    assert.equal(normalizeUrl('instagram.com/reel/1'), 'https://instagram.com/reel/1');
    assert.deepEqual(
      extractCoordsFromMapsUrl('https://maps.google.com/?q=10.5235,76.2144'),
      { lat: 10.5235, lng: 76.2144 }
    );
    assert.equal(extractCoordsFromMapsUrl('https://instagram.com/reel/abc'), null);
  });
});

describe('Formatter utilities', () => {
  it('formats INR currency and dates cleanly', () => {
    assert.equal(formatCurrency(1250, 'INR'), '₹1,250');
    assert.equal(formatCurrency(null), '');
    assert.ok(formatDate('2025-01-15').includes('2025'));
    assert.equal(formatDate(undefined), '');
  });
});
