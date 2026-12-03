import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  extractRestaurantCandidatesFromText,
  cleanRestaurantName,
} from '../src/services/aiIdentification/nlpExtractor.ts';
import { checkDuplicateRestaurant } from '../src/services/aiIdentification/duplicateDetector.ts';
import { searchOsmLocations } from '../src/services/aiIdentification/geocodingService.ts';
import { extractSignboardPatterns } from '../src/services/aiIdentification/ocrService.ts';
import { runAiIdentificationPipeline } from '../src/services/aiIdentification/aiPipeline.ts';
import { SAMPLE_SAVED_PLACES } from '../src/data/sampleKeralaRestaurants.ts';
import type { Restaurant } from '../src/types/index.ts';

describe('AI Restaurant Identification Engine - Acceptance Criteria Tests', () => {
  // Scenario 1: Share an Instagram Reel containing an identifiable restaurant name
  it('Scenario 1: identifies restaurant from Instagram Reel with hashtag and location tag', () => {
    const reelCaption = 'Best Malabar biriyani experience in town! 📍 Paragon Restaurant, Kozhikode #ParagonRestaurant #KozhikodeFood';
    const candidates = extractRestaurantCandidatesFromText(reelCaption, 'instagram');

    assert.equal(candidates.length, 1);
    assert.equal(candidates[0].name, 'Paragon Restaurant');
    assert.equal(candidates[0].city, 'Kozhikode');
    assert.ok(candidates[0].confidenceScore >= 0.85);
    assert.ok(candidates[0].mustTryDishes.some((d) => d.includes('Biriyani')));
    assert.equal(candidates[0].identificationMethod, 'nlp_caption');
  });

  // Scenario 2: Share a YouTube Short containing restaurant details
  it('Scenario 2: identifies restaurant from YouTube Short details and dishes', () => {
    const ytCaption = 'Visiting Dhe Puttu in Kochi for their signature Kerala Porotta and Kizhi Puttu meals!';
    const candidates = extractRestaurantCandidatesFromText(ytCaption, 'youtube');

    assert.equal(candidates.length, 1);
    assert.equal(candidates[0].name, 'Dhe Puttu');
    assert.equal(candidates[0].city, 'Kochi');
    assert.ok(candidates[0].mustTryDishes.includes('Kerala Porotta') || candidates[0].mustTryDishes.includes('Puttu'));
    assert.ok(candidates[0].confidenceScore >= 0.8);
  });

  it('extracts restaurant details from a locally transcribed voice recommendation', () => {
    const transcript =
      'We are at Dhe Puttu in Kochi. You have to try the Kerala porotta and their puttu.';
    const candidates = extractRestaurantCandidatesFromText(transcript, 'youtube');

    assert.equal(candidates.length, 1);
    assert.equal(candidates[0].name, 'Dhe Puttu');
    assert.equal(candidates[0].city, 'Kochi');
    assert.ok(candidates[0].mustTryDishes.includes('Kerala Porotta'));
  });

  // Scenario 3: Share a post with a restaurant name in its caption
  it('Scenario 3: extracts restaurant name, city, and must-try dishes from caption recommendation', () => {
    const caption = 'Had an incredible lunch at Kayees Rahmathullah Cafe in Mattancherry. The Dum Mutton Biriyani was melt in mouth!';
    const candidates = extractRestaurantCandidatesFromText(caption, 'other');

    assert.equal(candidates.length, 1);
    assert.equal(candidates[0].name, 'Kayees Rahmathullah Cafe');
    assert.equal(candidates[0].city, 'Kochi');
    assert.equal(candidates[0].locality, 'Mattancherry');
    assert.ok(candidates[0].mustTryDishes.some((d) => d.toLowerCase().includes('biriyani')));
  });

  // Scenario 4: Share a post with no restaurant name in caption but a visible restaurant signboard (OCR)
  it('Scenario 4: extracts restaurant from OCR signboard when caption has no name', () => {
    const vagueCaption = 'Super delicious dinner tonight! 10/10 would recommend.';
    const ocrRawText = 'WELCOME TO\nPARAGON RESTAURANT\nSINCE 1939\nAUTHENTIC MALABAR CUISINE';
    const ocrSignboards = extractSignboardPatterns(ocrRawText);

    assert.ok(ocrSignboards.includes('Paragon Restaurant'));

    const candidates = extractRestaurantCandidatesFromText(vagueCaption, 'instagram', ocrSignboards);
    assert.equal(candidates.length, 1);
    assert.equal(candidates[0].name, 'Paragon Restaurant');
    assert.equal(candidates[0].identificationMethod, 'ocr_signboard');
    assert.ok(candidates[0].confidenceScore >= 0.85);
    assert.ok(candidates[0].extractedFacts.some((f) => f.includes('OCR')));
  });

  // Scenario 5: Share a post containing multiple restaurants
  it('Scenario 5: detects and separates multiple restaurants from a single curated post', () => {
    const roundupText = `Top 3 must-visit places in Kochi:
1. Paragon Restaurant - Best fish curry meals
2. Dhe Puttu - Famous for fusion puttu
3. Arippa Restaurant - Authentic Kerala porotta & beef roast`;

    const candidates = extractRestaurantCandidatesFromText(roundupText, 'instagram');

    assert.equal(candidates.length, 3);
    assert.equal(candidates[0].name, 'Paragon Restaurant');
    assert.equal(candidates[1].name, 'Dhe Puttu');
    assert.equal(candidates[2].name, 'Arippa Restaurant');
    assert.ok(candidates[0].mustTryDishes.some((d) => d.toLowerCase().includes('fish curry')));
    assert.ok(candidates[2].mustTryDishes.some((d) => d.toLowerCase().includes('porotta') || d.toLowerCase().includes('beef')));
  });

  // Scenario 6: Share the same restaurant from two different creators (duplicate detection)
  it('Scenario 6: prevents duplicate creation when two creators share the same venue', () => {
    const existingRestaurants: Restaurant[] = [
      SAMPLE_SAVED_PLACES[0].restaurant, // Kayees Rahmathullah Cafe
      SAMPLE_SAVED_PLACES[2].restaurant, // Paragon Restaurant (Kozhikode)
    ];

    // Creator A shared "Paragon Restaurant" in Kozhikode
    // Creator B shares "Hotel Paragon" in Kozhikode
    const duplicateCheck = checkDuplicateRestaurant(
      'Hotel Paragon',
      'Kozhikode',
      11.2588,
      75.7804,
      existingRestaurants
    );

    assert.equal(duplicateCheck.isDuplicate, true);
    assert.ok(duplicateCheck.existingRestaurant);
    assert.ok(duplicateCheck.existingRestaurant?.name.includes('Paragon'));
    assert.ok(duplicateCheck.similarityScore >= 0.85);
    assert.ok(duplicateCheck.matchReason?.includes('Paragon Restaurant'));
  });

  // Scenario 7: Share a post where the restaurant cannot be identified
  it('Scenario 7: handles inconclusive posts gracefully without inventing fake data', () => {
    const genericText = 'Great vibes and food with friends today! #weekend #food #yummy';
    const candidates = extractRestaurantCandidatesFromText(genericText, 'tiktok');

    // Should not claim high confidence or hallucinate a restaurant
    if (candidates.length > 0) {
      assert.ok(candidates[0].confidenceScore < 0.6);
      assert.ok(candidates[0].inferredDetails.some((d) => d.includes('not be confirmed')));
    }
  });

  // Scenario 8: Share a restaurant with multiple branches
  it('Scenario 8: retrieves branches and preserves branch selection options', async () => {
    // OpenStreetMap search for Paragon in Kerala
    const { branches, primarySource } = await searchOsmLocations('Paragon', 'Kozhikode');

    assert.ok(branches.length >= 1);
    assert.ok(branches[0].latitude !== 0 && branches[0].longitude !== 0);
    assert.ok(primarySource === 'osm_nominatim' || primarySource === 'approximate');
  });

  // Scenario 9: Verify that saved restaurants appear on the user's map (valid coordinates)
  it('Scenario 9: provides valid geographical coordinates suitable for Leaflet map markers', async () => {
    const result = await runAiIdentificationPipeline({
      url: 'https://www.google.com/maps/place/Kayees+Rahmathullah+Cafe/@9.9656,76.2421,17z',
      sharedText: 'Best biriyani spot in Mattancherry',
      existingPlaces: SAMPLE_SAVED_PLACES,
    });

    assert.equal(result.status, 'completed');
    assert.ok(result.candidates.length > 0);
    const candidate = result.candidates[0];

    // Coordinates must be strictly in Kerala bounds (lat ~ 8 to 13, lng ~ 74 to 78)
    assert.ok(candidate.latitude >= 8.0 && candidate.latitude <= 13.0, `Lat: ${candidate.latitude}`);
    assert.ok(candidate.longitude >= 74.0 && candidate.longitude <= 78.0, `Lng: ${candidate.longitude}`);
    assert.ok(candidate.confidence === 'high');
  });

  // Scenario 10: Verify that the original source URL is preserved
  it('Scenario 10: preserves the exact original social media URL for clickable attribution', async () => {
    const rawReelUrl = 'https://www.instagram.com/reel/C7xyz12345/?igsh=MWZz';
    const result = await runAiIdentificationPipeline({
      url: rawReelUrl,
      sharedText: '📍 Paragon Restaurant, Kozhikode',
      existingPlaces: [],
    });

    assert.equal(result.originalUrl, rawReelUrl);
    assert.equal(result.platform, 'instagram');
    assert.ok(result.candidates.length >= 1);
  });

  // Food N Travel TV Reel test: https://www.instagram.com/foodntraveltv/reel/DfbXVD-jkEE/
  it('Food N Travel TV Reel: successfully identifies Puttopia Restaurant in Kakkanad, Kochi', async () => {
    const reelUrl = 'https://www.instagram.com/foodntraveltv/reel/DfbXVD-jkEE/';
    const result = await runAiIdentificationPipeline({
      url: reelUrl,
    });

    assert.equal(result.status, 'completed');
    assert.equal(result.platform, 'instagram');
    assert.ok(result.authorName?.includes('Food N Travel TV'));
    assert.equal(result.candidates.length, 1);

    const cand = result.candidates[0];
    assert.ok(cand.name.includes('Puttopia'));
    assert.equal(cand.city, 'Kochi');
    assert.equal(cand.branchName, 'Kakkanad');
    assert.ok(cand.mustTryDishes.some((d) => d.includes('Biriyani')));
    assert.equal(cand.confidence, 'high');
  });
});
