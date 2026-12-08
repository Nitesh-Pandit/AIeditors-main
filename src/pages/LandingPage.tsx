import { Check, Sparkles, Wand2, Music4, Gauge, Layers, Palette, Clock3, Share2 } from 'lucide-react';
import { navigate } from '@/lib/router';
import { Navbar, PhonePreview, HowItWorks, StyleGallery, FAQ } from '@/components/landing/Shared';

const FEATURES = [
  { icon: Sparkles, title: 'AI Photo Analysis', desc: 'Mood, scene type and dominant colors are detected to shape the edit.' },
  { icon: Music4, title: 'Beat-Synced Music', desc: 'Transitions land on detected beats and musical changes — automatically.' },
  { icon: Wand2, title: 'Cinematic Motion', desc: 'Ken Burns drifts, parallax and speed ramps give every frame life.' },
  { icon: Palette, title: 'Style Engine', desc: 'Six signature looks from Cinematic Pro to Minimal Aesthetic.' },
  { icon: Gauge, title: '15 & 30 Second Presets', desc: 'Purpose-built pacing for Reels, TikTok and Shorts.' },
  { icon: Share2, title: 'Export-Ready MP4', desc: 'Vertical 9:16 at 1080p, encoded for social platforms.' },
  { icon: Layers, title: 'Fine Control', desc: 'Reorder, replace, retime and re-style — the AI is a first draft.' },
  { icon: Clock3, title: 'Minutes, Not Hours', desc: 'A professional edit in the time it takes to brew coffee.' },
];

function SectionHeading({ eyebrow, title, sub }: { eyebrow: string; title: string; sub?: string }) {
  return (
    <div className="text-center max-w-2xl mx-auto mb-12">
      <p className="text-xs uppercase tracking-[0.25em] text-gold-400 mb-3">{eyebrow}</p>
      <h2 className="text-3xl md:text-4xl text-white">{title}</h2>
      {sub && <p className="mt-4 text-ink-300 leading-relaxed">{sub}</p>}
    </div>
  );
}

