-- Create Public Storage Bucket for Menu Item Images
INSERT INTO storage.buckets (id, name, public)
VALUES ('menu-images', 'menu-images', true)
ON CONFLICT (id) DO NOTHING;

-- Allow public read access to menu-images
DROP POLICY IF EXISTS "Public read access for menu-images" ON storage.objects;
CREATE POLICY "Public read access for menu-images"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'menu-images');

-- Allow authenticated users to upload/update/delete in menu-images
DROP POLICY IF EXISTS "Authenticated upload for menu-images" ON storage.objects;
CREATE POLICY "Authenticated upload for menu-images"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'menu-images');

DROP POLICY IF EXISTS "Authenticated update for menu-images" ON storage.objects;
CREATE POLICY "Authenticated update for menu-images"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'menu-images');

DROP POLICY IF EXISTS "Authenticated delete for menu-images" ON storage.objects;
CREATE POLICY "Authenticated delete for menu-images"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'menu-images');
