import { useEffect, useState } from 'react';
import { Clapperboard, Wand2, Music4, Sparkles, Menu, X, Film } from 'lucide-react';
import { navigate } from '@/lib/router';
import { useAuth } from '@/context/AuthContext';

export function Logo({ onClick }: { onClick?: () => void }) {
  return (
    <button onClick={onClick} className="flex items-center gap-2.5 group">
      <span className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-gold-400 to-gold-600 glow-gold transition-transform group-hover:scale-105">
        <Clapperboard className="w-5 h-5 text-ink-950" strokeWidth={2.2} />
      </span>
      <span className="font-display text-xl font-semibold tracking-wide text-white">
        FRAME<span className="text-gradient-gold"> AI</span>
      </span>
    </button>
  );
}

export function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { session } = useAuth();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const links = [
    { label: 'How It Works', href: '#how-it-works' },
    { label: 'Features', href: '#features' },
    { label: 'Styles', href: '#styles' },
    { label: 'FAQ', href: '#faq' },
  ];

  const go = (hash: string) => {
    setOpen(false);
    navigate('/');
    requestAnimationFrame(() => {
      document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' });
    });
  };

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
        scrolled ? 'glass py-3' : 'bg-transparent py-5'
      }`}
    >
      <nav className="max-w-7xl mx-auto px-6 flex items-center justify-between">
        <Logo onClick={() => { setOpen(false); navigate('/'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
        <div className="hidden md:flex items-center gap-8">
          {links.map((l) => (
            <button
              key={l.href}
              onClick={() => go(l.href)}
              className="text-sm text-ink-200 hover:text-white transition-colors"
            >
              {l.label}
            </button>
          ))}
        </div>
        <div className="hidden md:flex items-center gap-3">
          {session ? (
            <button
              onClick={() => navigate('/dashboard')}
              className="px-5 py-2.5 rounded-full bg-gradient-to-r from-gold-400 to-gold-600 text-ink-950 font-semibold text-sm hover:opacity-90 transition-opacity"
            >
              Open Dashboard
            </button>
          ) : (
            <>
              <button
                onClick={() => navigate('/signin')}
                className="px-5 py-2.5 rounded-full text-sm text-ink-100 hover:text-white hover:bg-white/5 transition-colors"
              >
                Sign In
              </button>
              <button
                onClick={() => navigate('/signup')}
                className="px-5 py-2.5 rounded-full bg-gradient-to-r from-gold-400 to-gold-600 text-ink-950 font-semibold text-sm hover:opacity-90 transition-opacity glow-gold"
              >
                Get Started
              </button>
            </>
          )}
        </div>
        <button
          className="md:hidden text-ink-100"
          onClick={() => setOpen(!open)}
          aria-label="Toggle menu"
        >
          {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </nav>
      {open && (
        <div className="md:hidden glass mt-2 mx-4 rounded-2xl p-5 flex flex-col gap-4 animate-fade-up">
          {links.map((l) => (
            <button key={l.href} onClick={() => go(l.href)} className="text-left text-ink-200 hover:text-white">
              {l.label}
            </button>
          ))}
          <button
            onClick={() => { setOpen(false); navigate(session ? '/dashboard' : '/signup'); }}
            className="mt-2 px-5 py-3 rounded-xl bg-gradient-to-r from-gold-400 to-gold-600 text-ink-950 font-semibold"
          >
            {session ? 'Open Dashboard' : 'Get Started'}
          </button>
        </div>
      )}
    </header>
  );
}

const STYLES = [
  { name: 'Cinematic Pro', desc: 'Deep tones, film grain, dramatic motion.', gradient: 'from-amber-900/60 via-ink-800 to-ink-900' },
  { name: 'Smooth & Elegant', desc: 'Slow fades, buttery pacing.', gradient: 'from-stone-700/60 via-ink-800 to-ink-900' },
  { name: 'Travel Vibes', desc: 'Bright, punchy, wanderlust energy.', gradient: 'from-teal-900/60 via-ink-800 to-ink-900' },
  { name: 'Romantic Moments', desc: 'Soft glow, warm pastel wash.', gradient: 'from-rose-900/50 via-ink-800 to-ink-900' },
  { name: 'Energetic Beats', desc: 'Fast cuts, synced to every drop.', gradient: 'from-orange-900/60 via-ink-800 to-ink-900' },
  { name: 'Minimal Aesthetic', desc: 'Clean frames, generous silence.', gradient: 'from-slate-800/60 via-ink-800 to-ink-900' },
];

const FAQS = [
  {
    q: 'Do I need any editing experience?',
    a: 'None at all. Upload your photos, pick a style and a track — FRAME AI handles sequencing, transitions, motion and pacing automatically. You can fine-tune afterwards if you want.',
  },
  {
    q: 'What kind of music can I use?',
    a: 'Choose from curated, properly licensed tracks organized by mood, or upload your own song if you have the rights to use it.',
  },
  {
    q: 'What format is the final video?',
    a: 'A vertical 9:16 MP4, ready for Instagram Reels, TikTok and YouTube Shorts, with 1080p export (and 4K where supported).',
  },
  {
    q: 'How many photos can I use?',
    a: 'Between 5 and 15 photos per reel — enough for a complete story, short enough to keep viewers watching.',
  },
  {
    q: 'Does the AI really understand my photos?',
    a: 'It analyzes visual mood, scene type and dominant colors to recommend styles and music. The recommendations are smart starting points — you can always override them.',
  },
];

const EXAMPLES = [
  { label: 'Before', style: 'Raw photo — flat, static, unstitched.', filter: 'grayscale(0.4) brightness(0.8)', kb: 'kenburns 12s' },
  { label: 'After', style: 'FRAME AI — graded, in motion, on beat.', filter: 'contrast(1.1) saturate(1.2)', kb: 'kenburns 7s' },
];

export function PhonePreview() {
  const [slide, setSlide] = useState(0);
  const slides = [
    { icon: Film, label: 'Scene detected', value: 'Golden hour / outdoor', tint: 'from-amber-500/20 to-transparent' },
    { icon: Wand2, label: 'Style applied', value: 'Cinematic Pro', tint: 'from-gold-500/20 to-transparent' },
    { icon: Music4, label: 'Beat synced', value: '128 BPM — transitions locked', tint: 'from-teal-500/20 to-transparent' },
    { icon: Sparkles, label: 'Reel ready', value: '9:16 — 1080p — 24s', tint: 'from-rose-500/20 to-transparent' },
  ];

  useEffect(() => {
    const t = setInterval(() => setSlide((s) => (s + 1) % slides.length), 2600);
    return () => clearInterval(t);
  }, []);

  const active = slides[slide];

  return (
    <div className="relative w-[280px] sm:w-[300px] animate-float">
      <div className="relative rounded-[2.5rem] border border-white/10 bg-ink-900 p-3 shadow-2xl shadow-black/60">
        <div className="relative aspect-[9/16] rounded-[2rem] overflow-hidden bg-gradient-to-br from-ink-700 via-ink-800 to-ink-900">
          <div className={`absolute inset-0 bg-gradient-to-b ${active.tint} transition-opacity duration-700`} />
          <div className="absolute inset-0 opacity-30 bg-[radial-gradient(circle_at_30%_20%,rgba(241,181,92,0.35),transparent_50%)]" />
          <div className="absolute top-4 left-1/2 -translate-x-1/2 w-20 h-1.5 rounded-full bg-white/20" />
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
            <active.icon className="w-12 h-12 text-gold-400" strokeWidth={1.5} />
            <p className="text-xs uppercase tracking-[0.2em] text-ink-300">{active.label}</p>
            <p className="font-display text-lg text-white">{active.value}</p>
          </div>
          <div className="absolute bottom-5 inset-x-5">
            <div className="flex gap-1.5 mb-3 justify-center">
              {slides.map((_, i) => (
                <span key={i} className={`h-1 rounded-full transition-all duration-500 ${i === slide ? 'w-6 bg-gold-400' : 'w-1.5 bg-white/25'}`} />
              ))}
            </div>
            <div className="flex items-end gap-[3px] h-8 justify-center">
              {Array.from({ length: 24 }).map((_, i) => (
                <span
                  key={i}
                  className="w-1 rounded-full bg-gold-400/70"
                  style={{
                    height: `${25 + Math.abs(Math.sin((i + slide * 3) * 0.9)) * 75}%`,
                    transition: 'height 500ms ease',
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="absolute -inset-6 -z-10 rounded-[3rem] bg-gold-500/10 blur-3xl" />
    </div>
  );
}

export function StyleGallery() {
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
      {STYLES.map((s, i) => (
        <div
          key={s.name}
          className="group relative rounded-2xl border border-white/5 overflow-hidden hover:border-gold-500/40 transition-colors"
          style={{ animationDelay: `${i * 80}ms` }}
        >
          <div className={`h-44 bg-gradient-to-br ${s.gradient} relative`}>
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_30%,rgba(255,255,255,0.08),transparent_55%)]" />
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="font-display text-2xl text-white/85 group-hover:scale-110 transition-transform duration-500">{s.name}</span>
            </div>
          </div>
          <div className="p-4 bg-ink-800/80">
            <p className="text-sm text-ink-300">{s.desc}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export function FAQ() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  return (
    <div className="max-w-3xl mx-auto divide-y divide-white/5 rounded-2xl border border-white/5 bg-ink-800/50">
      {FAQS.map((f, i) => (
        <div key={i}>
          <button
            className="w-full flex items-center justify-between px-6 py-5 text-left"
            onClick={() => setOpenIdx(openIdx === i ? null : i)}
          >
            <span className="font-medium text-white pr-4">{f.q}</span>
            <span className={`text-gold-400 transition-transform duration-300 ${openIdx === i ? 'rotate-45' : ''}`}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M8 1v14M1 8h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </span>
          </button>
          {openIdx === i && (
            <p className="px-6 pb-5 -mt-1 text-sm text-ink-300 leading-relaxed animate-fade-up">{f.a}</p>
          )}
        </div>
      ))}
    </div>
  );
}

export function HowItWorks() {
  const steps = [
    { n: '01', title: 'Upload Your Photos', desc: 'Drop in 5–15 of your favorite shots — portraits, travel, celebrations.' },
    { n: '02', title: 'AI Analyzes & Scores', desc: 'FRAME AI reads mood, scene and color, then suggests styles and music that fit.' },
    { n: '03', title: 'Pick Your Track', desc: 'Accept the recommendation or upload your own song. Preview before you commit.' },
    { n: '04', title: 'Generate Your Reel', desc: 'Photos are cut to the beat, given cinematic motion, graded and exported.' },
  ];
  return (
    <div className="grid md:grid-cols-4 gap-6">
      {steps.map((s, i) => (
        <div key={s.n} className="relative rounded-2xl border border-white/5 bg-ink-800/60 p-6 hover:border-gold-500/30 transition-colors group">
          <span className="font-display text-4xl text-gold-500/40 group-hover:text-gold-400/70 transition-colors">{s.n}</span>
          <h3 className="mt-3 text-lg text-white">{s.title}</h3>
          <p className="mt-2 text-sm text-ink-300 leading-relaxed">{s.desc}</p>
          {i < steps.length - 1 && (
            <span className="hidden md:block absolute top-10 -right-3 text-gold-500/40">→</span>
          )}
        </div>
      ))}
    </div>
  );
}
