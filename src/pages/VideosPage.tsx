import { useEffect, useState } from 'react';
import { Download, Film, Loader2, Play, Trash2, SlidersHorizontal } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { navigate } from '@/lib/router';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { DashboardNav, MobileNav } from '@/components/dashboard/DashboardNav';
import { useAuth } from '@/context/AuthContext';

interface VideoRow {
  id: string;
  title: string;
  project_id: string | null;
  storage_path: string;
  created_at: string;
  url?: string;
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(diff / 3600000);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 86400000)}d ago`;
}

function VideosInner() {
  const { user } = useAuth();
  const [videos, setVideos] = useState<VideoRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<VideoRow | null>(null);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    setError(null);

    const [library, projects] = await Promise.all([
      supabase.from('videos').select('id, title, project_id, storage_path, created_at').eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('projects').select('id, title, video_storage_path, video_created_at').eq('user_id', user.id).eq('video_status', 'ready'),
    ]);

    if (library.error) {
      console.warn('Video library table unavailable; falling back to project video records:', library.error.message);
    }

    const rows = new Map<string, VideoRow>();
    for (const row of library.data ?? []) {
      rows.set(row.storage_path, {
        id: row.id,
        title: row.title,
        project_id: row.project_id,
        storage_path: row.storage_path,
        created_at: row.created_at,
      });
    }
    for (const project of projects.data ?? []) {
      if (project.video_storage_path && !rows.has(project.video_storage_path)) {
        rows.set(project.video_storage_path, {
          id: `project-${project.id}`,
          title: project.title,
          project_id: project.id,
          storage_path: project.video_storage_path,
          created_at: project.video_created_at ?? new Date().toISOString(),
        });
      }
    }

    const resolved: VideoRow[] = [];
    for (const row of [...rows.values()].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))) {
      const { data } = await supabase.storage.from('project-videos').createSignedUrl(row.storage_path, 3600);
      resolved.push({ ...row, url: data?.signedUrl });
    }
    setVideos(resolved);
    setLoading(false);
  };

  useEffect(() => { void load(); }, [user?.id]);

  const remove = async (video: VideoRow) => {
    setError(null);
    const { error: storageError } = await supabase.storage.from('project-videos').remove([video.storage_path]);
    if (storageError) {
      setError('The video could not be deleted from storage.');
      return;
    }
    if (!video.id.startsWith('project-')) {
      await supabase.from('videos').delete().eq('id', video.id);
    }
    if (video.project_id) {
      await supabase.from('projects').update({ video_status: null, video_storage_path: null, video_created_at: null }).eq('id', video.project_id);
    }
    setVideos((current) => current.filter((row) => row.storage_path !== video.storage_path));
    setPreview(null);
  };

  return (
    <div className="flex min-h-screen bg-ink-950">
      <DashboardNav active="videos" />
      <main className="flex-1 px-6 sm:px-10 py-10 pb-28 lg:pb-10 max-w-6xl">
        <div className="mb-8">
          <p className="text-xs uppercase tracking-[0.25em] text-gold-400">Video Library</p>
          <h1 className="text-3xl text-white mt-2">My Videos</h1>
          <p className="mt-1.5 text-sm text-ink-400">Your saved Shorts remain available after reopening the app.</p>
        </div>

        {error && <div className="mb-5 rounded-xl border border-red-500/25 bg-red-500/10 p-4 text-sm text-red-300">{error}</div>}
        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="w-7 h-7 text-gold-400 animate-spin" /></div>
        ) : videos.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-white/10 p-12 text-center">
            <Film className="w-10 h-10 text-ink-500 mx-auto" />
            <p className="mt-4 text-white font-medium">No saved videos yet</p>
            <button onClick={() => navigate('/create')} className="mt-5 px-6 py-3 rounded-full bg-gradient-to-r from-gold-400 to-gold-600 text-ink-950 font-semibold text-sm">Create Your First Video</button>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {videos.map((video) => (
              <article key={video.storage_path} className="rounded-2xl border border-white/5 bg-ink-800/60 overflow-hidden">
                <button onClick={() => setPreview(video)} className="relative w-full aspect-[9/16] max-h-80 bg-ink-950 flex items-center justify-center">
                  {video.url ? <video src={video.url} muted preload="metadata" className="w-full h-full object-contain" /> : <Film className="w-8 h-8 text-ink-600" />}
                  <span className="absolute inset-0 flex items-center justify-center bg-ink-950/20"><Play className="w-10 h-10 text-white fill-white/20" /></span>
                </button>
                <div className="p-4">
                  <p className="text-white font-medium truncate">{video.title}</p>
                  <p className="mt-1 text-xs text-ink-500">Created {timeAgo(video.created_at)}</p>
                  <div className="mt-4 grid grid-cols-3 gap-2">
                    <button onClick={() => setPreview(video)} className="flex items-center justify-center gap-1 px-2 py-2 rounded-lg border border-white/10 text-xs text-ink-200"><Play className="w-3.5 h-3.5" /> Preview</button>
                    {video.url && <a href={video.url} download={`${video.title}.mp4`} className="flex items-center justify-center gap-1 px-2 py-2 rounded-lg border border-gold-500/30 text-xs text-gold-300"><Download className="w-3.5 h-3.5" /> Download</a>}
                    {video.project_id && <button onClick={() => navigate(`/editor?project=${video.project_id}`)} className="flex items-center justify-center gap-1 px-2 py-2 rounded-lg border border-white/10 text-xs text-ink-200"><SlidersHorizontal className="w-3.5 h-3.5" /> Edit</button>}
                    <button onClick={() => void remove(video)} className="col-span-3 mt-1 flex items-center justify-center gap-1 px-2 py-2 rounded-lg border border-red-500/25 text-xs text-red-300"><Trash2 className="w-3.5 h-3.5" /> Delete</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
      <MobileNav />

      {preview && <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/90 p-4" onClick={() => setPreview(null)}>
        <div className="glass rounded-2xl p-4 max-h-[92vh]" onClick={(event) => event.stopPropagation()}>
          <button onClick={() => setPreview(null)} className="mb-3 ml-auto block text-ink-400">Close</button>
          {preview.url && <video key={preview.url} src={preview.url} controls autoPlay playsInline preload="auto" muted={false} onLoadedMetadata={(event) => { event.currentTarget.volume = 1; }} className="max-h-[78vh] mx-auto rounded-xl aspect-[9/16] bg-black" />}
        </div>
      </div>}
    </div>
  );
}

export default function VideosPage() {
  return <ProtectedRoute><VideosInner /></ProtectedRoute>;
}
