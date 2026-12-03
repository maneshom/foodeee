-- ==============================================================================
-- Foodeee Database Architecture - Initial Schema Migration
-- Compatible with Supabase PostgreSQL 15+
-- ==============================================================================

-- 1. Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. Clean timestamp helper trigger
CREATE OR REPLACE FUNCTION set_updated_at_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ------------------------------------------------------------------------------
-- Table 1: profiles (User Profile metadata tied to Supabase auth.users)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  username TEXT UNIQUE,
  avatar_url TEXT,
  home_city TEXT DEFAULT 'Kochi',
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Ensure columns exist if profiles table was pre-created by a starter template
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS full_name TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS username TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS home_city TEXT DEFAULT 'Kochi';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL;

-- Trigger for profiles updated_at
DROP TRIGGER IF EXISTS trigger_profiles_updated_at ON public.profiles;
CREATE TRIGGER trigger_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at_timestamp();

-- ------------------------------------------------------------------------------
-- Table 2: restaurants (Global master catalog of restaurants)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.restaurants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  address TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'Kerala',
  country TEXT NOT NULL DEFAULT 'India',
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  cuisine TEXT NOT NULL,
  price_range TEXT NOT NULL CHECK (price_range IN ('₹', '₹₹', '₹₹₹', '₹₹₹₹')),
  must_try_dishes TEXT[] DEFAULT '{}',
  cover_image_url TEXT,
  phone TEXT,
  opening_hours TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_restaurants_city ON public.restaurants(city);
