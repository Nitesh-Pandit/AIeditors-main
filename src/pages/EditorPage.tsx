import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Download, Loader2, RefreshCw, Save, SlidersHorizontal, Sparkles } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { navigate, type Route } from '@/lib/router';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { DashboardNav, MobileNav } from '@/components/dashboard/DashboardNav';
import { useAuth } from '@/context/AuthContext';
import { analyzeMusic } from '@/lib/audioAnalysis';
import { analyzePhotos, loadImageFromUrl } from '@/lib/photoAnalysis';
import { cancelRender, resetRender, renderVideo, type RenderClip, type RenderEditOptions } from '@/lib/videoRenderer';

const DEFAULT_EDITS: RenderEditOptions = {
  brightness: 1,
  contrast: 1,
  saturation: 1,
  exposure: 1,
  filter: 'cinematic',
  transition: 'auto',
  durationScale: 1,
  zoom: 1,
  motion: 'auto',
  subtitleText: '',
  subtitleFont: 'Arial, sans-serif',
  subtitleColor: '#FFFFFF',
  subtitleSize: 58,
  subtitleAnimation: 'pop',
  emoji: '✨',
  emojiPosition: 'top-right',
};

function EditorInner({ route }: { route: Route }) {
  const projectId = route.query.get('project');
  const { user } = useAuth();
  const [edits, setEdits] = useState<RenderEditOptions>(DEFAULT_EDITS);
  const [title, setTitle] = useState('My Shorts Video');
  const [loading, setLoading] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
  const [saved, setSaved] = useState(false);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => () => {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    cancelRender();
  }, []);

  useEffect(() => {
    if (!projectId) {
      setError('No project selected.');
      setLoading(false);
      return;
    }
    (async () => {
      const { data, error: dbError } = await supabase
        .from('projects')
        .select('title, video_storage_path')
        .eq('id', projectId)
        .maybeSingle();
      if (dbError || !data) setError('Could not open the editor for this project.');
      else setTitle(data.title ? `${data.title} — Reel` : 'My Shorts Video');
      setLoading(false);
    })();
  }, [projectId]);

  const update = <K extends keyof RenderEditOptions>(key: K, value: RenderEditOptions[K]) => {
    setEdits((current) => ({ ...current, [key]: value }));
    setSaved(false);
  };

  const loadAssets = async () => {
    if (!projectId || !user) throw new Error('No project or signed-in user found.');

    const { data: photoRows, error: photoError } = await supabase
      .from('photos')
      .select('storage_path, position')
      .eq('project_id', projectId)
      .order('position', { ascending: true });
    if (photoError || !photoRows?.length) throw new Error('This project has no photos.');

    const urls: string[] = [];
    for (const row of photoRows) {
      const { data: signed, error: signedError } = await supabase.storage
        .from('project-photos')
        .createSignedUrl(row.storage_path, 3600);
      if (signedError || !signed?.signedUrl) throw new Error('A photo could not be loaded.');
      urls.push(signed.signedUrl);
    }

    const [images, analyses] = await Promise.all([
      Promise.all(urls.map(loadImageFromUrl)),
      analyzePhotos(urls),
    ]);
    const clips: RenderClip[] = images.map((image, i) => ({ image, analysis: analyses[i] }));

    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('music_kind, music_track_id, music_storage_path')
      .eq('id', projectId)
      .maybeSingle();
    if (projectError || !project) throw new Error('The project music could not be loaded.');

    let audioBlob: Blob | null = null;
    if (project.music_kind === 'upload' && project.music_storage_path) {
      const { data: signed } = await supabase.storage
        .from('project-audio')
        .createSignedUrl(project.music_storage_path, 600);
      if (signed?.signedUrl) {
        const response = await fetch(signed.signedUrl);
        if (response.ok) audioBlob = await response.blob();
      }
    } else if (project.music_kind === 'library' && project.music_track_id) {
      const { data: track } = await supabase
        .from('music_tracks')
        .select('storage_path')
        .eq('id', project.music_track_id)
        .maybeSingle();
      if (track?.storage_path) {
        const publicUrl = supabase.storage
          .from('music-library')
          .getPublicUrl(track.storage_path);
        let downloadUrl = publicUrl.data.publicUrl || null;

        if (!downloadUrl) {
          const primary = await supabase.storage
            .from('music-library')
            .createSignedUrl(track.storage_path, 600);
          downloadUrl = primary.data?.signedUrl ?? null;
        }
        if (!downloadUrl) {
          const fallback = await supabase.storage
            .from('project-audio')
            .createSignedUrl(track.storage_path, 600);
          downloadUrl = fallback.data?.signedUrl ?? null;
        }
        if (downloadUrl) {
          const response = await fetch(downloadUrl);
          if (response.ok) audioBlob = await response.blob();
        }
      }
    }
    // Music is optional for visual editing; a silent fallback is used below.

    const AC: typeof AudioContext = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    let music;
    let audioBuffer: AudioBuffer;

    if (audioBlob) {
      music = await analyzeMusic(audioBlob);
      const decodeContext = new AC();
      try {
        audioBuffer = await decodeContext.decodeAudioData(await audioBlob.arrayBuffer());
      } finally {
        void decodeContext.close();
      }
    } else {
      const fallbackContext = new AC();
      const duration = 30;
      audioBuffer = fallbackContext.createBuffer(1, fallbackContext.sampleRate * duration, fallbackContext.sampleRate);
      void fallbackContext.close();
      music = {
        duration,
        bpm: 60,
        beats: [] as number[],
        segments: [{ start: 0, end: duration, energy: 0.5, isDownbeat: true }],
        peakEnergy: 0,
      };
    }

    return { clips, music, audioBuffer };
  };

  const preview = async () => {
    if (!projectId) return;
    resetRender();
    setRendering(true);
    setError(null);
    setSaved(false);
    setProgress(2);
    try {
      const assets = await loadAssets();
      const result = await renderVideo({
        ...assets,
        width: 1080,
        height: 1920,
        fps: 30,
        edits,
        onProgress: (pct) => setProgress(pct),
      });
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      const url = URL.createObjectURL(result.blob);
      objectUrlRef.current = url;
      setPreviewUrl(url);
      setPreviewBlob(result.blob);

      const ext = result.blob.type.includes('mp4') ? 'mp4' : 'webm';
      const path = `${user.id}/${projectId}/edited-${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from('project-videos')
        .upload(path, result.blob, { contentType: result.blob.type });
      if (uploadError) throw new Error('The edited preview could not be saved.');

      const { error: projectError } = await supabase
        .from('projects')
        .update({ video_storage_path: path, video_status: 'ready', video_created_at: new Date().toISOString() })
        .eq('id', projectId);
      if (projectError) {
        await supabase.storage.from('project-videos').remove([path]);
        throw new Error('The edited preview could not be linked to the project.');
      }

      await supabase.from('videos').upsert({
        user_id: user.id,
        project_id: projectId,
        title,
        storage_path: path,
        edit_settings: edits,
      }, { onConflict: 'storage_path' });

      setSaved(true);
      setProgress(100);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Preview rendering failed.');
    } finally {
      setRendering(false);
    }
  };

  const saveVideo = async () => {
    if (!projectId || !user || !previewBlob) return;
    setRendering(true);
    setError(null);
    try {
      const ext = previewBlob.type.includes('mp4') ? 'mp4' : 'webm';
      const path = `${user.id}/${projectId}/edited-${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from('project-videos')
        .upload(path, previewBlob, { contentType: previewBlob.type });
      if (uploadError) throw new Error('The edited video could not be uploaded.');

      const { error: projectError } = await supabase
        .from('projects')
        .update({ video_storage_path: path, video_status: 'ready', video_created_at: new Date().toISOString() })
        .eq('id', projectId);
      if (projectError) {
        await supabase.storage.from('project-videos').remove([path]);
        throw new Error('The edited video could not be linked to the project.');
      }

      const { error: libraryError } = await supabase
        .from('videos')
        .upsert({
          user_id: user.id,
          project_id: projectId,
          title,
          storage_path: path,
          edit_settings: edits,
        }, { onConflict: 'storage_path' });
      if (libraryError) {
        console.warn('Edited video saved but the library index is unavailable:', libraryError.message);
      }

      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saving the edited video failed.');
    } finally {
      setRendering(false);
    }
  };

  const controlClass = 'w-full px-3 py-2 rounded-xl bg-ink-900 border border-white/10 text-white';

  return (
    <div className="flex min-h-screen bg-ink-950">
      <DashboardNav active="videos" />
      <main className="flex-1 px-4 sm:px-8 py-8 pb-28 lg:pb-8">
        <button onClick={() => navigate('/dashboard')} className="flex items-center gap-2 text-sm text-ink-400 hover:text-white mb-6">
          <ArrowLeft className="w-4 h-4" /> Back to My Videos
        </button>
        <div className="mb-6">
          <p className="text-xs uppercase tracking-[0.25em] text-gold-400">Editing Studio</p>
          <h1 className="text-2xl sm:text-3xl text-white mt-1">{title}</h1>
        </div>

        {loading ? <Loader2 className="w-7 h-7 animate-spin text-gold-400" /> : error ? (
          <div className="rounded-xl border border-red-500/25 bg-red-500/10 p-4 text-sm text-red-300">{error}</div>
        ) : (
          <div className="grid xl:grid-cols-[280px_minmax(260px,420px)_minmax(280px,1fr)] gap-5 items-start">
            <aside className="rounded-2xl border border-white/5 bg-ink-900/70 p-5 space-y-5">
              <h2 className="flex items-center gap-2 text-white font-medium"><SlidersHorizontal className="w-4 h-4 text-gold-400" /> Controls</h2>
              <label className="block text-xs text-ink-300">Video title
                <input value={title} onChange={(e) => { setTitle(e.target.value); setSaved(false); }} className={`${controlClass} mt-1.5`} />
              </label>
              <label className="block text-xs text-ink-300">Filter
                <select value={edits.filter} onChange={(e) => update('filter', e.target.value as RenderEditOptions['filter'])} className={`${controlClass} mt-1.5`}>
                  <option value="original">Original</option><option value="cinematic">Cinematic</option><option value="dark">Dark</option><option value="navy">Navy Blue</option><option value="white">Clean / White</option><option value="warm">Warm</option>
                </select>
              </label>
              <label className="block text-xs text-ink-300">Transition
                <select value={edits.transition} onChange={(e) => update('transition', e.target.value as RenderEditOptions['transition'])} className={`${controlClass} mt-1.5`}>
                  <option value="auto">AI Automatic</option><option value="crossfade">Crossfade</option><option value="whip">Whip / Motion</option><option value="flash">Light Flash</option>
                </select>
              </label>
              <label className="block text-xs text-ink-300">Motion
                <select value={edits.motion} onChange={(e) => update('motion', e.target.value as RenderEditOptions['motion'])} className={`${controlClass} mt-1.5`}>
                  <option value="auto">AI Automatic</option><option value="zoom-in">Zoom In</option><option value="zoom-out">Zoom Out</option><option value="pan-left">Pan Left</option><option value="pan-right">Pan Right</option><option value="push">Push</option>
                </select>
              </label>
              {([
                ['brightness', 'Brightness', 0.5, 1.5], ['contrast', 'Contrast', 0.5, 1.5],
                ['saturation', 'Saturation', 0, 1.8], ['exposure', 'Exposure', 0.5, 1.5],
                ['zoom', 'Photo Zoom', 0.85, 1.35], ['durationScale', 'Photo Duration', 0.5, 1.5],
              ] as const).map(([key, label, min, max]) => (
                <label key={key} className="block text-xs text-ink-300">{label}
                  <input type="range" min={min} max={max} step="0.05" value={edits[key]} onChange={(e) => update(key, Number(e.target.value))} className="w-full accent-gold-400 mt-2" />
                </label>
              ))}
            </aside>

            <section className="rounded-2xl border border-white/5 bg-ink-900/70 p-4 flex justify-center">
              {previewUrl ? (
                <video key={previewUrl} src={previewUrl} controls playsInline preload="auto" muted={false} onLoadedMetadata={(event) => { event.currentTarget.volume = 1; }} className="w-full max-w-[360px] rounded-xl aspect-[9/16] bg-black" />
              ) : (
                <div className="w-full max-w-[360px] aspect-[9/16] rounded-xl border border-dashed border-white/10 bg-black/30 flex flex-col items-center justify-center text-center p-8">
                  <Sparkles className="w-8 h-8 text-gold-400 mb-3" />
                  <p className="text-sm text-white">Preview changes</p>
                  <p className="text-xs text-ink-500 mt-1">The real renderer captures a vertical 1080 × 1920 video.</p>
                </div>
              )}
            </section>

            <aside className="rounded-2xl border border-white/5 bg-ink-900/70 p-5 space-y-5">
              <h2 className="text-white font-medium">Subtitles & Visuals</h2>
              <textarea value={edits.subtitleText} onChange={(e) => update('subtitleText', e.target.value)} placeholder="Optional subtitle text — narration only" rows={3} maxLength={500} className={`${controlClass} resize-none`} />
              <p className="-mt-3 text-[11px] text-ink-500">Long text automatically wraps and shrinks to fit inside the video.</p>
              <label className="block text-xs text-ink-300">Font
                <select value={edits.subtitleFont} onChange={(e) => update('subtitleFont', e.target.value)} className={`${controlClass} mt-1.5`}>
                  <option>Arial, sans-serif</option><option>Georgia, serif</option><option>Trebuchet MS, sans-serif</option><option>Impact, sans-serif</option>
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs text-ink-300">Text color
                  <input type="color" value={edits.subtitleColor} onChange={(e) => update('subtitleColor', e.target.value)} className="mt-1.5 w-full h-10 rounded-lg bg-ink-900 border border-white/10" />
                </label>
                <label className="text-xs text-ink-300">Size
                  <input type="number" min={28} max={96} value={edits.subtitleSize} onChange={(e) => update('subtitleSize', Number(e.target.value))} className={`${controlClass} mt-1.5`} />
                </label>
              </div>
              <label className="block text-xs text-ink-300">Subtitle animation
                <select value={edits.subtitleAnimation} onChange={(e) => update('subtitleAnimation', e.target.value as RenderEditOptions['subtitleAnimation'])} className={`${controlClass} mt-1.5`}>
                  <option value="fade">Fade</option><option value="pop">Pop</option><option value="slide">Slide</option>
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs text-ink-300">Emoji
                  <input value={edits.emoji} maxLength={12} onChange={(e) => update('emoji', e.target.value)} className={`${controlClass} mt-1.5`} />
                </label>
                <label className="text-xs text-ink-300">Position
                  <select value={edits.emojiPosition} onChange={(e) => update('emojiPosition', e.target.value as RenderEditOptions['emojiPosition'])} className={`${controlClass} mt-1.5`}>
                    <option value="top-left">Top left</option><option value="top-right">Top right</option><option value="bottom-left">Bottom left</option><option value="bottom-right">Bottom right</option>
                  </select>
                </label>
              </div>
              <button onClick={() => void preview()} disabled={rendering} className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gold-500/15 border border-gold-500/30 text-gold-300 font-semibold disabled:opacity-50">
                {rendering ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                {rendering ? `Rendering ${progress}%` : 'Preview Changes'}
              </button>
              <button onClick={() => void saveVideo()} disabled={rendering || !previewBlob} className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-gold-400 to-gold-600 text-ink-950 font-semibold disabled:opacity-50">
                {saved ? <><Save className="w-4 h-4" /> Saved</> : <><Save className="w-4 h-4" /> Save & Add to My Videos</>}
              </button>
              {previewUrl && previewBlob && (
                <a href={previewUrl} download={`${title || 'frame-ai'}.${previewBlob.type.includes('mp4') ? 'mp4' : 'webm'}`} className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-white/10 text-ink-200">
                  <Download className="w-4 h-4" /> Download Preview
                </a>
              )}
            </aside>
          </div>
        )}
      </main>
      <MobileNav />
    </div>
  );
}

export default function EditorPage({ route }: { route: Route }) {
  return <ProtectedRoute><EditorInner route={route} /></ProtectedRoute>;
}
