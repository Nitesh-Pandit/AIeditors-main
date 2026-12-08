// Real video renderer: draws photo sequences onto a 9:16 canvas driven by
// requestAnimationFrame synced to the audio clock, applies Ken Burns /
// pan / zoom / cinematic effects per beat-scheduled segment, mixes the music
// via Web Audio destination capture, and encodes with MediaRecorder.
// Nothing here is simulated — failures propagate as real errors.

import type { MusicAnalysis } from './audioAnalysis';
import type { PhotoAnalysis } from './photoAnalysis';

export type RenderFilter = 'original' | 'cinematic' | 'dark' | 'navy' | 'white' | 'warm';
export type RenderTransition = 'auto' | 'crossfade' | 'whip' | 'flash';
export type SubtitleAnimation = 'fade' | 'pop' | 'slide';

export interface RenderEditOptions {
  brightness: number;
  contrast: number;
  saturation: number;
  exposure: number;
  filter: RenderFilter;
  transition: RenderTransition;
  durationScale: number;
  zoom: number;
  motion: 'auto' | 'zoom-in' | 'zoom-out' | 'pan-left' | 'pan-right' | 'push';
  subtitleText: string;
  subtitleFont: string;
  subtitleColor: string;
  subtitleSize: number;
  subtitleAnimation: SubtitleAnimation;
  emoji: string;
  emojiPosition: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
}

export interface RenderClip {
  image: HTMLImageElement;
  analysis: PhotoAnalysis;
}

export interface RenderOptions {
  clips: RenderClip[];
  music: MusicAnalysis;
  audioBuffer: AudioBuffer;
  width: number; // 1080
  height: number; // 1920
  fps: number;
  edits?: Partial<RenderEditOptions>;
  onProgress: (pct: number, stage: string) => void;
}

export interface RenderResult {
  blob: Blob;
  durationSeconds: number;
}

interface Section {
  clipIndex: number;
  start: number; // seconds in the audio timeline
  end: number;
  effect: 'zoom-in' | 'zoom-out' | 'pan-left' | 'pan-right' | 'push';
  intensity: number; // 0..1 — driven by segment energy
}

interface Transition {
  at: number; // seconds
  type: 'crossfade' | 'whip' | 'flash';
  duration: number;
}

const TRANSITION_DURATION = 0.45;

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

// Build sections snapped to detected beats and transitions snapped to section
// boundaries, driven by real energy data from the audio analysis.
export function planTimeline(music: MusicAnalysis, clipCount: number, durationSeconds: number): {
  sections: Section[];
  transitions: Transition[];
} {
  const beats = music.beats;
  const segs = music.segments;
  const sections: Section[] = [];
  const transitions: Transition[] = [];

  if (beats.length < 4 || segs.length === 0) {
    // Degenerate audio (e.g. silence) — even division, still real analysis output.
    const per = durationSeconds / clipCount;
    for (let i = 0; i < clipCount; i++) {
      sections.push({
        clipIndex: i,
        start: i * per,
        end: (i + 1) * per,
        effect: (['zoom-in', 'pan-right', 'zoom-out', 'pan-left'] as const)[i % 4],
        intensity: 0.5,
      });
    }
    return { sections, transitions };
  }

  // Total music duration bounded by min(music.duration, last beat + tail).
  const total = Math.min(durationSeconds, music.duration);
  const perSection = total / clipCount;

  const effects: Section['effect'][] = ['zoom-in', 'pan-right', 'zoom-out', 'pan-left', 'push'];
  for (let i = 0; i < clipCount; i++) {
    const idealStart = i * perSection;
    const idealEnd = (i + 1) * perSection;
    // Snap start to the nearest detected beat.
    const start = beats.reduce((best, b) => (Math.abs(b - idealStart) < Math.abs(best - idealStart) ? b : best), beats[0]);
    const end = i === clipCount - 1
      ? total
      : beats.reduce((best, b) => (Math.abs(b - idealEnd) < Math.abs(best - idealEnd) ? b : best), beats[beats.length - 1]);
    const seg = segs.find((s) => start >= s.start && start < s.end) ?? segs[segs.length - 1];
    sections.push({
      clipIndex: i,
      start: Math.min(start, total),
      end: Math.max(start + 0.5, end),
      effect: effects[i % effects.length],
      intensity: clamp01(seg.energy),
    });
    // Put a transition at each detected section boundary that falls inside this clip's span.
    for (const s of segs) {
      if (s.start > start + 0.3 && s.start < end - 0.3) {
        transitions.push({
          at: s.start,
          type: s.energy > 0.75 ? 'flash' : s.energy > 0.45 ? 'whip' : 'crossfade',
          duration: TRANSITION_DURATION,
        });
      }
    }
  }

  return { sections, transitions };
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  W: number,
  H: number,
  zoom: number,
  panX: number,
  panY: number,
) {
  const scale = Math.max(W / img.width, H / img.height) * zoom;
  const w = img.width * scale;
  const h = img.height * scale;
  const x = (W - w) / 2 + panX;
  const y = (H - h) / 2 + panY;
  ctx.drawImage(img, x, y, w, h);
}

