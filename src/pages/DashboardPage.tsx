import { useEffect, useState, useCallback } from 'react';
import {
  FolderPlus, Film, Images, Sparkles, Loader2, Trash2, Clock3, Cpu,
  HardDrive, X, AlertTriangle, CheckCircle2, ImageIcon, Music4, Play, Pause,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { navigate } from '@/lib/router';
import { useAuth } from '@/context/AuthContext';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { DashboardNav, DashboardHeader, MobileNav } from '@/components/dashboard/DashboardNav';
import { useAudioController } from '@/lib/useAudioController';

interface ProjectRow {
  id: string;
  title: string;
  status: string;
  style: string | null;
  created_at: string;
  photo_count?: number;
  music_title?: string | null;
  music_kind?: string | null;
  video_status?: string | null;
}

interface ProjectDetail extends ProjectRow {
  photos: { id: string; storage_path: string; position: number }[];
  music_kind?: string | null;
  music_track_id?: string | null;
  music_storage_path?: string | null;
  music_title?: string | null;
  video_storage_path?: string | null;
  video_created_at?: string | null;
}

const FREE_LIMIT = 3;

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function DashboardInner() {
  const { user, profile } = useAuth();
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [detail, setDetail] = useState<ProjectDetail | null>(null);
  const [detailThumbs, setDetailThumbs] = useState<Record<string, string>>({});
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProjectRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteDone, setDeleteDone] = useState<string | null>(null);
  const [musicRemoved, setMusicRemoved] = useState(false);
  const [savedAudioUrl, setSavedAudioUrl] = useState<string | null>(null);
  const [savedAudioError, setSavedAudioError] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoUrlError, setVideoUrlError] = useState<string | null>(null);
  const { playingId, isBuffering, playError, toggle, stop } = useAudioController();

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const { data, error } = await supabase
      .from('projects')
      .select('id, title, status, style, created_at, music_title, music_kind, video_status, photos(count)')
      .order('created_at', { ascending: false })
      .limit(9);
    if (error) {
      setLoadError('We could not load your projects. Please refresh to try again.');
      setProjects([]);
    } else {
      setProjects(
        (data ?? []).map((p) => ({
          id: p.id,
          title: p.title,
          status: p.status,
          style: p.style,
          created_at: p.created_at,
          photo_count: Array.isArray(p.photos) && p.photos[0] ? (p.photos[0] as { count: number }).count : 0,
          music_title: p.music_title,
          music_kind: p.music_kind,
          video_status: p.video_status,
        })),
      );
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const openDetail = async (id: string) => {
    stop();
    setDetailError(null);
    setDetailThumbs({});
    setSavedAudioUrl(null);
    setSavedAudioError(null);
    setVideoUrl(null);
    setVideoUrlError(null);
    setMusicRemoved(false);
    setDetailLoading(true);
    const { data, error } = await supabase
      .from('projects')
      .select('id, title, status, style, created_at, music_kind, music_track_id, music_storage_path, music_title, video_storage_path, video_status, video_created_at, photos(id, storage_path, position)')
      .eq('id', id)
      .maybeSingle();
    if (error || !data) {
      setDetailError('We could not open this project. Please try again.');
      setDetailLoading(false);
      return;
    }
    const photoRows = (Array.isArray(data.photos) ? data.photos : []) as ProjectDetail['photos'];
    photoRows.sort((a, b) => a.position - b.position);
    const project: ProjectDetail = {
      id: data.id,
      title: data.title,
      status: data.status,
      style: data.style,
      created_at: data.created_at,
      photo_count: photoRows.length,
      photos: photoRows,
      music_kind: data.music_kind,
      music_track_id: data.music_track_id,
      music_storage_path: data.music_storage_path,
      music_title: data.music_title,
      video_storage_path: data.video_storage_path,
      video_status: data.video_status,
      video_created_at: data.video_created_at,
    };
    setDetail(project);
    const urls: Record<string, string> = {};
    for (const row of photoRows) {
      const { data: signed } = await supabase.storage
        .from('project-photos')
        .createSignedUrl(row.storage_path, 3600);
      if (signed?.signedUrl) urls[row.id] = signed.signedUrl;
    }
    setDetailThumbs(urls);
    setDetailLoading(false);
  };

  // Short-lived signed URL for the saved upload's player (never autoplayed).
  useEffect(() => {
    if (!detail?.music_storage_path || detail.music_kind !== 'upload') {
      setSavedAudioUrl(null);
      return;
    }
    let cancelled = false;
    setSavedAudioError(null);
    (async () => {
      const { data, error } = await supabase.storage
        .from('project-audio')
        .createSignedUrl(detail.music_storage_path!, 600);
      if (cancelled) return;
      if (error || !data?.signedUrl) {
        setSavedAudioError('The saved track could not be loaded for playback.');
        setSavedAudioUrl(null);
        return;
      }
      setSavedAudioUrl(data.signedUrl);
    })();
    return () => {
      cancelled = true;
    };
  }, [detail?.music_storage_path, detail?.music_kind]);

  // Short-lived signed URL for the rendered video player.
  useEffect(() => {
    if (!detail?.video_storage_path || detail.video_status !== 'ready') {
      setVideoUrl(null);
      return;
    }
    let cancelled = false;
    setVideoUrlError(null);
    (async () => {
      const { data, error } = await supabase.storage
        .from('project-videos')
        .createSignedUrl(detail.video_storage_path!, 600);
      if (cancelled) return;
      if (error || !data?.signedUrl) {
        setVideoUrlError('The rendered video could not be loaded for preview.');
        setVideoUrl(null);
        return;
      }
      setVideoUrl(data.signedUrl);
    })();
    return () => {
      cancelled = true;
    };
  }, [detail?.video_storage_path, detail?.video_status]);

  const removeMusic = async () => {
    if (!detail) return;
    stop();
    const previousPath = detail.music_kind === 'upload' ? detail.music_storage_path : null;
    const { error } = await supabase
      .from('projects')
      .update({
        music_kind: null,
        music_track_id: null,
        music_storage_path: null,
        music_title: null,
      })
      .eq('id', detail.id);
    if (error) {
      setDetailError('The music could not be removed. Please try again.');
      return;
    }
    if (previousPath) {
      await supabase.storage.from('project-audio').remove([previousPath]);
    }
    setDetail({ ...detail, music_kind: null, music_track_id: null, music_storage_path: null, music_title: null });
    setProjects((ps) => ps.map((p) => (p.id === detail.id ? { ...p, music_title: null, music_kind: null } : p)));
    setMusicRemoved(true);
    setTimeout(() => setMusicRemoved(false), 3500);
  };

  const closeDetail = () => {
    stop();
    setDetail(null);
    setDetailThumbs({});
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    const target = deleteTarget;
    const { data: photoRows } = await supabase
      .from('photos')
      .select('storage_path')
      .eq('project_id', target.id);
    const paths = (photoRows ?? []).map((r) => r.storage_path);

    const { error: dbError } = await supabase.from('projects').delete().eq('id', target.id);
    if (dbError) {
      setDeleteError('The project could not be deleted. Please try again.');
      setDeleting(false);
      return;
    }
    // Database rows cascade; now remove the stored files so nothing is orphaned.
    if (paths.length > 0) {
      const { error: storageError } = await supabase.storage.from('project-photos').remove(paths);
      if (storageError) {
        setDeleteError('Project deleted, but some stored photos could not be removed from storage.');
      }
    }
    setProjects((ps) => ps.filter((p) => p.id !== target.id));
    if (detail?.id === target.id) closeDetail();
    setDeleteTarget(null);
    setDeleting(false);
    setDeleteDone(`"${target.title}" was deleted.`);
    setTimeout(() => setDeleteDone(null), 3500);
  };

  const firstName = (profile?.display_name || user?.email?.split('@')[0] || 'creator').split(' ')[0];
  const used = projects.length;
  const pct = Math.min((used / FREE_LIMIT) * 100, 100);

  const hasSavedReel = Boolean(detail?.video_storage_path || detail?.video_status === 'ready');

  return (
    <div className="flex min-h-screen bg-ink-950">
      <DashboardNav active="home" />
      <main className="flex-1 max-w-6xl px-6 py-10 sm:px-10 pb-28 lg:pb-10">
        <DashboardHeader
          title={`Welcome back, ${firstName}.`}
          sub="Ready to turn new photos into your next reel?"
          action={
            <button
              onClick={() => navigate('/create')}
              className="flex items-center gap-2 px-6 py-3 text-sm font-semibold transition-opacity rounded-full bg-gradient-to-r from-gold-400 to-gold-600 text-ink-950 hover:opacity-90 glow-gold"
            >
              <FolderPlus className="w-4 h-4" /> Generate a Shorts Video
            </button>
          }
        />

        {loadError && (
          <div className="p-4 mb-8 text-sm text-red-300 border rounded-xl bg-red-500/10 border-red-500/25">{loadError}</div>
        )}
        {deleteDone && (
          <div className="flex items-center gap-2 p-4 mb-8 text-sm border rounded-xl bg-teal-500/10 border-teal-500/25 text-teal-accent">
            <CheckCircle2 className="w-4 h-4" /> {deleteDone}
          </div>
        )}
        {musicRemoved && (
          <div className="flex items-center gap-2 p-4 mb-8 text-sm border rounded-xl bg-teal-500/10 border-teal-500/25 text-teal-accent">
            <CheckCircle2 className="w-4 h-4" /> Music removed from this project.
          </div>
        )}

        {/* Usage */}
        <div className="grid gap-4 mb-12 sm:grid-cols-3">
          <div className="p-5 border rounded-2xl border-white/5 bg-ink-800/60">
            <div className="flex items-center gap-2 mb-3 text-xs tracking-wide uppercase text-ink-400">
              <Cpu className="w-3.5 h-3.5" /> Account Usage
            </div>
            <p className="text-2xl text-white font-display">{used} <span className="text-sm text-ink-400">/ {FREE_LIMIT} projects</span></p>
            <div className="mt-3 h-1.5 rounded-full bg-ink-700 overflow-hidden">
              <div className="h-full transition-all duration-500 rounded-full bg-gradient-to-r from-gold-400 to-gold-600" style={{ width: `${pct}%` }} />
            </div>
          </div>
          <div className="p-5 border rounded-2xl border-white/5 bg-ink-800/60">
            <div className="flex items-center gap-2 mb-3 text-xs tracking-wide uppercase text-ink-400">
              <Sparkles className="w-3.5 h-3.5" /> Plan
            </div>
            <p className="text-2xl text-white capitalize font-display">{profile?.plan ?? 'Free'}</p>
            <p className="mt-1 text-xs text-ink-500">Video rendering arrives in Phase 2</p>
          </div>
          <div className="p-5 border rounded-2xl border-white/5 bg-ink-800/60">
            <div className="flex items-center gap-2 mb-3 text-xs tracking-wide uppercase text-ink-400">
              <HardDrive className="w-3.5 h-3.5" /> Storage
            </div>
            <p className="text-2xl text-white font-display">Private</p>
            <p className="mt-1 text-xs text-ink-500">Only you can see your photos</p>
          </div>
        </div>

        {/* Recent projects */}
        <h2 className="flex items-center gap-2 mb-5 text-lg text-white">
          <Clock3 className="w-4 h-4 text-gold-400" /> Recent Projects
        </h2>
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-7 h-7 text-gold-400 animate-spin" />
          </div>
        ) : projects.length === 0 ? (
          <div className="p-12 text-center border border-dashed rounded-3xl border-white/10 bg-ink-800/40">
            <Images className="w-10 h-10 mx-auto text-ink-500" />
            <p className="mt-4 font-medium text-white">No projects yet</p>
            <p className="mt-1 text-sm text-ink-400">Your first cinematic Short is a few clicks away.</p>
            <button
              onClick={() => navigate('/create')}
              className="px-6 py-3 mt-6 text-sm font-semibold transition-opacity rounded-full bg-gradient-to-r from-gold-400 to-gold-600 text-ink-950 hover:opacity-90"
            >
              Generate a Shorts Video
            </button>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {projects.map((p) => (
              <div key={p.id} className="overflow-hidden transition-colors border group rounded-2xl border-white/5 bg-ink-800/60 hover:border-gold-500/30">
                <button onClick={() => void openDetail(p.id)} className="w-full text-left">
                  <div className="relative flex items-center justify-center h-28 bg-gradient-to-br from-ink-600 via-ink-700 to-ink-800">
                    <Film className="transition-colors w-7 h-7 text-ink-400 group-hover:text-gold-400" />
                    {p.music_title && (
                      <span className="absolute bottom-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] bg-ink-950/70 border border-white/10 text-ink-200 max-w-[75%]">
                        <Music4 className="w-3 h-3 text-gold-400 shrink-0" />
                        <span className="truncate">{p.music_title}</span>
                      </span>
                    )}
                    <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[10px] uppercase tracking-wide bg-ink-900/80 text-ink-300 border border-white/10">
                      {p.status}
                    </span>
                  </div>
                  <div className="p-4">
                    <p className="font-medium text-white truncate">{p.title}</p>
                    <p className="mt-1 text-xs text-ink-400">
                      {p.photo_count ?? 0} photos · {p.music_title ? (p.music_kind === 'upload' ? `${p.music_title} (your upload)` : p.music_title) : 'No music yet'} · {timeAgo(p.created_at)}
                    </p>
                  </div>
                </button>
                <div className="px-4 pb-4">
                  <button
                    onClick={() => setDeleteTarget(p)}
                    className="flex items-center gap-1.5 text-xs text-ink-500 hover:text-red-400 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Dedicated sections */}
        <section className="grid gap-5 mt-14 sm:grid-cols-2">
          <button onClick={() => navigate('/videos')} className="p-6 text-left transition-colors border rounded-2xl border-white/5 bg-ink-800/60 hover:border-gold-500/30">
            <Film className="w-5 h-5 text-gold-400" />
            <p className="mt-3 font-medium text-white">My Videos</p>
            <p className="mt-1 text-xs text-ink-400">Preview, edit, download or delete saved Shorts.</p>
          </button>
          <button onClick={() => navigate('/profile')} className="p-6 text-left transition-colors border rounded-2xl border-white/5 bg-ink-800/60 hover:border-gold-500/30">
            <Cpu className="w-5 h-5 text-gold-400" />
            <p className="mt-3 font-medium text-white">Profile Settings</p>
            <p className="mt-1 text-xs text-ink-400">Manage profile, security and account preferences.</p>
          </button>
        </section>
      </main>
      <MobileNav />

      {/* Project detail modal */}
      {detail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-950/80 backdrop-blur-sm"
          onClick={closeDetail}
        >
          <div
            className="glass rounded-3xl w-full max-w-3xl max-h-[85vh] overflow-y-auto p-6 sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-6">
              <div>
                <h3 className="text-xl text-white">{detail.title}</h3>
                <p className="mt-1 text-xs text-ink-400">
                  {detail.photos.length} photos · {detail.status} · saved {timeAgo(detail.created_at)}
                </p>
              </div>
              <button
                onClick={closeDetail}
                aria-label="Close project details"
                className="flex items-center justify-center w-8 h-8 transition-colors border rounded-full bg-ink-800 border-white/10 text-ink-300 hover:text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {detailError && (
              <div className="mb-4 p-3.5 rounded-xl bg-red-500/10 border border-red-500/25 text-sm text-red-300">{detailError}</div>
            )}
            {playError && (
              <div className="mb-4 p-3.5 rounded-xl bg-red-500/10 border border-red-500/25 text-sm text-red-300">{playError}</div>
            )}
            {detailLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="w-6 h-6 text-gold-400 animate-spin" />
              </div>
            ) : detail.photos.length === 0 ? (
              <div className="py-10 text-sm text-center text-ink-400">This project has no saved photos.</div>
            ) : (
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
                {detail.photos.map((row, i) => (
                  <div key={row.id} className="relative rounded-xl overflow-hidden border border-white/5 bg-ink-800 aspect-[3/4]">
                    {detailThumbs[row.id] ? (
                      <img src={detailThumbs[row.id]} alt={`Photo ${i + 1}`} className="object-cover w-full h-full" />
                    ) : (
                      <div className="flex items-center justify-center w-full h-full">
                        <ImageIcon className="w-5 h-5 text-ink-600" />
                      </div>
                    )}
                    <span className="absolute top-1.5 left-1.5 w-6 h-6 rounded-full bg-ink-950/80 border border-white/15 text-[10px] flex items-center justify-center text-white">
                      {i + 1}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {/* Rendered video preview — sits above the music player */}
            {detail.video_status === 'ready' && detail.video_storage_path && (
              <div className="p-4 mt-5 border rounded-2xl border-teal-500/25 bg-teal-500/5">
                <div className="flex items-center justify-between gap-3 mb-3">
                  <p className="text-xs tracking-wide uppercase text-teal-accent/80">Your Shorts video</p>
                  {videoUrl && (
                    <a
                      href={videoUrl}
                      download={`${detail.title || 'frame-ai-short'}.webm`}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gold-500/15 border border-gold-500/30 text-gold-300 text-xs font-medium hover:bg-gold-500/25 transition-colors"
                    >
                      Download
                    </a>
                  )}
                </div>
                {videoUrlError && <p className="text-xs text-red-300">{videoUrlError}</p>}
                {videoUrl ? (
                  <video key={videoUrl} src={videoUrl} controls playsInline preload="auto" muted={false} onLoadedMetadata={(event) => { event.currentTarget.volume = 1; }} className="w-full max-w-xs mx-auto rounded-xl aspect-[9/16] bg-ink-950" />
                ) : (
                  !videoUrlError && (
                    <div className="flex justify-center py-6">
                      <Loader2 className="w-5 h-5 text-gold-400 animate-spin" />
                    </div>
                  )
                )}
              </div>
            )}
            {/* Saved music player — sits below the photos */}
            {!hasSavedReel && (
              detail.music_title ? (
                <div className="flex flex-col gap-4 p-4 mt-5 border rounded-2xl border-teal-500/25 bg-teal-500/5 sm:flex-row sm:items-center">
                  <span className="flex items-center justify-center w-10 h-10 border rounded-xl bg-teal-500/15 border-teal-500/30 shrink-0">
                    <Music4 className="w-5 h-5 text-teal-accent" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs uppercase tracking-wide text-teal-accent/80 mb-0.5">Project music</p>
                    <p className="text-sm font-medium text-white truncate">
                      {detail.music_title}
                      <span className="font-normal text-ink-400"> · {detail.music_kind === 'upload' ? 'your upload' : 'library'}</span>
                    </p>
                  </div>
                  {detail.music_kind === 'upload' && savedAudioUrl && (
                    <button onClick={() => toggle('project-music', savedAudioUrl)} className="flex items-center justify-center w-10 h-10 transition-colors border rounded-full bg-gold-500/15 border-gold-500/30 text-gold-400 shrink-0">
                      {playingId === 'project-music' ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </button>
                  )}
                  <button onClick={() => void removeMusic()} aria-label="Remove music" className="flex items-center justify-center w-8 h-8 border rounded-full border-white/10 text-ink-300 hover:text-red-400 shrink-0">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => navigate(`/music?project=${detail.id}`)}
                  className="mt-5 w-full flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl border border-dashed border-white/15 text-ink-300 text-sm hover:border-gold-500/40 hover:text-white transition-colors"
                >
                  <Music4 className="w-4 h-4 text-gold-400" /> Choose Music for this project
                </button>
              )
            )}
            <div className="flex flex-col gap-3 mt-6 sm:flex-row">
              {detail.music_title && !hasSavedReel && (
                <button
                  onClick={() => navigate(`/music?project=${detail.id}`)}
                  className="flex items-center justify-center flex-1 gap-2 px-5 py-3 text-sm font-semibold transition-colors border rounded-xl border-gold-500/40 text-gold-300 hover:bg-gold-500/10"
                >
                  <Music4 className="w-4 h-4" /> Change Music
                </button>
              )}
              {detail.photos.length > 0 && (detail.music_title || hasSavedReel) ? (
                <button
                  onClick={() => navigate(`/generate?project=${detail.id}`)}
                  className="flex items-center justify-center flex-1 gap-2 px-5 py-3 text-sm font-semibold transition-opacity rounded-xl bg-gradient-to-r from-gold-400 to-gold-600 text-ink-950 hover:opacity-90"
                >
                  <Sparkles className="w-4 h-4" /> {detail.video_status === 'ready' ? 'Regenerate a Shorts Video' : 'Generate a Shorts Video'}
                </button>
              ) : (
                <div className="flex-1">
                  {detail.photos.length > 0 && !detail.music_title && (
                    <p className="px-4 py-3 mb-3 text-sm border rounded-xl bg-gold-500/10 border-gold-500/25 text-gold-200">
                      Your photos are ready! Please choose music before generating your Shorts video.
                    </p>
                  )}
                  {!detail.music_title && (
                    <button
                      onClick={() => navigate(`/music?project=${detail.id}`)}
                      className="flex items-center justify-center w-full gap-2 px-5 py-3 text-sm font-semibold transition-opacity rounded-xl bg-gradient-to-r from-gold-400 to-gold-600 text-ink-950 hover:opacity-90"
                    >
                      <Music4 className="w-4 h-4" /> Choose Music
                    </button>
                  )}
                </div>
              )}
              <button
                onClick={() => setDeleteTarget(projects.find((p) => p.id === detail.id) ?? null)}
                className="flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium text-red-300 transition-colors border rounded-xl border-red-500/30 hover:bg-red-500/10"
              >
                <Trash2 className="w-4 h-4" /> Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-950/80 backdrop-blur-sm">
          <div className="w-full max-w-md p-6 glass rounded-3xl sm:p-8">
            <div className="flex items-start gap-3 mb-4">
              <span className="flex items-center justify-center w-10 h-10 border rounded-xl bg-red-500/15 border-red-500/30 shrink-0">
                <AlertTriangle className="w-5 h-5 text-red-400" />
              </span>
              <div>
                <h3 className="text-lg text-white">Delete this project?</h3>
                <p className="mt-1 text-sm text-ink-300">
                  "{deleteTarget.title}" and its {deleteTarget.photo_count ?? 0} photos will be permanently removed.
                  This cannot be undone.
                </p>
              </div>
            </div>
            {deleteError && (
              <div className="mb-4 p-3.5 rounded-xl bg-red-500/10 border border-red-500/25 text-sm text-red-300">{deleteError}</div>
            )}
            <div className="flex gap-3">
              <button
                onClick={() => { setDeleteTarget(null); setDeleteError(null); }}
                disabled={deleting}
                className="flex-1 px-5 py-3 text-sm font-medium transition-colors border rounded-xl border-white/10 text-ink-200 hover:bg-white/5 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={() => void confirmDelete()}
                disabled={deleting}
                className="flex items-center justify-center flex-1 gap-2 px-5 py-3 text-sm font-semibold text-white transition-colors bg-red-500 rounded-xl hover:bg-red-600 disabled:opacity-60"
              >
                {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <ProtectedRoute>
      <DashboardInner />
    </ProtectedRoute>
  );
}
