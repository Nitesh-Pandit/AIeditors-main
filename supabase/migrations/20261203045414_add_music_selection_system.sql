/*
# FRAME AI — music selection system (Phase 2)

1. New Tables
- `music_tracks` — the licensed music catalog. Empty until a licensed provider is configured; the app shows an "awaiting configuration" state while it is empty.
  - `id` (uuid, primary key)
  - `title` (text, not null)
  - `artist` (text, not null)
  - `duration_seconds` (integer, not null)
  - `mood` (text, not null) — e.g. Cinematic, Romantic, Travel, Happy, Emotional, Energetic, Aesthetic
  - `storage_path` (text, not null) — object path in the project-audio bucket
  - `created_at` (timestamp)

2. Modified Tables
- `projects` — new nullable columns, no existing data touched:
  - `music_kind` (text) — 'library' or 'upload' or NULL
  - `music_track_id` (uuid, references music_tracks)
  - `music_storage_path` (text) — for user-uploaded audio
  - `music_title` (text) — display title

3. Security
- RLS enabled on `music_tracks`: every authenticated user can SELECT (catalog is read-only shared data); writes reserved for service_role.
- New private storage bucket `project-audio` with owner-scoped policies: users read/write/delete only inside `{auth.uid()}/...`.
- Grants: SELECT/UPDATE on projects for authenticated (already had them — idempotent), SELECT on music_tracks, service_role full access on music_tracks.
*/

CREATE TABLE IF NOT EXISTS music_tracks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  artist text NOT NULL,
  duration_seconds integer NOT NULL,
  mood text NOT NULL,
  storage_path text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE music_tracks ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON music_tracks TO authenticated;
GRANT ALL ON music_tracks TO service_role;

DROP POLICY IF EXISTS "Anyone authenticated can view music catalog" ON music_tracks;
CREATE POLICY "Anyone authenticated can view music catalog"
ON music_tracks FOR SELECT
TO authenticated
USING (true);

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='projects' AND column_name='music_kind') THEN
    ALTER TABLE projects ADD COLUMN music_kind text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='projects' AND column_name='music_track_id') THEN
    ALTER TABLE projects ADD COLUMN music_track_id uuid REFERENCES music_tracks(id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='projects' AND column_name='music_storage_path') THEN
    ALTER TABLE projects ADD COLUMN music_storage_path text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='projects' AND column_name='music_title') THEN
    ALTER TABLE projects ADD COLUMN music_title text;
  END IF;
END $$;

INSERT INTO storage.buckets (id, name, public)
VALUES ('project-audio', 'project-audio', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Users can upload own audio" ON storage.objects;
CREATE POLICY "Users can upload own audio"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'project-audio' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Users can view own audio" ON storage.objects;
CREATE POLICY "Users can view own audio"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'project-audio' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Users can delete own audio" ON storage.objects;
CREATE POLICY "Users can delete own audio"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'project-audio' AND (storage.foldername(name))[1] = auth.uid()::text);