function applyGrade(ctx: CanvasRenderingContext2D, W: number, H: number, analysis: PhotoAnalysis, intensity: number) {
  // Cinematic grade: subtle vignette + contrast via overlay, scaled by section energy.
  const vignette = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.75);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, `rgba(0,0,0,${0.25 + 0.2 * intensity})`);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);

  if (analysis.brightness < 0.35) {
    ctx.fillStyle = `rgba(255,255,255,${0.05 * intensity})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (analysis.saturation > 0.6) {
    ctx.fillStyle = `rgba(20,10,60,${0.08 * intensity})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function applyEditGrade(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  analysis: PhotoAnalysis,
  edits: RenderEditOptions,
) {
  ctx.save();
  ctx.filter = `brightness(${edits.brightness * edits.exposure}) contrast(${edits.contrast}) saturate(${edits.saturation})`;
  ctx.restore();

  const overlay: Record<RenderFilter, string | null> = {
    original: null,
    cinematic: 'rgba(232,172,84,0.10)',
    dark: 'rgba(5,8,18,0.28)',
    navy: 'rgba(10,38,82,0.24)',
    white: 'rgba(255,248,230,0.18)',
    warm: 'rgba(180,92,35,0.16)',
  };
  if (overlay[edits.filter]) {
    ctx.fillStyle = overlay[edits.filter]!;
    ctx.fillRect(0, 0, W, H);
  }

  const vignette = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.78);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, `rgba(0,0,0,${0.18 + analysis.brightness * 0.12})`);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
}

function drawSubtitle(ctx: CanvasRenderingContext2D, W: number, H: number, edits: RenderEditOptions, local: number) {
  if (!edits.subtitleText.trim()) return;
  let alpha = 1;
  let offsetY = 0;
  let scale = 1;
  if (edits.subtitleAnimation === 'fade') alpha = Math.min(1, local * 5);
  if (edits.subtitleAnimation === 'slide') offsetY = (1 - Math.min(1, local * 5)) * 60;
  if (edits.subtitleAnimation === 'pop') scale = 0.85 + Math.min(0.15, local * 0.75);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  let fontSize = Math.min(96, Math.max(28, edits.subtitleSize)) * scale;
  const maxWidth = W * 0.86;
  ctx.font = `700 ${fontSize}px ${edits.subtitleFont}`;
  let lines = wrapSubtitleLines(ctx, edits.subtitleText.trim(), maxWidth);
  let lineHeight = fontSize * 1.25;
  while (lines.length * lineHeight > H * 0.18 && fontSize > 28) {
    fontSize -= 2;
    ctx.font = `700 ${fontSize}px ${edits.subtitleFont}`;
    lines = wrapSubtitleLines(ctx, edits.subtitleText.trim(), maxWidth);
    lineHeight = fontSize * 1.25;
  }

  const y = H * 0.82 + offsetY - ((lines.length - 1) * lineHeight) / 2;
  for (let i = 0; i < lines.length; i++) {
    ctx.strokeStyle = 'rgba(0,0,0,0.82)';
    ctx.lineWidth = Math.max(8, fontSize * 0.14);
    ctx.strokeText(lines[i], W / 2, y + i * lineHeight);
    ctx.fillStyle = edits.subtitleColor;
    ctx.fillText(lines[i], W / 2, y + i * lineHeight);
  }
  ctx.restore();
}

