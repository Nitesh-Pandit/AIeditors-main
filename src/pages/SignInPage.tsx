import { useState } from 'react';
import { navigate } from '@/lib/router';
import { useAuth } from '@/context/AuthContext';
import {
  AuthShell,
  AuthError,
  AuthButton,
  useAuthForm,
  validEmail,
  handleSubmit,
} from '@/components/auth/AuthShell';

export default function SignInPage() {
  const { signIn } = useAuth();
  const { error, setError, loading, setLoading } = useAuthForm();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const onSubmit = async () => {
    setError(null);
    if (!validEmail(email)) return setError('Please enter a valid email address.');
    if (!password) return setError('Please enter your password.');
    setLoading(true);
    const { error: err } = await signIn(email.trim(), password);
    setLoading(false);
    if (err) return setError(err);
    navigate('/dashboard');
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to continue creating."
      footer={
        <p>
          New to FRAME AI?{' '}
          <button onClick={() => navigate('/signup')} className="text-gold-400 hover:text-gold-300 font-medium">
            Create an account
          </button>
        </p>
      }
    >
      <form onSubmit={(e) => handleSubmit(e, onSubmit)} className="space-y-5">
        <AuthError message={error} />
        <div>
          <label className="block text-sm text-ink-300 mb-1.5">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full px-4 py-3 rounded-xl bg-ink-800 border border-white/10 text-white placeholder-ink-500 focus:outline-none focus:border-gold-500/60 focus:ring-1 focus:ring-gold-500/40 transition-colors"
          />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-sm text-ink-300">Password</label>
            <button
              type="button"
              onClick={() => navigate('/forgot-password')}
              className="text-xs text-gold-400 hover:text-gold-300"
            >
              Forgot password?
            </button>
          </div>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Your password"
            className="w-full px-4 py-3 rounded-xl bg-ink-800 border border-white/10 text-white placeholder-ink-500 focus:outline-none focus:border-gold-500/60 focus:ring-1 focus:ring-gold-500/40 transition-colors"
          />
        </div>
        <AuthButton loading={loading} label="Sign In" />
      </form>
    </AuthShell>
  );
}
