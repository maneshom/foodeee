import type { PriceRange, SocialPlatform } from '../../types/index.ts';

export interface ExtractedCandidateDraft {
  name: string;
  branchName?: string;
  city: string;
  locality?: string;
  state: string;
  country: string;
  cuisine: string;
  priceRange: PriceRange;
  mustTryDishes: string[];
  notes: string;
  confidenceScore: number;
  extractedFacts: string[];
  inferredDetails: string[];
  identificationMethod: 'nlp_caption' | 'ocr_signboard' | 'maps_geocoding' | 'hybrid';
}

const KERALA_CITIES: Record<string, string[]> = {
  Kochi: ['Cochin', 'Ernakulam', 'Edappally', 'Fort Kochi', 'Mattancherry', 'Kakkanad', 'Edachira', 'Infopark', 'Panampilly Nagar', 'Kaloor', 'Marine Drive', 'MG Road', 'Vyttila', 'Aluva', 'Palarivattom', 'Kadavanthra'],
  Kozhikode: ['Calicut', 'Mavoor Road', 'Beach Road', 'Mananchira', 'SM Street', 'Thali', 'Nadakkavu', 'Kallayi', 'Beypore'],
  Thrissur: ['Trichur', 'Round South', 'Round North', 'Round West', 'Swaraj Round', 'East Fort', 'Puzhakkal', 'Kuruppam Road'],
  Palakkad: ['Palghat', 'Chandranagar', 'Kalpathy', 'Stadium Bypass', 'TB Road', 'Olavakkode', 'Vadakkanthara'],
  Thiruvananthapuram: ['Trivandrum', 'Kowdiar', 'Statue', 'Vellayambalam', 'East Fort', 'Kazhakkoottam', 'Technopark', 'Pattom'],
  Kannur: ['Cannanore', 'Payyambalam', 'Thalassery', 'Talap', 'South Bazar'],
  Kottayam: ['Kanjikuzhy', 'Nagampadam', 'Kumarakom'],
  Alappuzha: ['Alleppey', 'Marari', 'Kuttanad'],
  Wayanad: ['Kalpetta', 'Sulthan Bathery', 'Mananthavady'],
};

const DISH_DICTIONARY: string[] = [
  'Thalassery Biriyani',
  'Malabar Biriyani',
  'Mutton Biriyani',
  'Beef Biriyani',
  'Chicken Biriyani',
  'Biriyani',
  'Kerala Porotta',
  'Kizhi Porotta',
  'Bun Porotta',
  'Porotta',
  'Beef Fry',
  'Beef Roast',
  'Beef Ularthiyathu',
  'Beef Ribs',
  'Beef Chaap',
  'Fish Curry Meals',
  'Karimeen Pollichathu',
  'Fish Fry',
  'Prawns Roast',
  'Crab Roast',
  'Squid Fry',
  'Appam',
  'Puttu',
  'Kadala Curry',
  'Idiyappam',
  'Egg Roast',
  'Kuzhimanthi',
  'Mandi',
  'Shawarma',
  'Alfaham',
  'Tandoori Chicken',
  'Chatti Choru',
  'Onasadya',
  'Sadya',
  'Masala Dosa',
  'Ghee Roast',
  'Dosa',
  'Idli',
  'Vada',
  'Pazham Pori Beef',
  'Pazham Pori',
  'Sulaimani',
  'Falooda',
  'Kunafa',
  'Elaneer Pudding',
];

const KNOWN_RESTAURANTS: string[] = [
  'Puttopia Restaurant & Tea Shop',
  'Puttopia Restaurant',
  'Puttopia',
  'Paragon Restaurant',
  'Paragon',
  'Dhe Puttu',
  'Kayees Rahmathullah Cafe',
  'Kayees',
  'Rahmath Restaurant',
  'Rahmath',
  'Arippa',
  'Arippa Restaurant',
  'Sagar Restaurant',
  'Topform Restaurant',
  'Fusion Bay',
  'Grand Hotel',
  'Brindhavan Vegetarian',
  'Kashi Art Cafe',
  'Roastown Global Grill',
  'NM Food World',
  'Sulaimani Chai Kadai',
  'Al Taza',
  'Zaatar',
  'Empire Restaurant',
];

/**
 * Splits post into multiple restaurant candidates if creator mentioned multiple places.
 */
