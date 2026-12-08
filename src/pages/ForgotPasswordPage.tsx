import { useState } from 'react';
import { navigate } from '@/lib/router';
import { useAuth } from '@/context/AuthContext';
import {
  AuthShell,
  AuthError,
  AuthSuccess,
  AuthButton,
  useAuthForm,
  validEmail,
  handleSubmit,
} from '@/components/auth/AuthShell';

export default function ForgotPasswordPage() {
  const { resetPassword } = useAuth();
  const { error, setError, loading, setLoading } = useAuthForm();
  const [sent, setSent] = useState(false);
  const [email, setEmail] = useState('');

  const onSubmit = async () => {
    setError(null);
    if (!validEmail(email)) return setError('Please enter a valid email address.');
    setLoading(true);
    const { error: err } = await resetPassword(email.trim());
    setLoading(false);
    if (err) return setError(err);
    setSent(true);
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="We'll email you a link to set a new password."
      footer={
        <p>
          Remembered it?{' '}
          <button onClick={() => navigate('/signin')} className="text-gold-400 hover:text-gold-300 font-medium">
            Sign in
          </button>
        </p>
      }
    >
      <form onSubmit={(e) => handleSubmit(e, onSubmit)} className="space-y-5">
        <AuthError message={error} />
        {sent && (
          <AuthSuccess message="If an account exists for this email, a reset link is on its way. Check your inbox." />
        )}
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
        <AuthButton loading={loading} label={sent ? 'Resend Link' : 'Send Reset Link'} />
      </form>
    </AuthShell>
  );
}
