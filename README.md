# Foodeee – Social Food Discovery & Restaurant Map

> **Good food. Found anywhere.**  
> Convert restaurant recommendations found on Instagram Reels, YouTube Shorts, TikTok, and WhatsApp into a searchable, location-based personal food vault.

[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](LICENSE)
[![Vite](https://img.shields.io/badge/Vite-6.1-purple.svg)](https://vitejs.dev)
[![React](https://img.shields.io/badge/React-19-blue.svg)](https://react.dev)
[![TailwindCSS](https://img.shields.io/badge/Tailwind-3.4-teal.svg)](https://tailwindcss.com)
[![Leaflet](https://img.shields.io/badge/Leaflet-1.9-green.svg)](https://leafletjs.com)

---

## 🍽️ The Problem & Philosophy

People constantly discover mouthwatering food recommendations on **Instagram Reels**, **TikTok**, and **YouTube Shorts**. But they usually bookmark them inside the social app, save them in chat threads, and completely forget about them when actually walking through Kochi, Kozhikode, Thrissur, or Palakkad.

**Foodeee** transforms this chaos into an actionable, location-driven culinary journey:

$$\textbf{DISCOVER} \longrightarrow \textbf{SAVE} \longrightarrow \textbf{ORGANISE} \longrightarrow \textbf{EXPLORE} \longrightarrow \textbf{VISIT}$$

### Guiding Principles
- **Zero-Cost Infrastructure:** Powered entirely by free-tier Supabase, OpenStreetMap/CARTO tiles, and static GitHub Pages hosting.
- **No Paid API Lock-In:** Free from billing-dependent map APIs.
- **Privacy-First:** Personal notes and dining history remain strictly private.
- **Attribution Preserved:** Always credits the original creator and keeps clickable links to source videos.
- **Manual Entry First:** Never forces automatic scraping; works 100% reliably regardless of external platform restrictions.
- **Free, Client-Side AI Analysis:** Does not scrape social platforms or use paid AI APIs. Uploaded images and sampled video frames are analyzed with Florence-2; video/audio speech is transcribed with Whisper. URL-only analysis is limited to metadata the platform publicly exposes.
- **Offline-Friendly PWA:** Seamless IndexedDB/LocalStorage cache ensures saved spots are accessible even with spotty connectivity.

---

## 🌟 Key Features

| Feature | Description |
| :--- | :--- |
| **✨ AI Social Media Restaurant Identification** | **The primary engine of Foodeee.** Analyzes shared titles/captions, public YouTube/TikTok oEmbed metadata, and user-provided screenshots, video clips, or audio. On-device Florence-2 vision and Whisper speech models extract image text, scene descriptions, and transcripts; restaurant details are structured locally and locations are checked with OpenStreetMap Nominatim. Instagram does not expose public reel captions/video to this client; YouTube oEmbed supplies a title and channel, not a transcript. |
| **Multi-Restaurant Support** | Automatically identifies and separates multiple restaurants featured in roundups (e.g. *"5 must-visit spots in Kochi"*), creating distinct records linked to the same source post. |
| **Duplicate Prevention & Source Attribution** | Intelligently matches incoming social posts against existing restaurants, reusing records and appending creator attribution instead of cluttering your collection with duplicates. |
| **Multimodal Vision, Speech & Signboard OCR** | Runs Florence-2 vision and Tesseract.js OCR on user-provided images/video keyframes, and Whisper speech recognition on uploaded audio/video. Models download on demand and inference runs in the browser; video speech analysis is capped at the first two minutes. |
| **Interactive Food Map** | Leaflet-powered map displaying custom pins: **Warm Terracotta** for *Want to Visit* and **Forest Green** for *Visited*, with live GPS tracking and radius filtering. |
| **Proximity Explorer** | Real-time distance calculation (Haversine) from current GPS location or quick Kerala city selectors (Kochi, Calicut, Thrissur, Palakkad). Radius filters: 2 km, 5 km, 10 km, 25 km, Any. |
| **Personal Vault** | Filter by visited status, favorites, cuisine, and price range. Sort by proximity, date saved, or rating. |
| **Thematic Collections** | Curate custom food trails: *Best Biriyani Trail*, *Fort Kochi Art & Café Walk*, *Late Night Porotta & Beef*, *Heritage Village Gems*. |
| **Culinary Memory Journal** | Log visit dates, actual amount spent (₹), ordered dishes, star ratings, and reflections on whether you would revisit. |
| **PWA & Web Share Target** | Share an Instagram Reel or YouTube Short directly to Foodeee from your mobile share menu to trigger automatic extraction. |
| **Demo Mode & Dual Sync** | Fully functional offline demo mode out-of-the-box with authentic Kerala sample data, plus instant Supabase PostgreSQL sync when configured. |

Local AI weights are downloaded from the Hugging Face Hub on first use and cached by the browser. Image, video, and audio content is processed locally and is not uploaded to an AI service. Model downloads can be large; WebGPU is used when supported, with WebAssembly inference otherwise.

---

## 🎨 Visual Identity & Design System

Foodeee avoids generic admin dashboard templates and food-delivery clones in favor of a warm, heritage-inspired food palette:
- **Forest Green (`#16342b`):** Grounded, culinary heritage, premium feel.
- **Warm Cream (`#fdfbf7`):** Parchment-toned background replacing harsh cold white.
- **Muted Sage (`#718b74`):** Natural herbs, subtle badges, and secondary borders.
- **Food Terracotta Orange (`#e85934`):** Warm spices, call-to-actions, and active markers.

---

## 📂 Project Structure

```
foodeee/
├── .github/
│   └── workflows/
│       └── deploy.yml            # Automated GitHub Actions Pages deployment
├── public/
│   ├── 404.html                  # Single Page App routing fallback
│   ├── favicon.svg               # Foodeee brand icon
│   ├── manifest.json             # PWA Manifest & Web Share Target definition
│   └── sw.js                     # Lightweight offline-first Service Worker
├── src/
│   ├── components/
│   │   └── navigation/           # TopHeader, BottomNav (mobile), DesktopSidebar
│   ├── data/
│   │   └── sampleKeralaRestaurants.ts  # Curated Kerala hotspot demo dataset
│   ├── features/
│   │   ├── aiIdentification/     # AI Social Media to Restaurant Identification Modal
│   │   ├── auth/                 # Supabase sign-in/sign-up & demo user modal
│   │   ├── maps/                 # Leaflet interactive map with custom pins
│   │   ├── memory/               # Food memory & dining visit logging modal
│   │   └── restaurants/          # RestaurantCard, AddModal, DetailModal
│   ├── hooks/
│   │   └── useGeolocation.ts     # GPS & Kerala city switcher hook
│   ├── pages/
│   │   ├── ExplorePage.tsx       # Nearby proximity discovery
│   │   ├── MapPage.tsx           # Full-screen interactive map
│   │   ├── SavedPage.tsx         # Filterable, sortable personal vault
│   │   ├── CollectionsPage.tsx   # Custom thematic collections manager
│   │   └── ProfilePage.tsx       # Food memory journal & stats
│   ├── services/
│   │   ├── aiIdentification/     # Zero-cost AI multi-signal extraction engine
│   │   │   ├── aiPipeline.ts     # Master stage coordinator & confidence scorer
│   │   │   ├── localAiService.ts # On-device Florence-2 vision and Whisper speech models
│   │   │   ├── oembedService.ts  # Public YouTube/TikTok/Instagram metadata
│   │   │   ├── ocrService.ts     # Tesseract OCR and sampled video keyframes
│   │   │   ├── nlpExtractor.ts   # Multi-restaurant list parser & Kerala food lexicon
│   │   │   ├── geocodingService.ts # OpenStreetMap Nominatim business geocoder
│   │   │   └── duplicateDetector.ts # Spatial & token deduplication engine
│   │   ├── offlineStorage.ts     # LocalStorage & IndexedDB cache engine
│   │   ├── restaurantService.ts  # Unified CRUD interface (Supabase + Local)
│   │   └── supabaseClient.ts     # Supabase client initialization
│   ├── styles/
│   │   └── index.css             # Tailwind and Leaflet customization
│   ├── types/
│   │   └── index.ts              # TypeScript models and interfaces
│   ├── utils/
│   │   ├── distance.ts           # Haversine distance formula & city coordinates
│   │   ├── formatters.ts         # Currency, date, and share helpers
│   │   └── urlHelper.ts          # Social media platform identification
│   ├── App.tsx                   # Main application router and state coordinator
│   └── main.tsx                  # Root entry point & PWA registration
├── supabase/
│   └── migrations/
│       ├── 20261111000000_init_foodeee_schema.sql  # Full PostgreSQL DDL + RLS
│       └── 20261115000000_ai_social_identification.sql # AI Social Identification tables
├── tests/
│   ├── utils.test.ts             # URL parsing & distance unit tests
│   └── aiIdentification.test.ts  # Acceptance criteria test suite (10 scenarios)
├── index.html
├── package.json
├── tailwind.config.js
└── vite.config.ts
```

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js:** v18+ (v20 or v22 recommended)
- **npm** or **pnpm**

### 2. Local Installation

```bash
# Clone the repository
git clone https://github.com/maneshom/foodeee.git
cd foodeee

# Install dependencies
npm install

# Run unit tests
npm test

# Start local development server
npm run dev

# Build for production
npm run build
```

Visit `http://localhost:3000` in your browser.  
> **Note:** Foodeee starts in **Local Demo Mode** by default, preloaded with authentic sample restaurants across Kochi, Kozhikode, Thrissur, and Palakkad. You can immediately save links, test distance filters, and log visits.

---

## 🗄️ Supabase Cloud Setup (Optional for Multi-Device Sync)

To enable cloud persistence across devices with PostgreSQL and Row Level Security:

1. Create a free project at [supabase.com](https://supabase.com).
2. Go to **SQL Editor** in your Supabase dashboard.
3. Paste the contents of `supabase/migrations/20261111000000_init_foodeee_schema.sql` and run it.  
   This creates:
   - `profiles`, `restaurants`, `saved_places`, `restaurant_sources`, `collections`, `collection_items`, `visits`, `food_notes`
   - Row Level Security (RLS) policies guaranteeing user isolation
   - Auto-updating timestamp triggers
   - User profile auto-creation trigger
4. Copy your project URL and public Anon Key from **Settings &rarr; API**.
5. Create a `.env` file in the project root:
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-public-key
   ```
6. Restart your dev server with `npm run dev`. Foodeee will now automatically connect to your cloud database!

---

## 🌐 GitHub Pages Deployment

The repository includes a ready-to-use GitHub Actions workflow (`.github/workflows/deploy.yml`) that automatically builds and deploys Foodeee on every push to `main`.

### Setup Steps:
1. Push your repository to GitHub:
   ```bash
   git add .
   git commit -m "feat: complete Foodeee food discovery application"
   git push origin main
   ```
2. In your GitHub repository, go to **Settings &rarr; Pages**.
3. Under **Build and deployment**, set **Source** to **GitHub Actions**.
4. (Optional) If using Supabase in production, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as repository secrets in **Settings &rarr; Secrets and variables &rarr; Actions**.
5. The deployment workflow will automatically run and publish your app at `https://<username>.github.io/<repo-name>/`.

---

## 📄 License

MIT &copy; 2025 Foodeee. Built for food lovers everywhere.
