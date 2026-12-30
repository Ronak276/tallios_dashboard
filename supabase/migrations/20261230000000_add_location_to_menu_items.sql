-- Add location_id to menu_items for Location-Wise Inventory & Menu
ALTER TABLE public.menu_items
  ADD COLUMN IF NOT EXISTS location_id TEXT DEFAULT 'loc-main' REFERENCES public.locations(id) ON DELETE CASCADE;

-- Ensure any existing rows have a valid default location_id
UPDATE public.menu_items
SET location_id = 'loc-main'
WHERE location_id IS NULL;