CREATE INDEX IF NOT EXISTS idx_restaurants_geo ON public.restaurants(latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_restaurants_cuisine ON public.restaurants(cuisine);

-- ------------------------------------------------------------------------------
-- Table 3: saved_places (User's personal bookmarks with visit states)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.saved_places (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  visit_status TEXT NOT NULL DEFAULT 'want_to_visit' CHECK (visit_status IN ('want_to_visit', 'visited')),
  is_favorite BOOLEAN DEFAULT FALSE NOT NULL,
  personal_notes TEXT DEFAULT '',
  personal_rating INT CHECK (personal_rating >= 1 AND personal_rating <= 5),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  CONSTRAINT uq_user_restaurant UNIQUE (user_id, restaurant_id)
);

CREATE INDEX IF NOT EXISTS idx_saved_places_user ON public.saved_places(user_id);
CREATE INDEX IF NOT EXISTS idx_saved_places_restaurant ON public.saved_places(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_saved_places_status ON public.saved_places(user_id, visit_status);

DROP TRIGGER IF EXISTS trigger_saved_places_updated_at ON public.saved_places;
CREATE TRIGGER trigger_saved_places_updated_at
  BEFORE UPDATE ON public.saved_places
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at_timestamp();

-- ------------------------------------------------------------------------------
-- Table 4: restaurant_sources (Social attribution links: Instagram, TikTok, etc.)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.restaurant_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  platform TEXT NOT NULL CHECK (platform IN ('instagram', 'youtube', 'tiktok', 'google_maps', 'whatsapp', 'other')),
  source_url TEXT NOT NULL,
  author_name TEXT,
  post_title TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sources_restaurant ON public.restaurant_sources(restaurant_id);

-- ------------------------------------------------------------------------------
-- Table 5: collections (Curated lists e.g., 'Best Biriyani', 'Weekend Food Hunt')
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  icon_or_emoji TEXT DEFAULT '🍽️',
  cover_image_url TEXT,
  is_public BOOLEAN DEFAULT FALSE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_collections_user ON public.collections(user_id);

DROP TRIGGER IF EXISTS trigger_collections_updated_at ON public.collections;
CREATE TRIGGER trigger_collections_updated_at
  BEFORE UPDATE ON public.collections
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at_timestamp();

-- ------------------------------------------------------------------------------
-- Table 6: collection_items (Association between collections & saved places)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.collection_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_id UUID NOT NULL REFERENCES public.collections(id) ON DELETE CASCADE,
  saved_place_id UUID NOT NULL REFERENCES public.saved_places(id) ON DELETE CASCADE,
  added_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  CONSTRAINT uq_collection_saved_place UNIQUE (collection_id, saved_place_id)
);

CREATE INDEX IF NOT EXISTS idx_collection_items_coll ON public.collection_items(collection_id);

-- ------------------------------------------------------------------------------
-- Table 7: visits (Food memory & logs: ordered dishes, bill amount, reflections)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  visit_date DATE NOT NULL DEFAULT CURRENT_DATE,
  ordered_dishes TEXT[] DEFAULT '{}',
  spent_amount NUMERIC(10, 2),
  currency TEXT DEFAULT 'INR' NOT NULL,
  rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
  would_revisit BOOLEAN DEFAULT TRUE NOT NULL,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_visits_user_restaurant ON public.visits(user_id, restaurant_id);

-- ------------------------------------------------------------------------------
-- Table 8: food_notes (Personal lightweight notes attached to places)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.food_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  note_text TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_food_notes_user_rest ON public.food_notes(user_id, restaurant_id);

-- ==============================================================================
-- Row Level Security (RLS) Policies
-- ==============================================================================

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_places ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_notes ENABLE ROW LEVEL SECURITY;

-- 1. profiles policies
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
CREATE POLICY "Users can view their own profile" 
  ON public.profiles FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile" 
  ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile" 
  ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- 2. restaurants policies (All users can view restaurants; authenticated users can add new places)
DROP POLICY IF EXISTS "Restaurants are viewable by authenticated and anon users" ON public.restaurants;
CREATE POLICY "Restaurants are viewable by authenticated and anon users" 
  ON public.restaurants FOR SELECT USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert restaurants" ON public.restaurants;
CREATE POLICY "Authenticated users can insert restaurants" 
  ON public.restaurants FOR INSERT WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Users can update restaurants they created" ON public.restaurants;
CREATE POLICY "Users can update restaurants they created" 
  ON public.restaurants FOR UPDATE USING (auth.uid() = created_by);

-- 3. saved_places policies (Strict user boundary)
DROP POLICY IF EXISTS "Users can view their own saved places" ON public.saved_places;
CREATE POLICY "Users can view their own saved places" 
  ON public.saved_places FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own saved places" ON public.saved_places;
CREATE POLICY "Users can insert their own saved places" 
  ON public.saved_places FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own saved places" ON public.saved_places;
CREATE POLICY "Users can update their own saved places" 
  ON public.saved_places FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own saved places" ON public.saved_places;
CREATE POLICY "Users can delete their own saved places" 
  ON public.saved_places FOR DELETE USING (auth.uid() = user_id);

-- 4. restaurant_sources policies
DROP POLICY IF EXISTS "Restaurant sources are viewable by all" ON public.restaurant_sources;
CREATE POLICY "Restaurant sources are viewable by all" 
  ON public.restaurant_sources FOR SELECT USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert sources" ON public.restaurant_sources;
CREATE POLICY "Authenticated users can insert sources" 
  ON public.restaurant_sources FOR INSERT WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Users can delete their own sources" ON public.restaurant_sources;
CREATE POLICY "Users can delete their own sources" 
  ON public.restaurant_sources FOR DELETE USING (auth.uid() = user_id);

-- 5. collections policies
DROP POLICY IF EXISTS "Users can view own or public collections" ON public.collections;
CREATE POLICY "Users can view own or public collections" 
  ON public.collections FOR SELECT USING (auth.uid() = user_id OR is_public = true);

DROP POLICY IF EXISTS "Users can insert own collections" ON public.collections;
CREATE POLICY "Users can insert own collections" 
  ON public.collections FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own collections" ON public.collections;
CREATE POLICY "Users can update own collections" 
  ON public.collections FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own collections" ON public.collections;
CREATE POLICY "Users can delete own collections" 
  ON public.collections FOR DELETE USING (auth.uid() = user_id);

-- 6. collection_items policies
DROP POLICY IF EXISTS "Users can manage items in their collections" ON public.collection_items;
DROP POLICY IF EXISTS "Users can view items in own or public collections" ON public.collection_items;
CREATE POLICY "Users can view items in own or public collections"
  ON public.collection_items FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.collections c
      WHERE c.id = collection_items.collection_id AND (c.user_id = auth.uid() OR c.is_public = true)
    )
  );

DROP POLICY IF EXISTS "Users can modify items in their own collections" ON public.collection_items;
CREATE POLICY "Users can modify items in their own collections"
  ON public.collection_items FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.collections c 
      WHERE c.id = collection_items.collection_id AND c.user_id = auth.uid()
    )
  ) WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.collections c 
      WHERE c.id = collection_items.collection_id AND c.user_id = auth.uid()
    )
  );

-- 7. visits policies
DROP POLICY IF EXISTS "Users can manage their own visits" ON public.visits;
CREATE POLICY "Users can manage their own visits" 
  ON public.visits FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 8. food_notes policies
DROP POLICY IF EXISTS "Users can manage their own food notes" ON public.food_notes;
CREATE POLICY "Users can manage their own food notes" 
  ON public.food_notes FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- Auth Trigger: Auto create profile on user registration
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