function drawEmoji(ctx: CanvasRenderingContext2D, W: number, H: number, edits: RenderEditOptions, t: number) {
  if (!edits.emoji) return;
  const positions = {
    'top-left': [W * 0.12, H * 0.13],
    'top-right': [W * 0.88, H * 0.13],
    'bottom-left': [W * 0.12, H * 0.72],
    'bottom-right': [W * 0.88, H * 0.72],
  } as const;
  const [x, y] = positions[edits.emojiPosition];
  const emojiText = Array.from(edits.emoji).slice(0, 3).join('');
  ctx.save();
  ctx.translate(x, y);
  ctx.font = '108px "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  const measuredWidth = ctx.measureText(emojiText).width;
  const scale = Math.min(1, (W * 0.22) / Math.max(1, measuredWidth));
  const bounce = 1 + Math.sin(t * 4) * 0.035;
  ctx.scale(bounce * scale, bounce * scale);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emojiText, 0, 0);
  ctx.restore();
}

export async function renderVideo(opts: RenderOptions): Promise<RenderResult> {
  const { clips, music, audioBuffer, width: W, height: H, fps, onProgress } = opts;
  if (clips.length === 0) throw new Error('No photos to render.');

  const edits: RenderEditOptions = {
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
    subtitleFont: 'Inter, Arial, sans-serif',
    subtitleColor: '#FFFFFF',
    subtitleSize: 58,
    subtitleAnimation: 'pop',
    emoji: '',
    emojiPosition: 'top-right',
    ...opts.edits,
  };

  onProgress(2, 'Analyzing music');
  const duration = Math.min(music.duration, audioBuffer.duration) * (edits.durationScale > 0 ? Math.min(1.5, Math.max(0.5, edits.durationScale)) : 1);
  const timelineDuration = Math.min(duration, music.duration, audioBuffer.duration);
  const { sections, transitions } = planTimeline(music, clips.length, timelineDuration);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas rendering is not available in this browser.');

  const stream = canvas.captureStream(fps);
  const AC: typeof AudioContext =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AC();

  try {
    onProgress(6, 'Preparing audio');
    const source = audioCtx.createBufferSource();
    source.buffer = audioBuffer;
    const destNode = audioCtx.createMediaStreamDestination();
    source.connect(destNode);
    // Also route to speakers? No — silent rendering; keep monitoring off.
    const mixed = new MediaStream([...stream.getVideoTracks(), ...destNode.stream.getAudioTracks()]);

    const mimeCandidates = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m));
    if (!mimeType) throw new Error('This browser cannot record video. Please try Chrome or Edge.');

    const recorder = new MediaRecorder(mixed, { mimeType, videoBitsPerSecond: 8_000_000 });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    const done = new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      recorder.onerror = () => reject(new Error('Recording failed while encoding the video.'));
    });

    // Draw first frame before starting so capture has content.
    const first = clips[sections[0]?.clipIndex ?? 0];
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    drawContain(ctx, first.image, W, H, 1.02 * edits.zoom, 0, 0, true, edits);

    recorder.start(250);
    source.start();
    const t0 = audioCtx.currentTime;
    const totalFrames = Math.ceil(timelineDuration * fps);

    for (let frame = 0; frame < totalFrames && !cancelled; frame++) {
      const t = audioCtx.currentTime - t0;
      if (t >= timelineDuration) break;
      const sec = sections.find((s) => t >= s.start && t < s.end) ?? sections[sections.length - 1];
      const clip = clips[sec.clipIndex];
      const local = clamp01((t - sec.start) / (sec.end - sec.start));

      let zoom = 1.02 * edits.zoom;
      let panX = 0;
      let panY = 0;
      const amt = 0.08 + 0.1 * sec.intensity;
      const selectedMotion = edits.motion === 'auto' ? sec.effect : edits.motion;
      switch (selectedMotion) {
        case 'zoom-in': zoom = 1.02 * edits.zoom + amt * local * edits.zoom; break;
        case 'zoom-out': zoom = 1.02 * edits.zoom + amt * (1 - local) * edits.zoom; break;
        case 'pan-left': zoom = 1.05 * edits.zoom + amt * 0.5; panX = (local - 0.5) * W * 0.06 * (0.5 + sec.intensity); break;
        case 'pan-right': zoom = 1.05 * edits.zoom + amt * 0.5; panX = (0.5 - local) * W * 0.06 * (0.5 + sec.intensity); break;
        case 'push': zoom = 1.02 * edits.zoom + amt * local * edits.zoom; panY = (local - 0.5) * H * 0.03 * (0.5 + sec.intensity); break;
      }

      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      drawContain(ctx, clip.image, W, H, zoom, panX, panY, true, edits);
      applyEditGrade(ctx, W, H, clip.analysis, edits);

      const activeTrans = transitions.find((tr) => t >= tr.at - tr.duration && t <= tr.at);
      if (activeTrans) {
        const p = clamp01((t - (activeTrans.at - activeTrans.duration)) / activeTrans.duration);
        const transitionType = edits.transition === 'auto' ? activeTrans.type : edits.transition;
        if (transitionType === 'crossfade') {
          const prev = clips[sections[Math.max(0, sections.indexOf(sec) - 1)]?.clipIndex ?? 0];
          ctx.save();
          ctx.globalAlpha = 1 - p;
          drawContain(ctx, prev.image, W, H, zoom * 1.02, panX, panY, false, edits);
          ctx.restore();
        } else if (transitionType === 'whip') {
          const blur = (1 - Math.abs(p - 0.5) * 2) * 18;
          ctx.fillStyle = `rgba(255,255,255,${0.10 * (1 - Math.abs(p - 0.5) * 2)})`;
          ctx.fillRect(0, 0, W, H);
          ctx.filter = `blur(${blur}px)`;
          ctx.filter = 'none';
        } else if (transitionType === 'flash') {
          ctx.fillStyle = `rgba(255,255,255,${0.55 * (1 - Math.abs(p - 0.5) * 2)})`;
          ctx.fillRect(0, 0, W, H);
        }
      }

      drawEmoji(ctx, W, H, edits, t);
      drawSubtitle(ctx, W, H, edits, local);

      onProgress(10 + Math.round((frame / totalFrames) * 80), 'Rendering video');
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
    }

    if (cancelled) {
      try {
        source.stop();
        recorder.stop();
      } catch {
        /* already stopped */
      }
      throw new Error('Rendering was cancelled.');
    }

    onProgress(92, 'Finalizing audio');
    try {
      source.stop();
    } catch {
      /* already ended */
    }
    recorder.stop();
    const blob = await done;
    onProgress(96, 'Encoding complete');
    return { blob, durationSeconds: duration };
  } finally {
    void audioCtx.close();
  }
}

