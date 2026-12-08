import { useEffect, useState } from 'react';
import { Loader2, Eye, EyeOff, AlertCircle, CheckCircle2, KeyRound } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { navigate } from '@/lib/router';
import { AuthShell, AuthError, useAuthForm } from '@/components/auth/AuthShell';

type Mode = 'checking' | 'form' | 'invalid' | 'success';

interface RecoveryTokens {
  accessToken: string;
  refreshToken: string;
}

// Recovery links arrive as either a query string or a hash fragment after the
// route path: #/reset-password#access_token=…&refresh_token=… or ?token=…
function extractRecoveryTokens(): RecoveryTokens | null {
  const params = new URLSearchParams(window.location.search);
  if (params.get('access_token') && params.get('refresh_token')) {
    return {
      accessToken: params.get('access_token')!,
      refreshToken: params.get('refresh_token')!,
    };
  }
  // Second fragment after the route: #/reset-password#access_token=…
  const parts = window.location.hash.split('#');
  for (const part of parts) {
    const p = new URLSearchParams(part.startsWith('#') ? part.slice(1) : part);
    if (p.get('access_token') && p.get('refresh_token')) {
      return {
        accessToken: p.get('access_token')!,
        refreshToken: p.get('refresh_token')!,
      };
    }
  }
  return null;
}

function clearRecoveryParams() {
  window.history.replaceState(null, '', `${window.location.origin}/#/reset-password`);
}

function verifyLink(): Promise<'ok' | 'invalid' | 'missing'> {
  return new Promise((resolve) => {
    const tokens = extractRecoveryTokens();
    if (!tokens) return resolve('missing');
    supabase.auth
      .setSession({ access_token: tokens.accessToken, refresh_token: tokens.refreshToken })
      .then(({ error }) => resolve(error ? 'invalid' : 'ok'));
  });
}

export default function ResetPasswordPage() {
  const { signOut } = useAuth();
  const { error, setError, loading, setLoading } = useAuthForm();
  const [mode, setMode] = useState<Mode>('checking');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  // Keep tokens out of component/log output entirely.

  useEffect(() => {
    verifyLink().then((result) => {
      if (result === 'ok') {
        setMode('form');
      } else {
        setMode('invalid');
      }
      clearRecoveryParams();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSubmit = async () => {
    setError(null);
    if (newPassword.length < 6) {
      return setError('Your new password must be at least 6 characters.');
    }
    if (newPassword !== confirmPassword) {
      return setError('The two passwords do not match. Please check and try again.');
    }
    setLoading(true);
    try {
      const { error: err } = await supabase.auth.updateUser({ password: newPassword });
      if (err) {
        setError(
          err.message.toLowerCase().includes('same password')
            ? 'Your new password must be different from your current password.'
            : 'We could not update your password. Please try again in a moment.',
        );
        setLoading(false);
        return;
      }
      await signOut();
      setMode('success');
    } catch {
      setError('A network error occurred. Please check your connection and try again.');
      setLoading(false);
    }
  };

  const requestNewLink = () => navigate('/forgot-password');

  return (
    <AuthShell
      title={mode === 'invalid' ? 'Reset Link Not Valid' : mode === 'success' ? 'Password Updated' : 'Create a New Password'}
      subtitle={
        mode === 'invalid'
          ? 'This password reset link is invalid, expired, or has already been used.'
          : mode === 'success'
            ? 'Your password has been updated successfully.'
            : 'Choose a new password for your FRAME AI account.'
      }
    >
      {mode === 'checking' && (
        <div className="flex flex-col items-center justify-center gap-4 py-12 text-ink-300 text-sm">
          <Loader2 className="w-7 h-7 text-gold-400 animate-spin" />
          Verifying your reset link…
        </div>
      )}

      {mode === 'invalid' && (
        <div className="space-y-6">
          <AuthError message="We could not verify this reset link. It may have expired, already been used, or been copied incorrectly. Request a fresh email and open the newest link." />
          <button
            onClick={requestNewLink}
            className="w-full px-6 py-3.5 rounded-xl bg-gradient-to-r from-gold-400 to-gold-600 text-ink-950 font-semibold hover:opacity-90 transition-opacity"
          >
            Request a New Reset Email
          </button>
          <p className="text-center text-sm text-ink-400">
            Remembered your password?{' '}
            <button onClick={() => navigate('/signin')} className="text-gold-400 hover:text-gold-300 font-medium">
              Sign in
            </button>
          </p>
        </div>
      )}

      {mode === 'form' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void onSubmit();
          }}
          className="space-y-5"
        >
          <AuthError message={error} />
          <div>
            <label className="block text-sm text-ink-300 mb-1.5">New Password</label>
            <div className="relative">
              <input
                type={showNew ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full px-4 py-3 pr-12 rounded-xl bg-ink-800 border border-white/10 text-white placeholder-ink-500 focus:outline-none focus:border-gold-500/60 focus:ring-1 focus:ring-gold-500/40 transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowNew(!showNew)}
                aria-label={showNew ? 'Hide new password' : 'Show new password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-white transition-colors"
              >
                {showNew ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-sm text-ink-300 mb-1.5">Confirm New Password</label>
            <div className="relative">
              <input
                type={showConfirm ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your new password"
                className="w-full px-4 py-3 pr-12 rounded-xl bg-ink-800 border border-white/10 text-white placeholder-ink-500 focus:outline-none focus:border-gold-500/60 focus:ring-1 focus:ring-gold-500/40 transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowConfirm(!showConfirm)}
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-white transition-colors"
              >
                {showConfirm ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            {confirmPassword.length > 0 && confirmPassword !== newPassword && (
              <p className="mt-2 text-xs text-red-300 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5" /> Passwords do not match yet
              </p>
            )}
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-gold-400 to-gold-600 text-ink-950 font-semibold hover:opacity-90 transition-opacity disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
            Save New Password
          </button>
        </form>
      )}

      {mode === 'success' && (
        <div className="space-y-6 text-center py-4">
          <CheckCircle2 className="w-12 h-12 text-teal-accent mx-auto" />
          <p className="text-white font-medium">Your password has been updated successfully.</p>
          <button
            onClick={() => navigate('/signin')}
            className="w-full px-6 py-3.5 rounded-xl bg-gradient-to-r from-gold-400 to-gold-600 text-ink-950 font-semibold hover:opacity-90 transition-opacity"
          >
            Continue to Login
          </button>
        </div>
      )}
    </AuthShell>
  );
}
