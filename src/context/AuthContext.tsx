import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export interface Profile {
  id: string;
  display_name: string | null;
  plan: string;
  created_at: string;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  passwordRecovery: boolean;
  signUp: (email: string, password: string, displayName: string) => Promise<{ error: string | null }>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
  updatePassword: (newPassword: string) => Promise<{ error: string | null }>;
  updateDisplayName: (name: string) => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function friendlyError(message: string): string {
  if (message.includes('User already registered')) return 'An account with this email already exists. Try signing in.';
  if (message.includes('Invalid login credentials')) return 'Incorrect email or password. Please try again.';
  if (message.includes('Email not confirmed')) return 'Please confirm your email before signing in.';
  if (message.includes('Password should be at least')) return 'Your password must be at least 6 characters.';
  if (message.includes('rate limit')) return 'Too many attempts. Please wait a moment and try again.';
  if (message.includes('Email link is invalid') || message.includes('invalid claim')) return 'This password reset link is invalid. It may have already been used — request a new one.';
  if (message.includes('Email link has expired') || message.includes('expired')) return 'This password reset link has expired. Please request a new one.';
  if (message.toLowerCase().includes('same password')) return 'Your new password must be different from your current password.';
  if (/network|fetch|failed to fetch/i.test(message)) {
    return 'Cannot reach Supabase. Check VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, and your internet connection.';
  }
  return message;
}

function configurationError(): string {
  return 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env, then restart npm run dev.';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [passwordRecovery, setPasswordRecovery] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setSession(null);
      setLoading(false);
      return;
    }

    supabase.auth.getSession()
      .then(({ data }) => {
        setSession(data.session);
        setLoading(false);
      })
      .catch((error: unknown) => {
        console.error('Unable to restore Supabase session:', error);
        setSession(null);
        setLoading(false);
      });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, newSession) => {
      setSession(newSession);
      if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true);
      if (event === 'SIGNED_OUT') setPasswordRecovery(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    (async () => {
      if (!session?.user) {
        setProfile(null);
        return;
      }
      const { data } = await supabase
        .from('profiles')
        .select('id, display_name, plan, created_at')
        .eq('id', session.user.id)
        .maybeSingle();
      setProfile(data ?? null);
    })();
  }, [session?.user?.id]);

  const signUp = async (email: string, password: string, displayName: string) => {
    if (!isSupabaseConfigured) return { error: configurationError() };
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { display_name: displayName } },
      });
      if (!error) {
        await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
        setSession(null);
        setProfile(null);
        setPasswordRecovery(false);
        if (data.user) return { error: null };
      }
      return { error: error ? friendlyError(error.message) : null };
    } catch (error) {
      return { error: friendlyError(error instanceof Error ? error.message : String(error)) };
    }
  };

  const signIn = async (email: string, password: string) => {
    if (!isSupabaseConfigured) return { error: configurationError() };
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      return { error: error ? friendlyError(error.message) : null };
    } catch (error) {
      return { error: friendlyError(error instanceof Error ? error.message : String(error)) };
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    setSession(null);
    setProfile(null);
    setPasswordRecovery(false);
  };

  const resetPassword = async (email: string) => {
    if (!isSupabaseConfigured) return { error: configurationError() };
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/#/reset-password`,
      });
      return { error: error ? friendlyError(error.message) : null };
    } catch (error) {
      return { error: friendlyError(error instanceof Error ? error.message : String(error)) };
    }
  };

  const updatePassword = async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    return { error: error ? friendlyError(error.message) : null };
  };

  const updateDisplayName = async (name: string) => {
    if (!session?.user) return { error: 'Not signed in.' };
    const { error } = await supabase
      .from('profiles')
      .update({ display_name: name })
      .eq('id', session.user.id);
    if (error) return { error: error.message };
    setProfile((p) => (p ? { ...p, display_name: name } : p));
    return { error: null };
  };

  const value: AuthContextValue = {
    session,
    user: session?.user ?? null,
    profile,
    loading,
    passwordRecovery,
    signUp,
    signIn,
    signOut,
    resetPassword,
    updatePassword,
    updateDisplayName,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
