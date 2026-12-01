-- ==============================================================
-- TALLIO'S CAFÉ - ENHANCE LOCATIONS TABLE & ENABLE REALTIME
-- Adds operational status, POS state, hours, manager, channels & GPS zone
-- ==============================================================

ALTER TABLE public.locations ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'Active';
ALTER TABLE public.locations ADD COLUMN IF NOT EXISTS pos_status TEXT NOT NULL DEFAULT 'Online';
ALTER TABLE public.locations ADD COLUMN IF NOT EXISTS operating_hours TEXT DEFAULT '07:00 AM - 06:00 PM';
ALTER TABLE public.locations ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE public.locations ADD COLUMN IF NOT EXISTS manager_name TEXT;
ALTER TABLE public.locations ADD COLUMN IF NOT EXISTS supported_channels JSONB NOT NULL DEFAULT '["Mobile App", "Website", "Walk-in / Counter"]'::jsonb;
ALTER TABLE public.locations ADD COLUMN IF NOT EXISTS gps_zone TEXT;
ALTER TABLE public.locations ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- Backfill operational metadata for the 4 core units without overwriting custom edits if already set
UPDATE public.locations
SET
  operating_hours = COALESCE(NULLIF(operating_hours, ''), '06:30 AM - 07:00 PM'),
  phone = COALESCE(phone, '+1 (415) 555-0101'),
  manager_name = COALESCE(manager_name, 'Bayview Shift Lead'),
  supported_channels = '["Mobile App", "Website", "Self-Service Kiosk", "Walk-in / Counter", "QR Code Table"]'::jsonb,
  gps_zone = COALESCE(gps_zone, 'Central Quarter Flagship'),
  updated_at = NOW()
WHERE id = 'loc-main';

UPDATE public.locations
SET
  operating_hours = COALESCE(NULLIF(operating_hours, ''), '07:00 AM - 03:30 PM'),
  phone = COALESCE(phone, '+1 (415) 555-0102'),
  manager_name = COALESCE(manager_name, 'Truck #1 Barista'),
  supported_channels = '["Mobile App", "Mobile Food Truck Counter", "Walk-in / Counter"]'::jsonb,
  gps_zone = COALESCE(gps_zone, 'Tech Hub Corridor • Stop A'),
  updated_at = NOW()
WHERE id = 'loc-truck-1';

UPDATE public.locations
SET
  operating_hours = COALESCE(NULLIF(operating_hours, ''), '08:00 AM - 04:00 PM'),
  phone = COALESCE(phone, '+1 (415) 555-0103'),
  manager_name = COALESCE(manager_name, 'Truck #2 Barista'),
  supported_channels = '["Mobile App", "Mobile Food Truck Counter", "Walk-in / Counter"]'::jsonb,
  gps_zone = COALESCE(gps_zone, 'Waterfront Marina • Stop B'),
  updated_at = NOW()
WHERE id = 'loc-truck-2';

UPDATE public.locations
SET
  operating_hours = COALESCE(NULLIF(operating_hours, ''), '06:00 AM - 08:00 PM'),
  phone = COALESCE(phone, '+1 (415) 555-0104'),
  manager_name = COALESCE(manager_name, 'Tech Park Kiosk Lead'),
  supported_channels = '["Self-Service Kiosk", "Mobile App"]'::jsonb,
  gps_zone = COALESCE(gps_zone, 'Building 4 Atrium Lobby'),
  updated_at = NOW()
WHERE id = 'loc-kiosk-tech';

-- Ensure RLS policies allow authenticated admin/staff reads and updates, and anon reads
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow authenticated access to locations" ON public.locations;
CREATE POLICY "Allow authenticated access to locations"
ON public.locations FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public read on locations" ON public.locations;
CREATE POLICY "Allow public read on locations"
ON public.locations FOR SELECT
TO anon, authenticated
USING (true);

-- Enable Realtime replication if publication exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.locations;
    EXCEPTION WHEN duplicate_object THEN
      NULL;
    END;
  END IF;
END $$;
