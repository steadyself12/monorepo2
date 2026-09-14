-- ============================================
-- Create meditations storage bucket
-- ============================================

-- Create the meditations bucket (public for streaming)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'meditations',
  'meditations',
  true,
  52428800, -- 50MB limit per file
  ARRAY['audio/mpeg', 'audio/mp4', 'audio/mp3', 'audio/m4a', 'audio/wav']::text[]
)
ON CONFLICT (id) DO NOTHING;

-- Allow public read access to meditation files
CREATE POLICY "Public can read meditation files"
ON storage.objects FOR SELECT
USING (bucket_id = 'meditations');

-- Allow authenticated users to upload (for admin purposes)
CREATE POLICY "Authenticated users can upload meditation files"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'meditations'
  AND auth.role() = 'authenticated'
);
