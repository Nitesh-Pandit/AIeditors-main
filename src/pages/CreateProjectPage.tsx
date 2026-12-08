import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, UploadCloud, X, ImagePlus, Loader2,
  CheckCircle2, AlertCircle, GripVertical, Sparkles, Save,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { navigate } from '@/lib/router';
import { useAuth } from '@/context/AuthContext';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { DashboardNav, MobileNav } from '@/components/dashboard/DashboardNav';

const MIN_PHOTOS = 5;
const MAX_PHOTOS = 15;
const MAX_SIZE_MB = 10;
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

interface PhotoItem {
  id: string;
  file: File;
  previewUrl: string;
  name: string;
  sizeMB: number;
}

interface SaveState {
  status: 'idle' | 'saving' | 'done' | 'error';
  message: string | null;
}

function formatMB(bytes: number): number {
  return Math.round((bytes / (1024 * 1024)) * 10) / 10;
}

function CreateProjectInner() {
  const { user } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const dragIndex = useRef<number | null>(null);
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [title, setTitle] = useState('Untitled Reel');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [save, setSave] = useState<SaveState>({ status: 'idle', message: null });

  useEffect(() => {
    return () => {
      photos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addFiles = useCallback((incoming: FileList | File[]) => {
    const incomingArr = Array.from(incoming);
    const nextErrors: string[] = [];
    setPhotos((current) => {
      const next = [...current];
      for (const file of incomingArr) {
        if (next.length >= MAX_PHOTOS) {
          nextErrors.push(`You can use at most ${MAX_PHOTOS} photos per reel.`);
          break;
        }
        if (!ALLOWED_TYPES.includes(file.type)) {
          nextErrors.push(`"${file.name}" is not a supported format. Use JPG, PNG or WEBP.`);
          continue;
        }
        if (file.size > MAX_SIZE_MB * 1024 * 1024) {
          nextErrors.push(`"${file.name}" is larger than ${MAX_SIZE_MB}MB.`);
          continue;
        }
        if (next.some((p) => p.name === file.name && p.file.size === file.size)) {
          continue;
        }
        next.push({
          id: `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          file,
          previewUrl: URL.createObjectURL(file),
          name: file.name,
          sizeMB: formatMB(file.size),
        });
      }
      return next;
    });
    setErrors(nextErrors);
  }, []);

  const removePhoto = (id: string) => {
    setPhotos((current) => {
      const target = current.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return current.filter((p) => p.id !== id);
    });
  };

  const move = (index: number, dir: -1 | 1) => {
    setPhotos((current) => {
      const next = [...current];
      const target = index + dir;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const dragPhoto = (from: number, to: number) => {
    if (from === to) return;
    setPhotos((current) => {
      const next = [...current];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  };

  const canSubmit = photos.length >= MIN_PHOTOS && photos.length <= MAX_PHOTOS;

  const handleGenerate = async () => {
    if (!canSubmit || !user) return;
    setUploading(true);
    setSave({ status: 'saving', message: 'Creating your project…' });
    let createdProjectId: string | null = null;
    let uploadedPaths: string[] = [];
    try {
      const { data: project, error: projectError } = await supabase
        .from('projects')
        .insert({ title: title.trim() || 'Untitled Reel', status: 'draft' })
        .select('id')
        .single();
      if (projectError || !project) throw new Error('Could not create the project. Please try again.');
      createdProjectId = project.id;

      for (let i = 0; i < photos.length; i++) {
        const photo = photos[i];
        const ext = photo.file.name.split('.').pop()?.toLowerCase() ?? 'jpg';
        const path = `${user.id}/${project.id}/${i}-${Date.now()}.${ext}`;
        const { error: upError } = await supabase.storage
          .from('project-photos')
          .upload(path, photo.file, { contentType: photo.file.type });
        if (upError) throw new Error(`Photo ${i + 1} failed to upload. Nothing was saved — please try again.`);
        const { error: rowError } = await supabase
          .from('photos')
          .insert({ project_id: project.id, storage_path: path, position: i });
        if (rowError) throw new Error(`Photo ${i + 1} could not be saved. Nothing was saved — please try again.`);
        uploadedPaths.push(path);
        setUploadProgress(Math.round(((i + 1) / photos.length) * 100));
      }

      setSave({ status: 'done', message: `Project saved with ${uploadedPaths.length} photos. Taking you to music selection…` });
      setTimeout(() => navigate(`/music?project=${createdProjectId}`), 1800);
    } catch (err) {
      // Roll back the partial save so no half-finished project or orphaned files remain.
      if (createdProjectId) {
        await supabase.from('photos').delete().eq('project_id', createdProjectId);
        await supabase.from('projects').delete().eq('id', createdProjectId);
      }
      if (uploadedPaths.length > 0) {
        await supabase.storage.from('project-photos').remove(uploadedPaths);
      }
      setSave({
        status: 'error',
        message: err instanceof Error ? err.message : 'Something went wrong. Please try again.',
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-ink-950">
      <DashboardNav active="create" />
      <main className="flex-1 px-6 sm:px-10 py-10 pb-28 lg:pb-10 max-w-6xl">
        <button
          onClick={() => navigate('/dashboard')}
          className="flex items-center gap-1.5 text-sm text-ink-400 hover:text-white transition-colors mb-8"
        >
          <ArrowLeft className="w-4 h-4" /> Back to dashboard
        </button>

        <div className="mb-10">
          <p className="text-xs uppercase tracking-[0.25em] text-gold-400 mb-2">Step 1 of 4 — Upload Photos</p>
          <h1 className="text-3xl text-white">Generate a Shorts Video</h1>
          <p className="mt-2 text-sm text-ink-400">
            Choose {MIN_PHOTOS}–{MAX_PHOTOS} photos. AI analysis, music and editing come next.
          </p>
        </div>

        <div className="mb-8 max-w-md">
          <label className="block text-sm text-ink-300 mb-1.5">Project title</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl bg-ink-800 border border-white/10 text-white placeholder-ink-500 focus:outline-none focus:border-gold-500/60 focus:ring-1 focus:ring-gold-500/40 transition-colors"
          />
        </div>

        {/* Dropzone */}
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            addFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          className={`cursor-pointer rounded-3xl border-2 border-dashed p-10 text-center transition-all duration-300 ${
            dragOver
              ? 'border-gold-400 bg-gold-500/10'
              : 'border-white/10 bg-ink-800/40 hover:border-gold-500/40 hover:bg-ink-800/60'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept={ALLOWED_TYPES.join(',')}
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files) addFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <div className="w-16 h-16 rounded-2xl bg-gold-500/15 border border-gold-500/30 flex items-center justify-center mx-auto">
            <UploadCloud className="w-8 h-8 text-gold-400" />
          </div>
          <p className="mt-5 text-white font-medium">Drag & drop your photos here</p>
          <p className="mt-1.5 text-sm text-ink-400">
            or <span className="text-gold-400 underline underline-offset-2">browse your device</span>
          </p>
          <p className="mt-4 text-xs text-ink-500">
            JPG · PNG · WEBP — up to {MAX_SIZE_MB}MB each · {MIN_PHOTOS}–{MAX_PHOTOS} photos
          </p>
        </div>

        {/* Errors */}
        {errors.length > 0 && (
          <div className="mt-5 space-y-2">
            {errors.map((e, i) => (
              <div key={i} className="flex items-start gap-2 p-3.5 rounded-xl bg-red-500/10 border border-red-500/25 text-sm text-red-300">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span className="flex-1">{e}</span>
                <button onClick={() => setErrors((prev) => prev.filter((_, j) => j !== i))}>
                  <X className="w-3.5 h-3.5 opacity-60 hover:opacity-100" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Photo grid */}
        {photos.length > 0 && (
          <div className="mt-10">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-white font-medium flex items-center gap-2">
                <ImagePlus className="w-4 h-4 text-gold-400" />
                Your Photos
                <span className={`text-sm ${canSubmit ? 'text-teal-accent' : 'text-ink-400'}`}>
                  {photos.length} / {MAX_PHOTOS}
                  {photos.length < MIN_PHOTOS && ` · add ${MIN_PHOTOS - photos.length} more`}
                </span>
              </h2>
              <p className="hidden sm:block text-xs text-ink-500">Drag to reorder, or use the arrows</p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {photos.map((p, i) => (
                <div
                  key={p.id}
                  draggable
                  onDragStart={(e) => {
                    dragIndex.current = i;
                    setDraggingIndex(i);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragIndex.current !== null) setDragOverIndex(i);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragIndex.current !== null) dragPhoto(dragIndex.current, i);
                    dragIndex.current = null;
                    setDragOverIndex(null);
                    setDraggingIndex(null);
                  }}
                  onDragEnd={() => {
                    dragIndex.current = null;
                    setDragOverIndex(null);
                    setDraggingIndex(null);
                  }}
                  className={`group relative rounded-2xl overflow-hidden border bg-ink-800 aspect-[3/4] animate-fade-up transition-all duration-200 ${
                    draggingIndex === i ? 'opacity-40 scale-95' : ''
                  } ${
                    dragOverIndex === i && draggingIndex !== null
                      ? 'border-gold-400 ring-2 ring-gold-400/40'
                      : 'border-white/5'
                  }`}
                >
                  <img src={p.previewUrl} alt={p.name} className="w-full h-full object-cover pointer-events-none" />
                  <span className="absolute top-2 left-2 w-7 h-7 rounded-full bg-ink-950/80 border border-white/15 text-xs flex items-center justify-center text-white">
                    {i + 1}
                  </span>
                  <span className="absolute top-2 left-1/2 -translate-x-1/2 opacity-40 group-hover:opacity-80 transition-opacity text-white">
                    <GripVertical className="w-4 h-4" />
                  </span>
                  <button
                    onClick={() => removePhoto(p.id)}
                    aria-label={`Remove ${p.name}`}
                    className="absolute top-2 right-2 w-7 h-7 rounded-full bg-ink-950/80 border border-white/15 flex items-center justify-center text-ink-300 hover:text-white hover:bg-red-500/60 transition-colors sm:opacity-0 sm:group-hover:opacity-100"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                  <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-ink-950/90 to-transparent p-2 flex items-center justify-between sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                    <span className="text-[10px] text-ink-300 truncate pr-1">{p.sizeMB}MB</span>
                    <div className="flex gap-1">
                      <button
                        onClick={() => move(i, -1)}
                        disabled={i === 0}
                        className="w-6 h-6 rounded-md bg-ink-800/90 border border-white/10 text-ink-300 hover:text-white disabled:opacity-30 flex items-center justify-center"
                        aria-label="Move earlier"
                      >
                        <ArrowLeft className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => move(i, 1)}
                        disabled={i === photos.length - 1}
                        className="w-6 h-6 rounded-md bg-ink-800/90 border border-white/10 text-ink-300 hover:text-white disabled:opacity-30 flex items-center justify-center"
                        aria-label="Move later"
                      >
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Submit */}
        <div className="mt-12 rounded-3xl border border-white/5 bg-ink-800/60 p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <p className="text-white font-medium flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-gold-400" /> Ready to save your project?
            </p>
            <p className="mt-1 text-sm text-ink-400">
              {canSubmit
                ? 'Your photos will be uploaded securely. AI editing unlocks in Phase 2.'
                : `Select at least ${MIN_PHOTOS} photos to continue.`}
            </p>
          </div>
          <button
            onClick={() => void handleGenerate()}
            disabled={!canSubmit || uploading}
            className="shrink-0 flex items-center justify-center gap-2 px-8 py-4 rounded-full bg-gradient-to-r from-gold-400 to-gold-600 text-ink-950 font-semibold hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {uploading ? 'Uploading…' : 'Save Project & Continue'}
          </button>
        </div>

        {uploading && (
          <div className="mt-5">
            <div className="h-2 rounded-full bg-ink-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-gold-400 to-gold-600 transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-ink-400 text-center">Uploading photo {Math.ceil((uploadProgress / 100) * photos.length)} of {photos.length}…</p>
          </div>
        )}

        {save.status === 'done' && (
          <div className="mt-5 flex items-center gap-2 p-4 rounded-xl bg-teal-500/10 border border-teal-500/25 text-sm text-teal-accent">
            <CheckCircle2 className="w-4 h-4" /> {save.message}
          </div>
        )}
        {save.status === 'error' && (
          <div className="mt-5 flex items-center gap-2 p-4 rounded-xl bg-red-500/10 border border-red-500/25 text-sm text-red-300">
            <AlertCircle className="w-4 h-4" /> {save.message}
          </div>
        )}
      </main>
      <MobileNav />
    </div>
  );
}

export default function CreateProjectPage() {
  return (
    <ProtectedRoute>
      <CreateProjectInner />
    </ProtectedRoute>
  );
}