export function extractRestaurantCandidatesFromText(
  caption: string,
  platform: SocialPlatform,
  ocrCandidates: string[] = [],
  mapsPlaceName?: string
): ExtractedCandidateDraft[] {
  const text = (caption || '').trim();

  // 1. If Google Maps gave a direct place name, that's candidate #1 with high confidence
  if (mapsPlaceName && mapsPlaceName.length >= 3) {
    const single = buildSingleCandidate(mapsPlaceName, text, 'maps_geocoding', 0.95, ['Explicit Google Maps place name']);
    return [single];
  }

  // 2. Check for multi-restaurant list patterns:
  // e.g. "1. Paragon 2. Dhe Puttu 3. Arippa" or bulleted list
  const multiList = splitMultiRestaurantList(text);
  if (multiList.length > 1) {
    return multiList.map((item, index) => {
      const candidate = buildSingleCandidate(
        item.name,
        item.contextText,
        'nlp_caption',
        0.85,
        [`Identified from item #${index + 1} of curated list: "${item.name}"`]
      );
      if (item.branch) candidate.branchName = item.branch;
      return candidate;
    });
  }

  // 3. Check for OCR signboard candidates
  if (ocrCandidates.length > 0) {
    const primaryOcrName = ocrCandidates[0];
    const facts = [`Visual restaurant signboard detected from image OCR: "${primaryOcrName}"`];
    if (text) {
      facts.push(`Cross-referenced with post caption: "${text.slice(0, 45)}..."`);
    }
    const candidate = buildSingleCandidate(primaryOcrName, text, 'ocr_signboard', 0.9, facts);
    return [candidate];
  }

  // 4. Single restaurant extraction from caption
  const singleName = detectSingleRestaurantName(text);
  if (singleName) {
    const candidate = buildSingleCandidate(
      singleName.name,
      text,
      'nlp_caption',
      singleName.confidence,
      singleName.facts
    );
    if (singleName.branch) candidate.branchName = singleName.branch;
    return [candidate];
  }

  // 5. Low confidence fallback: no obvious restaurant name found
  // Try to grab the first capitalized phrase or title
  const fallbackName = extractFirstCapitalizedPhrase(text);
  if (fallbackName) {
    return [
      buildSingleCandidate(
        fallbackName,
        text,
        'nlp_caption',
        0.4,
        ['Potential venue phrase extracted from text, requires user verification'],
        ['Restaurant name could not be confirmed with high certainty']
      ),
    ];
  }

  return [];
}

/**
 * Builds a structured restaurant candidate draft with dishes, cuisine, city, and confidence.
 */
function buildSingleCandidate(
  name: string,
  contextText: string,
  method: 'nlp_caption' | 'ocr_signboard' | 'maps_geocoding' | 'hybrid',
  baseConfidence: number,
  initialFacts: string[] = [],
  initialInferred: string[] = []
): ExtractedCandidateDraft {
  const cleanName = cleanRestaurantName(name);
  const facts = [...initialFacts];
  const inferred = [...initialInferred];

  // Detect City & Locality
  const { city, locality } = detectCityAndLocality(contextText, cleanName);
  if (locality) {
    facts.push(`Locality identified: ${locality} (${city})`);
  } else {
    inferred.push(`City set to ${city} based on regional context`);
  }

  // Detect Must Try Dishes
  const dishes = detectMustTryDishes(contextText);
  if (dishes.length > 0) {
    facts.push(`Dishes identified: ${dishes.slice(0, 3).join(', ')}`);
  }

  // Detect Cuisine
  const cuisine = detectCuisine(dishes, contextText);
  inferred.push(`Cuisine classified as ${cuisine}`);

  // Detect Price Range
  const priceRange = detectPriceRange(contextText);

  // Confidence calculation
  let score = baseConfidence;
  if (dishes.length > 0) score += 0.05;
  if (locality) score += 0.05;
  score = Math.min(0.98, Math.max(0.3, score));

  return {
    name: cleanName,
    branchName: locality,
    city,
    locality,
    state: 'Kerala',
    country: 'India',
    cuisine,
    priceRange,
    mustTryDishes: dishes,
    notes: contextText.slice(0, 250),
    confidenceScore: score,
    extractedFacts: facts,
    inferredDetails: inferred,
    identificationMethod: method,
  };
}

/**
 * Cleans extracted text to produce a clean business name.
 */
