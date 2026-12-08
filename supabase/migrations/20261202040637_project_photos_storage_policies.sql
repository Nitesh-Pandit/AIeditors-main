/*
# FRAME AI — storage policies for project-photos bucket

1. Storage
- `project-photos` bucket (private) was created; this migration adds owner-scoped access policies.
2. Security
- Authenticated users can upload/list/download/delete objects only inside their own folder: `{auth.uid()}/...`
- No anon access.
*/

DROP POLICY IF EXISTS "Users can upload own photos" ON storage.objects;
CREATE POLICY "Users can upload own photos"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'project-photos' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Users can view own photos" ON storage.objects;
CREATE POLICY "Users can view own photos"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'project-photos' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Users can delete own photos" ON storage.objects;
CREATE POLICY "Users can delete own photos"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'project-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
