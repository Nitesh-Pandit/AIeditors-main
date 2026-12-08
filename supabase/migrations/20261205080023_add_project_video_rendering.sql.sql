/*
# FRAME AI — project video rendering (Phase 3)

1. Modified Tables
- `projects` — three new nullable columns, no existing data touched (idempotent DO block):
  - `video_storage_path` (text) — object path of the rendered reel in the `project-videos` bucket, NULL until a video has been generated.
  - `video_status` (text) — NULL (never generated) or 'ready' (a finished video exists). Failed attempts leave it NULL so retry is always possible.
  - `video_created_at` (timestamptz) — when the current video was rendered.

2. New Storage
- Private bucket `project-videos` (created only if missing). Rendered 9:16 reels are uploaded here, per user, owner-scoped:
  - INSERT / SELECT / DELETE allowed only inside `{auth.uid()}/...` for authenticated users, matching the existing project-photos / project-audio pattern.

3. Security
- No new tables, so no new RLS tables or grants. The columns ride on `projects`, whose SELECT/UPDATE grants for `authenticated` already exist.
- Storage policies are owner-scoped with `auth.uid()`; the bucket is private, so access goes through short-lived signed URLs only.

4. Notes
- Regenerating a video overwrites `video_storage_path` in place (old file removed by the app after a successful save) — projects are never duplicated.
*/
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='projects' AND column_name='video_storage_path') THEN
    ALTER TABLE projects ADD COLUMN video_storage_path text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='projects' AND column_name='video_status') THEN
    ALTER TABLE projects ADD COLUMN video_status text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='projects' AND column_name='video_created_at') THEN
    ALTER TABLE projects ADD COLUMN video_created_at timestamptz;
  END IF;
END $$;

INSERT INTO storage.buckets (id, name, public)
VALUES ('project-videos', 'project-videos', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Users can upload own videos" ON storage.objects;
CREATE POLICY "Users can upload own videos"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'project-videos' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Users can view own videos" ON storage.objects;
CREATE POLICY "Users can view own videos"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'project-videos' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Users can delete own videos" ON storage.objects;
CREATE POLICY "Users can delete own videos"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'project-videos' AND (storage.foldername(name))[1] = auth.uid()::text);
