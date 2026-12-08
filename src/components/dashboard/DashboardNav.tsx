import type { ReactNode } from 'react';
import { LayoutDashboard, FolderPlus, Film, Settings, LogOut, Clapperboard } from 'lucide-react';
import { navigate } from '@/lib/router';
import { useAuth } from '@/context/AuthContext';
import { Logo } from '@/components/landing/Shared';

export function DashboardNav({ active }: { active: string }) {
  const { signOut, user } = useAuth();

  const items = [
    { id: 'home', label: 'Dashboard', icon: LayoutDashboard, path: '/dashboard' },
    { id: 'create', label: 'Generate a Shorts Video', icon: FolderPlus, path: '/create' },
    { id: 'videos', label: 'My Videos', icon: Film, path: '/videos' },
    { id: 'profile', label: 'Profile Settings', icon: Settings, path: '/profile' },
  ];

  const handleNav = (path: string) => navigate(path);

  return (
    <aside className="hidden lg:flex flex-col w-64 shrink-0 h-screen sticky top-0 border-r border-white/5 bg-ink-900/60 p-6">
      <Logo onClick={() => navigate('/dashboard')} />
      <nav className="mt-10 flex-1 space-y-1.5">
        {items.map((it) => (
          <button
            key={it.id}
            onClick={() => handleNav(it.path)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm transition-colors ${
              active === it.id
                ? 'bg-gold-500/10 text-gold-300 border border-gold-500/25'
                : 'text-ink-300 hover:text-white hover:bg-white/5 border border-transparent'
            }`}
          >
            <it.icon className="w-4.5 h-4.5 w-[18px] h-[18px]" />
            {it.label}
          </button>
        ))}
      </nav>
      <div className="border-t border-white/5 pt-4">
        <p className="px-4 text-xs text-ink-500 truncate mb-3">{user?.email}</p>
        <button
          onClick={() => void signOut()}
          className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm text-ink-300 hover:text-white hover:bg-white/5 transition-colors"
        >
          <LogOut className="w-[18px] h-[18px]" /> Log Out
        </button>
      </div>
    </aside>
  );
}

export function DashboardHeader({ title, sub, action }: { title: string; sub: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-10">
      <div>
        <h1 className="text-2xl sm:text-3xl text-white">{title}</h1>
        <p className="mt-1.5 text-sm text-ink-400">{sub}</p>
      </div>
      {action}
    </div>
  );
}

export function MobileNav() {
  return (
    <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 glass border-t border-white/5 px-2 py-2 flex justify-around">
      {[
        { icon: LayoutDashboard, label: 'Home', go: () => navigate('/dashboard') },
        { icon: Clapperboard, label: 'Generate', go: () => navigate('/create'), primary: true },
        { icon: Film, label: 'Videos', go: () => navigate('/videos') },
        { icon: Settings, label: 'Profile', go: () => navigate('/profile') },
      ].map((it) => (
        <button
          key={it.label}
          onClick={it.go}
          className={`flex flex-col items-center gap-1 px-4 py-2 rounded-xl text-[11px] ${
            it.primary ? 'text-gold-400' : 'text-ink-400'
          }`}
        >
          <it.icon className="w-5 h-5" />
          {it.label}
        </button>
      ))}
    </div>
  );
}
