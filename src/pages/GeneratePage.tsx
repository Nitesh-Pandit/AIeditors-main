import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Music4, Sparkles, Images, Loader2, AlertCircle, Download, RefreshCw, CheckCircle2, SlidersHorizontal } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { navigate, type Route } from '@/lib/router';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { DashboardNav, MobileNav } from '@/components/dashboard/DashboardNav';
import { useAuth } from '@/context/AuthContext';
import { analyzeMusic } from '@/lib/audioAnalysis';
import { analyzePhotos, loadImageFromUrl } from '@/lib/photoAnalysis';
import { renderVideo, cancelRender, resetRender, type RenderClip } from '@/lib/videoRenderer';

const MISSING_MUSIC_MESSAGE =
  'Your photos are ready! Please choose music before generating your Shorts video.';

interface GenerateCheck {
  title: string;
  photoCount: number;
  musicTitle: string | null;
  videoStatus: string | null;
  videoStoragePath: string | null;
}

type Phase = 'ready' | 'working' | 'done' | 'error';

function GenerateInner({ route }: { route: Route }) {
  const projectId = route.query.get('project');
  const { user } = useAuth();
  const [check, setCheck] = useState<GenerateCheck | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>('ready');
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState('');
  const [renderError, setRenderError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewExt, setPreviewExt] = useState<'mp4' | 'webm'>('webm');
  const [savedVideo, setSavedVideo] = useState<{ url: string; path: string } | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      cancelRender();
    };
  }, []);

  useEffect(() => {
    if (!projectId) {
      setError('No project selected. Open a project from your dashboard first.');
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data, error: dbError } = await supabase
        .from('projects')
        .select('title, music_title, music_kind, music_track_id, music_storage_path, video_status, video_storage_path, photos(count)')
        .eq('id', projectId)
        .maybeSingle();
      if (cancelled) return;
      if (dbError || !data) {
        setError('We could not open this project. Please try again from the dashboard.');
        setLoading(false);
        return;
      }
      const count = Array.isArray(data.photos) && data.photos[0] ? (data.photos[0] as { count: number }).count : 0;
      setCheck({
        title: data.title,
        photoCount: count,
        musicTitle: data.music_title,
        videoStatus: data.video_status,
        videoStoragePath: data.video_storage_path,
      });
      // Fetch a signed URL for the previously rendered video, if any.
      if (data.video_status === 'ready' && data.video_storage_path) {
        const { data: signed } = await supabase.storage.from('project-videos').createSignedUrl(data.video_storage_path, 600);
        if (!cancelled && signed?.signedUrl) setSavedVideo({ url: signed.signedUrl, path: data.video_storage_path });
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const hasPhotos = (check?.photoCount ?? 0) > 0;
  const hasMusic = !!check?.musicTitle;

  const startGeneration = async () => {
    if (!projectId || !user || !check) return;
    resetRender();
    setPhase('working');
    setRenderError(null);
    setProgress(0);
    setStage('Loading project assets');
    try {
      // 1. Load saved photo rows + signed URLs (this project's own photos only).
      const { data: photoRows, error: photoError } = await supabase
        .from('photos')
        .select('id, storage_path, position')
        .eq('project_id', projectId)
        .order('position', { ascending: true });
      if (photoError || !photoRows || photoRows.length === 0) {
        throw new Error('This project has no saved photos to render.');
      }
      const signedUrls: string[] = [];
      for (const row of photoRows) {
        const { data: signed, error: signedError } = await supabase.storage
          .from('project-photos')
          .createSignedUrl(row.storage_path, 3600);
        if (signedError || !signed?.signedUrl) throw new Error('A saved photo could not be loaded. Please try again.');
        signedUrls.push(signed.signedUrl);
      }

      setStage('Loading photos');
      setProgress(4);
      const images = await Promise.all(signedUrls.map(loadImageFromUrl));

      setStage('Analyzing photos');
      setProgress(6);
      const photoAnalyses = await analyzePhotos(signedUrls);

      // 2. Load the saved music (upload path or library row).
      const { data: projRow, error: projError } = await supabase
        .from('projects')
        .select('music_kind, music_track_id, music_storage_path')
        .eq('id', projectId)
        .maybeSingle();
      if (projError || !projRow) throw new Error('The project music could not be loaded. Please try again.');

      let audioBlob: Blob;
      if (projRow.music_kind === 'upload' && projRow.music_storage_path) {
        setStage('Downloading your music');
        setProgress(8);
        const { data: signed, error: signedError } = await supabase.storage
          .from('project-audio')
          .createSignedUrl(projRow.music_storage_path, 600);
        if (signedError || !signed?.signedUrl) throw new Error('Your saved music could not be loaded. Please try again.');
        const res = await fetch(signed.signedUrl);
        if (!res.ok) throw new Error('Your saved music could not be downloaded. Please try again.');
        audioBlob = await res.blob();
      } else if (projRow.music_kind === 'library' && projRow.music_track_id) {
        const { data: track, error: trackError } = await supabase
          .from('music_tracks')
          .select('storage_path')
          .eq('id', projRow.music_track_id)
          .maybeSingle();
        if (trackError || !track) throw new Error('The library track could not be loaded. Please try again.');
        setStage('Downloading library track');
        setProgress(8);
        const publicUrl = supabase.storage
          .from('music-library')
          .getPublicUrl(track.storage_path);
        let downloadUrl = publicUrl.data.publicUrl || null;

        if (!downloadUrl) {
          const { data: signed, error: signedError } = await supabase.storage
            .from('music-library')
            .createSignedUrl(track.storage_path, 600);
          downloadUrl = signedError ? null : signed?.signedUrl ?? null;
        }
        if (!downloadUrl) {
          const fallback = await supabase.storage
            .from('project-audio')
            .createSignedUrl(track.storage_path, 600);
          downloadUrl = fallback.data?.signedUrl ?? null;
        }
        if (!downloadUrl) throw new Error('The library track could not be downloaded. Please try again.');
        const res = await fetch(downloadUrl);
        if (!res.ok) throw new Error('The library track could not be downloaded. Please try again.');
        audioBlob = await res.blob();
      } else {
        throw new Error('This project has no saved music. Please choose music first.');
      }

      // 3. Real music analysis (beats, tempo, energy).
      setStage('Analyzing music beats');
      setProgress(10);
      const musicAnalysis = await analyzeMusic(audioBlob);

      const AC: typeof AudioContext =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const decodeCtx = new AC();
      let audioBuffer: AudioBuffer;
      try {
        audioBuffer = await decodeCtx.decodeAudioData(await audioBlob.arrayBuffer());
      } finally {
        void decodeCtx.close();
      }

      // 4. Real canvas + MediaRecorder render with audio muxing.
      const clips: RenderClip[] = images.map((img, i) => ({ image: img, analysis: photoAnalyses[i] }));
      const result = await renderVideo({
        clips,
        music: musicAnalysis,
        audioBuffer,
        width: 1080,
        height: 1920,
        fps: 30,
        onProgress: (pct, msg) => {
          setProgress(Math.min(90, pct));
          setStage(msg);
        },
      });

      // 5. Upload the finished video (owner-scoped) and save it on the project row.
      setStage('Saving your video');
      setProgress(94);
      const ext = result.blob.type.includes('mp4') ? 'mp4' : 'webm';
      const videoPath = `${user.id}/${projectId}/short-${Date.now()}.${ext}`;
      const { error: upError } = await supabase.storage
        .from('project-videos')
        .upload(videoPath, result.blob, { contentType: result.blob.type });
      if (upError) throw new Error('The finished video could not be saved. Please try again.');

      const previousPath = check.videoStoragePath;
      const { error: dbError } = await supabase
        .from('projects')
        .update({ video_storage_path: videoPath, video_status: 'ready', video_created_at: new Date().toISOString() })
        .eq('id', projectId);
      if (dbError) {
        await supabase.storage.from('project-videos').remove([videoPath]);
        throw new Error('The video could not be linked to your project. Please try again.');
      }
      // Replace the old render in place so storage does not accumulate orphans.
      if (previousPath && previousPath !== videoPath) {
        await supabase.storage.from('project-videos').remove([previousPath]);
      }

      const { error: libraryError } = await supabase
        .from('videos')
        .upsert({
          user_id: user.id,
          project_id: projectId,
          title: check.title,
          storage_path: videoPath,
          edit_settings: {},
        }, { onConflict: 'storage_path' });
      if (libraryError) {
        // The project row already preserves the rendered video. This warning is
        // only for the optional library index; it must not turn a successful render into an error.
        console.warn('Video rendered but the library index is unavailable:', libraryError.message);
      }

      setProgress(100);
      setStage('Done');
      const url = URL.createObjectURL(result.blob);
      objectUrlRef.current = url;
      setPreviewUrl(url);
      setPreviewExt(result.blob.type.includes('mp4') ? 'mp4' : 'webm');
      setSavedVideo({ url, path: videoPath });
      setCheck({ ...check, videoStatus: 'ready', videoStoragePath: videoPath });
      setPhase('done');
    } catch (err) {
      setRenderError(err instanceof Error ? err.message : 'Generation failed. Please try again.');
      setPhase('error');
    }
  };

  const downloadUrl = previewUrl ?? savedVideo?.url ?? null;

  return (
    <div className="flex min-h-screen bg-ink-950">
      <DashboardNav active="create" />
      <main className="flex-1 px-6 sm:px-10 py-10 pb-28 lg:pb-10 max-w-3xl">
        <button
          onClick={() => { cancelRender(); navigate('/dashboard'); }}
          className="flex items-center gap-1.5 text-sm text-ink-400 hover:text-white transition-colors mb-8"
        >
          <ArrowLeft className="w-4 h-4" /> Back to dashboard
        </button>

        <div className="mb-10">
          <p className="text-xs uppercase tracking-[0.25em] text-gold-400 mb-2">Step 3 of 4 — Generate</p>
          <h1 className="text-3xl text-white">Generate a Shorts Video</h1>
          {check && <p className="mt-1 text-sm text-ink-500">for {check.title}</p>}
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-7 h-7 text-gold-400 animate-spin" />
          </div>
        ) : error ? (
          <div className="flex items-center gap-2 p-4 rounded-xl bg-red-500/10 border border-red-500/25 text-sm text-red-300">
            <AlertCircle className="w-4 h-4" /> {error}
          </div>
        ) : !hasPhotos ? (
          <div className="rounded-3xl border border-white/5 bg-ink-800/60 p-8 text-center">
            <Images className="w-10 h-10 text-ink-500 mx-auto" />
            <p className="mt-4 text-white font-medium">This project has no saved photos yet</p>
            <p className="mt-1 text-sm text-ink-400">Upload 5–15 photos first, then add music to generate your video.</p>
            <button
              onClick={() => navigate('/create')}
              className="mt-6 px-6 py-3 rounded-full bg-gradient-to-r from-gold-400 to-gold-600 text-ink-950 font-semibold text-sm hover:opacity-90 transition-opacity"
            >
              Upload Photos
            </button>
          </div>
        ) : !hasMusic ? (
          <div>
            <div className="flex items-center gap-2 p-4 rounded-xl bg-gold-500/10 border border-gold-500/25 text-sm text-gold-200">
              <Music4 className="w-4 h-4 shrink-0" /> {MISSING_MUSIC_MESSAGE}
            </div>
            <button
              onClick={() => navigate(`/music?project=${projectId}`)}
              className="mt-6 px-6 py-3 rounded-full bg-gradient-to-r from-gold-400 to-gold-600 text-ink-950 font-semibold text-sm hover:opacity-90 transition-opacity"
            >
              Choose Music
            </button>
          </div>
        ) : (
          <div className="rounded-3xl border border-white/5 bg-ink-800/60 p-6 sm:p-8">
            <div className="grid sm:grid-cols-2 gap-4 mb-6">
              <div className="flex items-center gap-3 p-4 rounded-2xl bg-teal-500/5 border border-teal-500/25">
                <Images className="w-5 h-5 text-teal-accent shrink-0" />
                <div>
                  <p className="text-sm text-white font-medium">{check?.photoCount} photos saved</p>
                  <p className="text-xs text-ink-400">Will be edited automatically</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-4 rounded-2xl bg-teal-500/5 border border-teal-500/25">
                <Music4 className="w-5 h-5 text-teal-accent shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm text-white font-medium truncate">{check?.musicTitle}</p>
                  <p className="text-xs text-ink-400">Beats will drive the edit</p>
                </div>
              </div>
            </div>

            {phase === 'ready' && (
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={() => void startGeneration()}
                  className="flex-1 flex items-center justify-center gap-2 px-6 py-4 rounded-full bg-gradient-to-r from-gold-400 to-gold-600 text-ink-950 font-semibold text-sm hover:opacity-90 transition-opacity"
                >
                  <Sparkles className="w-4 h-4" /> Generate a Shorts Video
                </button>
                <button
                  onClick={() => navigate(`/music?project=${projectId}`)}
                  className="px-6 py-4 rounded-full border border-white/10 text-ink-200 text-sm font-medium hover:bg-white/5 transition-colors"
                >
                  Review Music
                </button>
              </div>
            )}

            {phase === 'working' && (
              <div className="rounded-2xl border border-gold-500/25 bg-gold-500/5 p-6">
                <div className="flex items-center gap-3 mb-4">
                  <Loader2 className="w-5 h-5 text-gold-400 animate-spin shrink-0" />
                  <p className="text-sm text-white font-medium">{stage}</p>
                  <span className="ml-auto text-sm text-gold-300">{progress}%</span>
                </div>
                <div className="h-2 rounded-full bg-ink-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-gold-400 to-gold-600 transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <p className="mt-3 text-xs text-ink-400">
                  Keep this tab open — the video is rendered in real time and the music plays silently while frames are captured.
                </p>
                <button
                  onClick={() => { cancelRender(); setPhase('ready'); setStage(''); setProgress(0); }}
                  className="mt-4 px-5 py-2 rounded-full border border-white/10 text-ink-300 text-xs hover:bg-white/5 transition-colors"
                >
                  Cancel
                </button>
              </div>
            )}

            {phase === 'done' && (
              <div className="rounded-2xl border border-teal-500/25 bg-teal-500/5 p-6">
                <div className="flex items-center gap-2 mb-4">
                  <CheckCircle2 className="w-5 h-5 text-teal-accent" />
                  <p className="text-sm text-white font-medium">Your Shorts video is ready</p>
                </div>
                <video key={previewUrl ?? savedVideo?.url} src={previewUrl ?? savedVideo?.url ?? undefined} controls playsInline preload="auto" muted={false} onLoadedMetadata={(event) => { event.currentTarget.volume = 1; }} className="w-full max-w-xs mx-auto rounded-xl aspect-[9/16] bg-ink-950" />
                <div className="mt-5 flex flex-col sm:flex-row gap-3 justify-center">
                  <a
                    href={downloadUrl ?? '#'}
                    download={`${check?.title || 'frame-ai-short'}.${previewUrl ? previewExt : (savedVideo?.path.endsWith('.mp4') ? 'mp4' : 'webm')}`}
                    className="flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-gold-400 to-gold-600 text-ink-950 font-semibold text-sm hover:opacity-90 transition-opacity"
                  >
                    <Download className="w-4 h-4" /> Download Video
                  </a>
                  <button
                    onClick={() => { setPhase('ready'); setPreviewUrl(null); }}
                    className="flex items-center justify-center gap-2 px-6 py-3 rounded-full border border-white/10 text-ink-200 text-sm font-medium hover:bg-white/5 transition-colors"
                  >
                    <RefreshCw className="w-4 h-4" /> Generate Again
                  </button>
                  <button
                    onClick={() => navigate('/dashboard')}
                    className="px-6 py-3 rounded-full border border-white/10 text-ink-200 text-sm font-medium hover:bg-white/5 transition-colors"
                  >
                    Back to Dashboard
                  </button>
                  <button
                    onClick={() => navigate(`/editor?project=${projectId}`)}
                    className="flex items-center justify-center gap-2 px-6 py-3 rounded-full border border-gold-500/30 text-gold-300 text-sm font-medium hover:bg-gold-500/10 transition-colors"
                  >
                    <SlidersHorizontal className="w-4 h-4" /> Open Editing Studio
                  </button>
                </div>
              </div>
            )}

            {phase === 'error' && (
              <div className="rounded-2xl border border-red-500/25 bg-red-500/5 p-6">
                <div className="flex items-start gap-2 mb-4">
                  <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm text-white font-medium">Generation failed</p>
                    <p className="mt-1 text-xs text-red-300">{renderError}</p>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    onClick={() => void startGeneration()}
                    className="flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-gold-400 to-gold-600 text-ink-950 font-semibold text-sm hover:opacity-90 transition-opacity"
                  >
                    <RefreshCw className="w-4 h-4" /> Try Again
                  </button>
                  <button
                    onClick={() => navigate('/dashboard')}
                    className="px-6 py-3 rounded-full border border-white/10 text-ink-200 text-sm font-medium hover:bg-white/5 transition-colors"
                  >
                    Back to Dashboard
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
      <MobileNav />
    </div>
  );
}

export default function GeneratePage({ route }: { route: Route }) {
  return (
    <ProtectedRoute>
      <GenerateInner route={route} />
    </ProtectedRoute>
  );
}