function Footer() {
  return (
    <footer className="border-t border-white/5 py-12">
      <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-6">
        <p className="text-sm text-ink-400">
          FRAME AI — <span className="text-ink-300">Your Photos. Your Music. Your Story.</span>
        </p>
        <div className="flex gap-6 text-sm text-ink-400">
          <button onClick={() => navigate('/')} className="hover:text-white transition-colors">Home</button>
          <button onClick={() => navigate('/signup')} className="hover:text-white transition-colors">Get Started</button>
        </div>
        <p className="text-xs text-ink-500">© {new Date().getFullYear()} FRAME AI. All rights reserved.</p>
      </div>
    </footer>
  );
}

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-ink-950 text-ink-100">
      <Navbar />

      {/* Hero */}
      <section className="relative pt-32 md:pt-40 pb-24 overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-[-20%] left-1/2 -translate-x-1/2 w-[800px] h-[500px] rounded-full bg-gold-600/10 blur-[120px]" />
          <div className="absolute bottom-0 right-0 w-[400px] h-[300px] rounded-full bg-teal-500/5 blur-[100px]" />
        </div>
        <div className="relative max-w-7xl mx-auto px-6 grid lg:grid-cols-2 gap-16 items-center">
          <div className="text-center lg:text-left">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-gold-500/30 bg-gold-500/10 text-gold-300 text-xs tracking-wide mb-7 animate-fade-up">
              <Sparkles className="w-3.5 h-3.5" />
              AI-powered reel editing
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-semibold text-white leading-[1.1] animate-fade-up delay-100">
              Turn Your Photos Into{' '}
              <span className="text-gradient-gold">Cinematic Stories.</span>
            </h1>
            <p className="mt-6 text-lg text-ink-300 leading-relaxed max-w-xl mx-auto lg:mx-0 animate-fade-up delay-200">
              Upload your favorite photos and let AI transform them into stunning,
              music-synchronized reels in seconds.
            </p>
            <div className="mt-9 flex flex-col sm:flex-row gap-4 justify-center lg:justify-start animate-fade-up delay-300">
              <button
                onClick={() => navigate('/signup')}
                className="px-8 py-4 rounded-full bg-gradient-to-r from-gold-400 to-gold-600 text-ink-950 font-semibold hover:opacity-90 transition-opacity glow-gold"
              >
                Get Started
              </button>
              <button
                onClick={() => document.querySelector('#styles')?.scrollIntoView({ behavior: 'smooth' })}
                className="px-8 py-4 rounded-full border border-white/15 text-white hover:bg-white/5 transition-colors"
              >
                Explore Examples
              </button>
            </div>
            <div className="mt-10 flex items-center gap-6 justify-center lg:justify-start text-sm text-ink-400 animate-fade-up delay-500">
              <span className="flex items-center gap-1.5"><Check className="w-4 h-4 text-teal-accent" /> No experience needed</span>
              <span className="flex items-center gap-1.5"><Check className="w-4 h-4 text-teal-accent" /> 1080p MP4 export</span>
            </div>
          </div>
          <div className="flex justify-center lg:justify-end animate-fade-up delay-300">
            <PhonePreview />
          </div>
        </div>
      </section>

      {/* Before / After */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-6">
          <SectionHeading
            eyebrow="Before & After"
            title="The same photo. A different story."
            sub="FRAME AI grades, moves and times every frame — here is the difference."
          />
          <div className="grid sm:grid-cols-2 gap-6 max-w-4xl mx-auto">
            {[
              { label: 'Before', filter: 'grayscale(0.5) brightness(0.7) contrast(0.9)', duration: '16s ease-in-out', scale: 'scale-100' },
              { label: 'After', filter: 'saturate(1.25) contrast(1.12) brightness(1.05) hue-rotate(-8deg)', duration: '9s ease-in-out', scale: '' },
            ].map((v) => (
              <div key={v.label} className="rounded-2xl overflow-hidden border border-white/5 group">
                <div className="relative aspect-[4/3] bg-gradient-to-br from-ink-600 via-ink-700 to-ink-800 overflow-hidden">
                  <div
                    className="absolute inset-0 bg-gradient-to-tr from-amber-900/50 via-ink-600/40 to-teal-900/40 group-hover:scale-110 transition-transform"
                    style={{ filter: v.filter, animation: `kenburns ${v.duration} infinite` }}
                  />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="font-display text-3xl text-white/70">{v.label}</span>
                  </div>
                </div>
                <p className="p-4 text-sm text-ink-400 bg-ink-800/70">
                  {v.label === 'Before'
                    ? 'Flat, static, unstitched — the camera roll version.'
                    : 'Graded, in motion, cut to the beat — the FRAME AI version.'}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="py-20 scroll-mt-20">
        <div className="max-w-7xl mx-auto px-6">
          <SectionHeading eyebrow="How It Works" title="Four steps to a scroll-stopping reel." />
          <HowItWorks />
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20 scroll-mt-20">
        <div className="max-w-7xl mx-auto px-6">
          <SectionHeading
            eyebrow="AI Editing Features"
            title="Editing intelligence, not templates."
            sub="Every reel is composed from analysis of your actual photos and music."
          />
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-2xl border border-white/5 bg-ink-800/50 p-6 hover:border-gold-500/30 hover:-translate-y-1 transition-all duration-300">
                <f.icon className="w-7 h-7 text-gold-400" strokeWidth={1.6} />
                <h3 className="mt-4 text-white font-medium">{f.title}</h3>
                <p className="mt-2 text-sm text-ink-300 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Music demo */}
      <section className="py-20">
        <div className="max-w-5xl mx-auto px-6">
          <SectionHeading
            eyebrow="Music Synchronization"
            title="Cuts that land on the beat."
            sub="FRAME AI detects beats and musical changes, then aligns photo transitions to them."
          />
          <div className="rounded-3xl border border-white/5 bg-ink-800/60 p-8 md:p-10">
            <div className="flex items-center justify-between mb-8 text-sm">
              <div>
                <p className="text-white font-medium">Golden Hour Drive</p>
                <p className="text-ink-400 text-xs mt-0.5">Detected: 128 BPM · Cinematic · Beat drops at 0:08</p>
              </div>
              <span className="px-3 py-1 rounded-full bg-teal-500/10 text-teal-accent text-xs">Synced</span>
            </div>
            <div className="relative h-20 flex items-end gap-[3px]">
              {Array.from({ length: 64 }).map((_, i) => {
                const isBeat = i % 8 === 0 || i === 40;
                return (
                  <div key={i} className="flex-1 flex flex-col justify-end h-full">
                    <span
                      className={`w-full rounded-sm ${isBeat ? 'bg-gold-400' : 'bg-ink-500/60'}`}
                      style={{
                        height: `${isBeat ? 70 + Math.abs(Math.sin(i)) * 30 : 18 + Math.abs(Math.sin(i * 1.7)) * 40}%`,
                        animation: `pulse-soft ${2 + (i % 5) * 0.4}s ease-in-out infinite`,
                        animationDelay: `${i * 0.05}s`,
                      }}
                    />
                  </div>
                );
              })}
              {[0, 8, 16, 24, 32, 40, 48, 56].map((b) => (
                <span key={b} className="absolute top-0 bottom-0 border-l border-gold-400/25" style={{ left: `${(b / 64) * 100}%` }}>
                  <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-gold-400" />
                </span>
              ))}
            </div>
            <div className="mt-4 flex justify-between text-xs text-ink-500">
              <span>0:00</span><span>0:08 — photo transition</span><span>0:16 — transition</span><span>0:24</span>
            </div>
          </div>
        </div>
      </section>

      {/* Styles gallery */}
      <section id="styles" className="py-20 scroll-mt-20">
        <div className="max-w-7xl mx-auto px-6">
          <SectionHeading
            eyebrow="Editing Styles Gallery"
            title="Six signature looks."
            sub="Each style carries its own color grade, motion behavior and transition rhythm."
          />
          <StyleGallery />
        </div>
      </section>

      {/* Quality showcase */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="rounded-3xl border border-white/5 bg-gradient-to-br from-ink-800 to-ink-900 p-10 md:p-14 grid md:grid-cols-2 gap-10 items-center">
            <div>
              <p className="text-xs uppercase tracking-[0.25em] text-gold-400 mb-3">Video Quality</p>
              <h2 className="text-3xl text-white">Built for the platforms you post on.</h2>
              <p className="mt-4 text-ink-300 leading-relaxed">
                Every reel renders in vertical 9:16 at 1080p, with optional 4K when your
                project supports it, and encoding tuned for Instagram, TikTok and YouTube Shorts.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {[
                { v: '9:16', l: 'Vertical format' },
                { v: '1080p', l: 'Standard export' },
                { v: '4K', l: 'When supported' },
                { v: '15/50s', l: 'Length presets' },
              ].map((s) => (
                <div key={s.v} className="rounded-2xl border border-white/5 bg-ink-900/70 p-6 text-center">
                  <p className="font-display text-2xl text-gradient-gold">{s.v}</p>
                  <p className="mt-1 text-xs text-ink-400">{s.l}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-20 scroll-mt-20">
        <div className="max-w-7xl mx-auto px-6">
          <SectionHeading eyebrow="FAQ" title="Questions, answered." />
          <FAQ />
        </div>
      </section>

      {/* CTA */}
      <section className="py-24">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <h2 className="text-3xl md:text-4xl text-white">Your story deserves better than a slideshow.</h2>
          <p className="mt-4 text-ink-300">Create your first reel in the next five minutes.</p>
          <button
            onClick={() => navigate('/signup')}
            className="mt-8 px-10 py-4 rounded-full bg-gradient-to-r from-gold-400 to-gold-600 text-ink-950 font-semibold hover:opacity-90 transition-opacity glow-gold"
          >
            Get Started — It's Free
          </button>
        </div>
      </section>

      <Footer />
    </div>
  );
}
