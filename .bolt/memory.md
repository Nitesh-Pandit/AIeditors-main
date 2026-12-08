# Project memory

## Product intent & audience

- **FRAME AI** — transforms user photos (5–15) into cinematic, music-synced vertical social media reels automatically.
- Audience: beginners + content creators; simple but powerful.
- Tagline: "Your Photos. Your Music. Your Story."
- V1 scope: photo-based reel creation; video generation now partially live via browser-native rendering.

## Brand personality & voice

- Premium, modern, cinematic — not a generic AI dashboard.
- Headline: "Turn Your Photos Into Cinematic Stories."

## Visual design & UX direction

- Dark interface with gold accent color (FRAME AI identity).
- Gradients, subtle animations, clean spacing, strong hierarchy; mobile-first, mobile bottom nav on dashboard.
- Pure-CSS animated hero mockup instead of stock imagery.
- Touch-friendly photo controls: always visible on mobile, hover-revealed on desktop; drag-and-drop reordering with gold drop target + arrow-button fallback.
- Journey: Landing → Auth → Dashboard → Create Project → Upload → Music Selection → Generate (Phase 3).
- Feedback conventions: success/error banners, spinners, specific failure messages, confirmation dialogs before destructive actions; loading/empty/guard states throughout.

## Decisions, constraints & rationale

- Stack: React + TypeScript + Tailwind + Lucide React (vite-react); `@/` path alias; no extra UI/icon packages.
- Backend: Supabase (Auth, DB, Storage); private per-user buckets (`project-photos`, `project-audio`, plus a new owner-scoped bucket for generated videos); signed URLs; RLS-secured.
- DB: projects + photos tables + music catalog table (empty); DB migration added video storage columns on projects (URL linked to same project; regeneration replaces old file).
- Auth: email flows, protected routes — working and tested; do not modify.
- Uploads: photos JPG/PNG/WEBP ≤10MB, 5–15; music MP3/WAV/M4A ≤20MB; **50-second music limit preserved**.
- Music lifecycle: optional per project; "Choose Music" when empty, dedicated "Change Music" button (visible whenever music is saved, next to Generate) opens existing selector; saving replaces in place (old file deleted, no duplicate projects, photos untouched); cancel/no selection keeps original; playback via single shared audio element, signed URLs, no autoplay, stops on nav/unmount.
- **Phase 3 implemented (browser-native, no external APIs):** real music analysis via Web Audio API (onset/beat detection, BPM from inter-onset intervals, energy sections, bass-band downbeats); real photo pixel analysis (brightness/saturation/detail) drives grading and motion; automatic beat-snapped timeline with transitions (crossfade/whip/flash) on section changes, Ken Burns zooms/pans, vignette grade scaled to music energy; canvas 1080×1920 @30fps captured via MediaRecorder with music mixed in — live render, tab must stay open, real progress.
- Generation UX: preview player + Download on generation page and project detail modal; failures show real error with Try Again; no simulated progress/success.
- Guard: Generate requires both saved photos and saved music; music library–based generation blocked until catalog filled.
- Fix-only workflow constraint; Phases 4 (AI analysis of stills for storytelling, manual editing) remain deferred.

## Open questions & assumptions

- Licensed music catalog still unconfigured — sole blocker for Music Library tab; uploaded-music generation fully works today.
- Manual browser testing outstanding: Change Music visibility/persistence, cancel-keeps-original, end-to-end render, preview, download (logic verified via code + passing build only).
- Browser codec variance: Chrome/Edge best; Safari may only support WebM or fail recording — real error shown, not fake success.
- Live rendering is realtime (render time ≈ video duration); no server-side/faster render path yet.
- Beat detection is Web Audio-based (not Python librosa); no server architecture needed currently — may change if quality insufficient.