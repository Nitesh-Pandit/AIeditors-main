/* Licensed Music Library metadata and shared catalog storage */
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='music_tracks' AND column_name='language') THEN
    ALTER TABLE music_tracks ADD COLUMN language text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='music_tracks' AND column_name='is_viral') THEN
    ALTER TABLE music_tracks ADD COLUMN is_viral boolean NOT NULL DEFAULT false;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='music_tracks' AND column_name='viral_rank') THEN
    ALTER TABLE music_tracks ADD COLUMN viral_rank integer;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='music_tracks' AND column_name='cover_url') THEN
    ALTER TABLE music_tracks ADD COLUMN cover_url text;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_music_tracks_viral ON music_tracks(is_viral DESC, viral_rank ASC NULLS LAST, title ASC);
CREATE INDEX IF NOT EXISTS idx_music_tracks_language ON music_tracks(language, title);

INSERT INTO storage.buckets (id, name, public)
VALUES ('music-library', 'music-library', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Authenticated users can preview licensed music" ON storage.objects;
CREATE POLICY "Authenticated users can preview licensed music"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'music-library');
