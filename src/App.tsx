import { useEffect } from 'react';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { useHashRoute, navigate } from '@/lib/router';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import LandingPage from '@/pages/LandingPage';
import SignInPage from '@/pages/SignInPage';
import SignUpPage from '@/pages/SignUpPage';
import ForgotPasswordPage from '@/pages/ForgotPasswordPage';
import ResetPasswordPage from '@/pages/ResetPasswordPage';
import MusicSelectionPage from '@/pages/MusicSelectionPage';
import DashboardPage from '@/pages/DashboardPage';
import CreateProjectPage from '@/pages/CreateProjectPage';
import GeneratePage from '@/pages/GeneratePage';
import VideosPage from '@/pages/VideosPage';
import EditorPage from '@/pages/EditorPage';
import ProfilePage from '@/pages/ProfilePage';

const PUBLIC_PATHS = new Set(['/', '/signin', '/signup', '/forgot-password', '/reset-password']);

function Routes() {
  const route = useHashRoute();
  const { session, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    const isPublic = PUBLIC_PATHS.has(route.path);
    if (session && (route.path === '/signin' || route.path === '/signup' || route.path === '/forgot-password')) {
      navigate('/dashboard');
    }
    if (!isPublic) {
      // ProtectedRoute handles redirect; nothing else needed here.
    }
  }, [loading, session, route.path]);

  switch (route.path) {
    case '/':
      return <LandingPage />;
    case '/signin':
      return <SignInPage />;
    case '/signup':
      return <SignUpPage />;
    case '/forgot-password':
      return <ForgotPasswordPage />;
    case '/reset-password':
      return <ResetPasswordPage />;
    case '/dashboard':
      return (
        <ProtectedRoute>
          <DashboardPage />
        </ProtectedRoute>
      );
    case '/create':
      return (
        <ProtectedRoute>
          <CreateProjectPage />
        </ProtectedRoute>
      );
    case '/music':
      return <MusicSelectionPage route={route} />;
    case '/generate':
      return <GeneratePage route={route} />;
    case '/videos':
      return (
        <ProtectedRoute>
          <VideosPage />
        </ProtectedRoute>
      );
    case '/editor':
      return <EditorPage route={route} />;
    case '/profile':
      return (
        <ProtectedRoute>
          <ProfilePage />
        </ProtectedRoute>
      );
    default:
      return <LandingPage />;
  }
}

export default function App() {
  return (
    <AuthProvider>
      <Routes />
    </AuthProvider>
  );
}
