import { useEffect, useState } from 'react';
import { AlertTriangle, KeyRound, Loader2, LogOut, Settings, UserPlus, UserRound } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { navigate } from '@/lib/router';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { DashboardNav, MobileNav } from '@/components/dashboard/DashboardNav';
import { useAuth } from '@/context/AuthContext';

function ProfileInner() {
  const { user, profile, updateDisplayName, updatePassword, signOut } = useAuth();
  const [name, setName] = useState(profile?.display_name ?? '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => setName(profile?.display_name ?? ''), [profile?.display_name]);

  const saveProfile = async () => {
    setError(null);
    const result = await updateDisplayName(name.trim());
    if (result.error) setError(result.error);
    else setStatus('Profile saved.');
  };

  const changePassword = async () => {
    setError(null);
    setStatus(null);
    if (password.length < 6) return setError('Password must be at least 6 characters.');
    if (password !== confirmPassword) return setError('Passwords do not match.');
    const result = await updatePassword(password);
    if (result.error) setError(result.error);
    else {
      setPassword('');
      setConfirmPassword('');
      setStatus('Password updated.');
    }
  };

  const switchAccount = async () => {
    await signOut();
    navigate('/signin');
  };

  const deleteAccount = async () => {
    if (!user || deleteConfirm.trim().toUpperCase() !== 'DELETE') return;
    setDeleting(true);
    setError(null);

    try {
      const [{ data: photoRows }, { data: videoRows }] = await Promise.all([
        supabase.from('photos').select('storage_path').eq('user_id', user.id),
        supabase.from('videos').select('storage_path').eq('user_id', user.id),
      ]);
      const photoPaths = (photoRows ?? []).map((row) => row.storage_path);
      const videoPaths = (videoRows ?? []).map((row) => row.storage_path);

      if (photoPaths.length) await supabase.storage.from('project-photos').remove(photoPaths);
      if (videoPaths.length) await supabase.storage.from('project-videos').remove(videoPaths);

      await supabase.from('projects').delete().eq('user_id', user.id);
      await supabase.from('videos').delete().eq('user_id', user.id);
      await supabase.from('profiles').delete().eq('id', user.id);

      await signOut();
      navigate('/signup');
      setStatus('Application data removed. The authentication administrator must also remove the login account.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Account cleanup failed.');
    } finally {
      setDeleting(false);
      setDeleteOpen(false);
    }
  };

  const inputClass = 'w-full px-4 py-3 rounded-xl bg-ink-900 border border-white/10 text-white';

  return (
    <div className="flex min-h-screen bg-ink-950">
      <DashboardNav active="profile" />
      <main className="flex-1 max-w-4xl px-6 py-10 sm:px-10 pb-28 lg:pb-10">
        <p className="text-xs uppercase tracking-[0.25em] text-gold-400">Account</p>
        <h1 className="flex items-center gap-3 mt-2 text-3xl text-white"><UserRound className="w-7 h-7 text-gold-400" /> Profile Settings</h1>

        {status && <div className="p-4 mt-6 text-sm text-teal-200 border rounded-xl border-teal-500/25 bg-teal-500/10">{status}</div>}
        {error && <div className="p-4 mt-6 text-sm text-red-300 border rounded-xl border-red-500/25 bg-red-500/10">{error}</div>}

        <section className="p-6 mt-8 border rounded-2xl border-white/5 bg-ink-800/60">
          <h2 className="flex items-center gap-2 font-medium text-white"><Settings className="w-4 h-4 text-gold-400" /> Edit Profile</h2>
          <div className="grid gap-4 mt-5 sm:grid-cols-2">
            <label className="text-sm text-ink-300">Display name
              <input value={name} onChange={(e) => setName(e.target.value)} className={`${inputClass} mt-1.5`} />
            </label>
            <label className="text-sm text-ink-300">Email
              <input value={user?.email ?? ''} disabled className={`${inputClass} mt-1.5 text-ink-400`} />
            </label>
          </div>
          <button onClick={() => void saveProfile()} className="mt-5 px-5 py-2.5 rounded-xl bg-gold-500/15 border border-gold-500/30 text-gold-300 text-sm font-semibold">Save Profile</button>
        </section>

        {/* <section className="p-6 mt-5 border rounded-2xl border-white/5 bg-ink-800/60">
          <h2 className="flex items-center gap-2 font-medium text-white"><KeyRound className="w-4 h-4 text-gold-400" /> Account Security</h2>
          <div className="grid gap-4 mt-5 sm:grid-cols-2">
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="New password" className={inputClass} />
            <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirm new password" className={inputClass} />
          </div>
          <button onClick={() => void changePassword()} className="mt-5 px-5 py-2.5 rounded-xl border border-white/10 text-ink-200 text-sm font-medium">Update Password</button>
        </section> */}

        <section className="grid gap-4 mt-5 sm:grid-cols-3">
          {/* <button onClick={() => navigate('/signup')} className="flex items-center justify-center gap-2 p-5 text-sm border rounded-2xl border-white/5 bg-ink-800/60 text-ink-200 hover:border-gold-500/30"><UserPlus className="w-4 h-4 text-gold-400" /> Add Another Account</button> */}
          {/* <button onClick={() => void switchAccount()} className="flex items-center justify-center gap-2 p-5 text-sm border rounded-2xl border-white/5 bg-ink-800/60 text-ink-200 hover:border-gold-500/30"><LogOut className="w-4 h-4 text-gold-400" /> Switch Account</button> */}
          <button onClick={() => void signOut()} className="flex items-center justify-center gap-2 p-5 text-sm border rounded-2xl border-white/5 bg-ink-800/60 text-ink-200 hover:border-red-500/30"><LogOut className="w-4 h-4 text-red-400" /> Logout</button>
        </section>

        <section className="p-6 mt-5 border rounded-2xl border-red-500/20 bg-red-500/5">
          <h2 className="flex items-center gap-2 font-medium text-red-300"><AlertTriangle className="w-4 h-4" /> Delete Account</h2>
          <p className="mt-2 text-sm text-ink-400">Permanently remove your projects, photos and saved videos.</p>
          <button onClick={() => setDeleteOpen(true)} className="mt-4 px-5 py-2.5 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-sm font-semibold">Delete My Account</button>
        </section>
      </main>
      <MobileNav />

      {deleteOpen && <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-950/85">
        <div className="w-full max-w-md p-6 glass rounded-2xl">
          <h3 className="text-lg text-white">Delete account and app data?</h3>
          <p className="mt-2 text-sm text-ink-400">Type DELETE to confirm permanent cleanup.</p>
          <input value={deleteConfirm} onChange={(e) => setDeleteConfirm(e.target.value)} className={`${inputClass} mt-4`} placeholder="DELETE" />
          <div className="flex gap-3 mt-5">
            <button onClick={() => setDeleteOpen(false)} className="flex-1 px-4 py-3 border rounded-xl border-white/10 text-ink-200">Cancel</button>
            <button disabled={deleteConfirm.trim().toUpperCase() !== 'DELETE' || deleting} onClick={() => void deleteAccount()} className="flex items-center justify-center flex-1 gap-2 px-4 py-3 font-semibold text-white bg-red-500 rounded-xl disabled:opacity-50">
              {deleting && <Loader2 className="w-4 h-4 animate-spin" />} Delete
            </button>
          </div>
        </div>
      </div>}
    </div>
  );
}

export default function ProfilePage() {
  return <ProtectedRoute><ProfileInner /></ProtectedRoute>;
}
