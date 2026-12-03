-- ==============================================================================
-- Foodeee Database Architecture - AI Social Media Identification Migration
-- Compatible with Supabase PostgreSQL 15+
-- ==============================================================================

-- 1. Create social_sources table for first-class social content tracking
CREATE TABLE IF NOT EXISTS public.social_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  source_platform TEXT NOT NULL CHECK (source_platform IN ('instagram', 'youtube', 'tiktok', 'google_maps', 'whatsapp', 'other')),
  original_url TEXT NOT NULL,
  extracted_title TEXT,
  extracted_description TEXT,
  author_name TEXT,
  extraction_status TEXT NOT NULL DEFAULT 'completed' CHECK (extraction_status IN ('pending', 'completed', 'failed', 'partial')),
  extraction_confidence TEXT NOT NULL DEFAULT 'medium' CHECK (extraction_confidence IN ('high', 'medium', 'low')),
  identification_method TEXT NOT NULL DEFAULT 'hybrid' CHECK (identification_method IN ('nlp_caption', 'ocr_signboard', 'video_keyframes', 'maps_geocoding', 'user_confirmed', 'oembed', 'hybrid')),
  verification_status TEXT NOT NULL DEFAULT 'pending_review' CHECK (verification_status IN ('auto_verified', 'user_confirmed', 'pending_review', 'manual_override')),
  extraction_timestamp TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  location_source TEXT DEFAULT 'osm_nominatim' CHECK (location_source IN ('osm_nominatim', 'maps_coords', 'address_parsed', 'user_specified', 'approximate')),
  raw_extraction_metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_social_sources_user ON public.social_sources(user_id);
CREATE INDEX IF NOT EXISTS idx_social_sources_url ON public.social_sources(original_url);
CREATE INDEX IF NOT EXISTS idx_social_sources_confidence ON public.social_sources(extraction_confidence);

-- 2. Create source_restaurants junction table (Many-to-Many: One post -> multiple restaurants, One restaurant -> multiple posts)
CREATE TABLE IF NOT EXISTS public.source_restaurants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id UUID NOT NULL REFERENCES public.social_sources(id) ON DELETE CASCADE,
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  confidence_score NUMERIC(3, 2) DEFAULT 0.85,
  is_primary BOOLEAN DEFAULT TRUE,
  detection_notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  CONSTRAINT uq_source_restaurant UNIQUE (source_id, restaurant_id)
);

CREATE INDEX IF NOT EXISTS idx_source_restaurants_source ON public.source_restaurants(source_id);
CREATE INDEX IF NOT EXISTS idx_source_restaurants_restaurant ON public.source_restaurants(restaurant_id);

-- 3. Enhance restaurant_sources table with AI identification tracking fields for backwards compatibility
ALTER TABLE public.restaurant_sources ADD COLUMN IF NOT EXISTS source_platform TEXT;
ALTER TABLE public.restaurant_sources ADD COLUMN IF NOT EXISTS original_url TEXT;
ALTER TABLE public.restaurant_sources ADD COLUMN IF NOT EXISTS extracted_title TEXT;
ALTER TABLE public.restaurant_sources ADD COLUMN IF NOT EXISTS extracted_description TEXT;
ALTER TABLE public.restaurant_sources ADD COLUMN IF NOT EXISTS extraction_status TEXT DEFAULT 'completed';
ALTER TABLE public.restaurant_sources ADD COLUMN IF NOT EXISTS extraction_confidence TEXT DEFAULT 'medium';
ALTER TABLE public.restaurant_sources ADD COLUMN IF NOT EXISTS identification_method TEXT DEFAULT 'hybrid';
ALTER TABLE public.restaurant_sources ADD COLUMN IF NOT EXISTS verification_status TEXT DEFAULT 'pending_review';
ALTER TABLE public.restaurant_sources ADD COLUMN IF NOT EXISTS extraction_timestamp TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.restaurant_sources ADD COLUMN IF NOT EXISTS location_source TEXT DEFAULT 'osm_nominatim';
ALTER TABLE public.restaurant_sources ADD COLUMN IF NOT EXISTS raw_extraction_metadata JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.restaurant_sources ADD COLUMN IF NOT EXISTS social_source_id UUID REFERENCES public.social_sources(id) ON DELETE SET NULL;

-- 4. Enable Row Level Security (RLS) on new tables
ALTER TABLE public.social_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.source_restaurants ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies for social_sources
DROP POLICY IF EXISTS "Users can view their own social sources" ON public.social_sources;
CREATE POLICY "Users can view their own social sources"
  ON public.social_sources FOR SELECT USING (auth.uid() = user_id OR user_id IS NULL);

DROP POLICY IF EXISTS "Authenticated users can insert social sources" ON public.social_sources;
CREATE POLICY "Authenticated users can insert social sources"
  ON public.social_sources FOR INSERT WITH CHECK (auth.uid() = user_id OR auth.role() = 'authenticated' OR user_id IS NULL);

DROP POLICY IF EXISTS "Users can update their own social sources" ON public.social_sources;
CREATE POLICY "Users can update their own social sources"
  ON public.social_sources FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own social sources" ON public.social_sources;
CREATE POLICY "Users can delete their own social sources"
  ON public.social_sources FOR DELETE USING (auth.uid() = user_id);

-- 6. RLS Policies for source_restaurants
DROP POLICY IF EXISTS "Source restaurants are viewable by all" ON public.source_restaurants;
CREATE POLICY "Source restaurants are viewable by all"
  ON public.source_restaurants FOR SELECT USING (true);

DROP POLICY IF EXISTS "Authenticated users can link sources to restaurants" ON public.source_restaurants;
CREATE POLICY "Authenticated users can link sources to restaurants"
  ON public.source_restaurants FOR INSERT WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Authenticated users can delete source restaurant links" ON public.source_restaurants;
CREATE POLICY "Authenticated users can delete source restaurant links"
  ON public.source_restaurants FOR DELETE USING (auth.role() = 'authenticated');

-- 7. Add updated_at trigger for social_sources
DROP TRIGGER IF EXISTS trigger_social_sources_updated_at ON public.social_sources;
CREATE TRIGGER trigger_social_sources_updated_at
  BEFORE UPDATE ON public.social_sources
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at_timestamp();
