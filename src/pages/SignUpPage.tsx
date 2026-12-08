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

export default function SignUpPage() {
  const { signUp } = useAuth();
  const { error, setError, loading, setLoading } = useAuthForm();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const onSubmit = async () => {
    setError(null);
    if (!displayName.trim()) return setError('Please tell us your name.');
    if (!validEmail(email)) return setError('Please enter a valid email address.');
    if (password.length < 6) return setError('Your password must be at least 6 characters.');
    setLoading(true);
    const { error: err } = await signUp(email.trim(), password, displayName.trim());
    setLoading(false);
    if (err) return setError(err);
    navigate('/signin');
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Start turning photos into cinematic reels."
      footer={
        <p>
          Already have an account?{' '}
          <button onClick={() => navigate('/signin')} className="text-gold-400 hover:text-gold-300 font-medium">
            Sign in
          </button>
        </p>
      }
    >
      <form onSubmit={(e) => handleSubmit(e, onSubmit)} className="space-y-5">
        <AuthError message={error} />
        <div>
          <label className="block text-sm text-ink-300 mb-1.5">Your name</label>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Alex Rivera"
            className="w-full px-4 py-3 rounded-xl bg-ink-800 border border-white/10 text-white placeholder-ink-500 focus:outline-none focus:border-gold-500/60 focus:ring-1 focus:ring-gold-500/40 transition-colors"
          />
        </div>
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
          <label className="block text-sm text-ink-300 mb-1.5">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            className="w-full px-4 py-3 rounded-xl bg-ink-800 border border-white/10 text-white placeholder-ink-500 focus:outline-none focus:border-gold-500/60 focus:ring-1 focus:ring-gold-500/40 transition-colors"
          />
        </div>
        <AuthButton loading={loading} label="Create Account" />
      </form>
    </AuthShell>
  );
}