// Cancellation flag lives at module scope; a new render resets it.
let cancelled = false;
export function cancelRender() {
  cancelled = true;
}
export function resetRender() {
  cancelled = false;
}

function drawContain(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  W: number,
  H: number,
  zoom: number,
  panX: number,
  panY: number,
  blurBackground = true,
  edits?: RenderEditOptions,
) {
  if (blurBackground) {
    ctx.save();
    ctx.filter = 'blur(34px) brightness(0.42)';
    const coverScale = Math.max(W / img.width, H / img.height);
    const coverW = img.width * coverScale;
    const coverH = img.height * coverScale;
    ctx.drawImage(img, (W - coverW) / 2, (H - coverH) / 2, coverW, coverH);
    ctx.restore();
  }

  const fitScale = Math.min(W / img.width, H / img.height) * zoom;
  const w = img.width * fitScale;
  const h = img.height * fitScale;
  ctx.save();
  if (edits) ctx.filter = `brightness(${edits.brightness * edits.exposure}) contrast(${edits.contrast}) saturate(${edits.saturation})`;
  ctx.drawImage(img, (W - w) / 2 + panX, (H - h) / 2 + panY, w, h);
  ctx.restore();
}

function wrapSubtitleLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.replace(/\r/g, '').split('\n');
  const lines: string[] = [];
  for (const paragraph of paragraphs) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        line = candidate;
      } else {
        if (line) lines.push(line);
        if (ctx.measureText(word).width <= maxWidth) {
          line = word;
        } else {
          let fragment = '';
          for (const char of Array.from(word)) {
            const next = fragment + char;
            if (ctx.measureText(next).width <= maxWidth) fragment = next;
            else {
              if (fragment) lines.push(fragment);
              fragment = char;
            }
          }
          line = fragment;
        }
      }
      if (lines.length >= 6) break;
    }
    if (line && lines.length < 6) lines.push(line);
    if (lines.length >= 6) break;
  }
  return lines.slice(0, 6);
}