export function cleanRestaurantName(raw: string): string {
  let name = raw
    .replace(/^[0-9]+[.)\s-]+/, '') // leading "1. ", "2) "
    .replace(/^[•*#\s-]+/, '')
    .replace(/^(@|📍|📌|at\s+|tried\s+|visited\s+|spot:\s+|place:\s+)/i, '')
    .trim();

  // If name has trailing comma-separated locality/address details (e.g. "Puttopia, Edachira, Kakkanad")
  if (name.includes(',')) {
    const parts = name.split(',');
    if (isValidRestaurantName(parts[0])) {
      name = parts[0].trim();
    }
  }

  name = name
    .replace(/\s+(in|at|,)\s+(Kochi|Cochin|Calicut|Kozhikode|Thrissur|Palakkad|Kerala).*$/i, '')
    .trim();

  // Remove hashtags
  name = name.replace(/^#/, '');

  // Handle camelCase hashtags: "ParagonRestaurant" -> "Paragon Restaurant"
  if (/^[A-Z][a-z]+[A-Z]/.test(name)) {
    name = name.replace(/([a-z])([A-Z])/g, '$1 $2');
  }

  return name.trim();
}

/**
 * Detects multiple restaurant list items from text.
 */
function splitMultiRestaurantList(text: string): Array<{ name: string; branch?: string; contextText: string }> {
  const results: Array<{ name: string; branch?: string; contextText: string }> = [];

  // Match line-by-line: 1. Paragon Restaurant - Best meals
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    const numMatch = line.match(/^(\d+)[.)]\s*([A-Za-z0-9'\s&.-]{3,45}?)(?:\s*[-–:,]\s*(.+))?$/);
    if (numMatch) {
      const rawName = numMatch[2].trim();
      const context = numMatch[3] ? numMatch[3].trim() : '';
      if (isValidRestaurantName(rawName)) {
        results.push({
          name: rawName,
          contextText: `${rawName} ${context}`,
        });
      }
    }
  }

  if (results.length >= 2) return results;

  // Match bulleted lists: • Paragon • Dhe Puttu
  const bulletLines = text.split('\n').filter((l) => /^[•*-]\s+/.test(l.trim()));
  if (bulletLines.length >= 2) {
    return bulletLines
      .map((line) => {
        const clean = line.replace(/^[•*-]\s+/, '').trim();
        const parts = clean.split(/[-–:,]/);
        const name = parts[0].trim();
        return {
          name,
          contextText: clean,
        };
      })
      .filter((item) => isValidRestaurantName(item.name));
  }

  return [];
}

/**
 * Looks for strong single restaurant clues:
 * 📍 Paragon Restaurant, Kozhikode
 * at Dhe Puttu
 * #KayeesRahmathullah
 */
function detectSingleRestaurantName(text: string): { name: string; branch?: string; confidence: number; facts: string[] } | null {
  // 1. Explicit pin symbol 📍 or 📌
  const pinMatch = text.match(/(?:📍|📌)\s*([A-Za-z0-9'\s&.-]{3,40})(?:,\s*([A-Za-z\s]+))?/);
  if (pinMatch && isValidRestaurantName(pinMatch[1])) {
    return {
      name: pinMatch[1].trim(),
      branch: pinMatch[2]?.trim(),
      confidence: 0.92,
      facts: [`Location tag marker detected: "📍 ${pinMatch[1].trim()}"`],
    };
  }

  // 2. Known Kerala restaurant dictionary match
  for (const known of KNOWN_RESTAURANTS) {
    const regex = new RegExp(`\\b${known}\\b`, 'i');
    if (regex.test(text)) {
      return {
        name: known,
        confidence: 0.9,
        facts: [`Matches recognized restaurant catalog entry: "${known}"`],
      };
    }
  }

  // 3. Keywords "at [Restaurant Name]" or "spot: [Restaurant Name]"
  const keywordMatch = text.match(/\b(?:at|visited|trying out|spot:|place:)\s+([A-Z][a-zA-Z0-9'\s&.-]{2,35}(?:Restaurant|Cafe|Hotel|Kitchen|Bakehouse|Bistro|Mess|Eatery|Dhaba)?)\b/i);
  if (keywordMatch && isValidRestaurantName(keywordMatch[1])) {
    return {
      name: keywordMatch[1].trim(),
      confidence: 0.82,
      facts: [`Creator recommendation keyword detected: "${keywordMatch[0]}"`],
    };
  }

  // 4. Hashtags e.g. #ParagonRestaurant, #KayeesCafe
  const hashtagMatch = text.match(/#(?:foodie\w*|kerala\w*|kochi\w*)?\s*#?([A-Z][a-zA-Z0-9]{3,30}(?:Restaurant|Cafe|Hotel|Kitchen|Bistro|Biriyani))/);
  if (hashtagMatch && isValidRestaurantName(hashtagMatch[1])) {
    const clean = cleanRestaurantName(hashtagMatch[1]);
    return {
      name: clean,
      confidence: 0.8,
      facts: [`Entity extracted from hashtag: #${hashtagMatch[1]}`],
    };
  }

  return null;
}

function isValidRestaurantName(str: string): boolean {
  if (!str) return false;
  const s = str.trim();
  if (s.length < 3 || s.length > 50) return false;
  if (/^(reels|shorts|instagram|youtube|tiktok|video|food|trending|viral|follow|like|share)$/i.test(s)) return false;
  return true;
}

function extractFirstCapitalizedPhrase(text: string): string | null {
  const match = text.match(/\b([A-Z][a-zA-Z']{2,20}(?:\s+[A-Z][a-zA-Z']{2,20}){1,3})\b/);
  if (match && isValidRestaurantName(match[1])) {
    return match[1];
  }
  return null;
}

function detectCityAndLocality(text: string, name: string): { city: string; locality?: string } {
  // If pin line exists (📍 ...), prioritize localities mentioned directly in the location pin
  const pinLineMatch = text.match(/(?:📍|📌)\s*([^\n]+)/);
  const searchTargets = [
    pinLineMatch ? pinLineMatch[1].toLowerCase() : '',
    `${name} ${text}`.toLowerCase(),
  ];

  for (const target of searchTargets) {
    if (!target) continue;
    for (const [city, localities] of Object.entries(KERALA_CITIES)) {
      for (const loc of localities) {
        if (target.includes(loc.toLowerCase())) {
          return { city, locality: loc };
        }
      }
    }
  }

  const combined = `${text} ${name}`.toLowerCase();
  for (const [city] of Object.entries(KERALA_CITIES)) {
    if (combined.includes(city.toLowerCase())) {
      return { city };
    }
  }

  return { city: 'Kochi' }; // Default Kerala food hub
}

function detectMustTryDishes(text: string): string[] {
  const found: string[] = [];
  const lower = text.toLowerCase();

  for (const dish of DISH_DICTIONARY) {
    if (lower.includes(dish.toLowerCase()) && !found.includes(dish)) {
      found.push(dish);
    }
  }

  return found.slice(0, 5);
}

function detectCuisine(dishes: string[], text: string): string {
  const lower = `${dishes.join(' ')} ${text}`.toLowerCase();

  if (lower.includes('fish') || lower.includes('karimeen') || lower.includes('seafood') || lower.includes('prawns') || lower.includes('crab')) {
    return 'Kerala Seafood';
  }
  if (lower.includes('mandi') || lower.includes('alfaham') || lower.includes('shawarma') || lower.includes('arabian') || lower.includes('kuzhimanthi')) {
    return 'Arabian / Middle Eastern';
  }
  if (lower.includes('biriyani') || lower.includes('thalassery') || lower.includes('porotta') || lower.includes('beef')) {
    return 'Malabar & Kerala';
  }
  if (lower.includes('dosa') || lower.includes('idli') || lower.includes('sambar') || lower.includes('sadya') || lower.includes('vegetarian')) {
    return 'South Indian';
  }
  if (lower.includes('burger') || lower.includes('pizza') || lower.includes('coffee') || lower.includes('cafe')) {
    return 'Cafe & Continental';
  }

  return 'Kerala Cuisine';
}

function detectPriceRange(text: string): PriceRange {
  const lower = text.toLowerCase();
  if (lower.includes('budget') || lower.includes('cheap') || lower.includes('pocket friendly') || lower.includes('under 100') || lower.includes('under 150')) {
    return '₹';
  }
  if (lower.includes('luxury') || lower.includes('fine dining') || lower.includes('expensive') || lower.includes('₹1000') || lower.includes('₹1500')) {
    return '₹₹₹₹';
  }
  if (lower.includes('premium') || lower.includes('₹500') || lower.includes('₹600')) {
    return '₹₹₹';
  }
  return '₹₹';
}
