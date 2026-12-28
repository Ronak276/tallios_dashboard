-- Dynamic Global Menu Categories Table
CREATE TABLE IF NOT EXISTS public.menu_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  menu_mode TEXT NOT NULL DEFAULT 'pickup' CHECK (menu_mode IN ('pickup', 'shop')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE public.menu_categories ENABLE ROW LEVEL SECURITY;

-- Public read access (needed for customer app / kiosk discovery)
DROP POLICY IF EXISTS "Allow public read on menu_categories" ON public.menu_categories;
CREATE POLICY "Allow public read on menu_categories"
  ON public.menu_categories
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Authenticated write access (dashboard admins)
DROP POLICY IF EXISTS "Allow authenticated write on menu_categories" ON public.menu_categories;
CREATE POLICY "Allow authenticated write on menu_categories"
  ON public.menu_categories
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Seed Default Categories (6 Pickup + 4 Shop)
INSERT INTO public.menu_categories (id, name, menu_mode, sort_order)
VALUES
  ('coffee-espresso', 'Coffee & Espresso', 'pickup', 1),
  ('signatures', 'Tallio''s Signatures', 'pickup', 2),
  ('breakfast', 'Breakfast', 'pickup', 3),
  ('sandwiches', 'Sandwiches', 'pickup', 4),
  ('surinamese', 'Surinamese Favorites', 'pickup', 5),
  ('refreshers', 'Refreshers & Iced Green Teas', 'pickup', 6),
  ('all-roasts', 'Whole Bean & Ground', 'shop', 7),
  ('gift-boxes', 'Curated Gift Boxes', 'shop', 8),
  ('tisanes-teas', 'Artisan Tisanes', 'shop', 9),
  ('gift-cards', 'Digital Gift Cards', 'shop', 10)
ON CONFLICT (id) DO NOTHING;
