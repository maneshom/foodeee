-- ==============================================================================
-- Foodeee Sample Seed Data (Kerala Food Hotspots)
-- Note: Sample demonstration entries across Kochi, Kozhikode, Thrissur, Palakkad.
-- ==============================================================================

INSERT INTO public.restaurants (
  name, description, address, city, state, country, latitude, longitude, cuisine, price_range, must_try_dishes, cover_image_url
)
VALUES
  (
    'Kayees Rahmathulla Hotel (Sample)',
    'Sample heritage eatery entry in Mattancherry revered for authentic Dum Mutton Biriyani.',
    'Gujarati Street, Mattancherry, Kochi',
    'Kochi', 'Kerala', 'India', 9.9578, 76.2584,
    'Malabar Biriyani', '₹₹',
    ARRAY['Dum Mutton Biriyani', 'Date Lime Pickle', 'Chilli Chicken Roast'],
    'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80'
  ),
  (
    'Paragon Restaurant Kozhikode (Sample)',
    'Sample culinary entry near CH Flyover noted for Malabar Biriyani and Mango Fish Curry.',
    'Kannur Road, Near CH Flyover, Kozhikode',
    'Kozhikode', 'Kerala', 'India', 11.2588, 75.7804,
    'Malabar & Seafood', '₹₹',
    ARRAY['Kozhikode Mutton Dum Biriyani', 'Aykoora Mango Fish Curry', 'Elaneer Payasam'],
    'https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&w=800&q=80'
  ),
  (
    'Hotel Bharath Pure Veg (Sample)',
    'Sample spot on Round South known for crisp Golden Ghee Roast dosas and filter coffee.',
    'Round South, Chembukkavu, Thrissur',
    'Thrissur', 'Kerala', 'India', 10.5235, 76.2144,
    'Pure Vegetarian & Filter Coffee', '₹',
    ARRAY['Crispy Paper Ghee Roast', 'Medu Vada with Sambar', 'Degrees Filter Coffee'],
    'https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?auto=format&fit=crop&w=800&q=80'
  ),
  (
    'Ramassery Traditional Idli Stall (Sample)',
    'Sample heritage village spot in Ramassery known for steamed flat idlis and gunpowder podi.',
    'Ramassery Village, Elappully, Palakkad',
    'Palakkad', 'Kerala', 'India', 10.7490, 76.7320,
    'Heritage Village Specialty', '₹',
    ARRAY['Ramassery Flat Idli', 'Gunpowder Podi', 'Varutharacha Sambar'],
    'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=800&q=80'
  );
