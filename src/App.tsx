import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { RouteKey, Tournament } from './types';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { AuthModal } from './components/AuthModal';
import { ArenaLoader } from './components/UiPrimitives';
import { HomePage } from './pages/HomePage';
import { TournamentsPage } from './pages/TournamentsPage';
import { MatchesPage } from './pages/MatchesPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { SupportPage } from './pages/SupportPage';
import { DashboardPage } from './pages/DashboardPage';
import { AdminPage } from './pages/AdminPage';

const VALID_ROUTES: RouteKey[] = [
  'home',
  'tournaments',
  'matches',
  'leaderboard',
  'support',
  'dashboard',
  'admin',
];

function parseHashRoute(): RouteKey {
  const raw = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (raw === '' || raw === 'home') return 'home';
  if (VALID_ROUTES.includes(raw as RouteKey)) return raw as RouteKey;
  return 'home';
}

const AppShell: React.FC = () => {
  const { authReady, firebaseUser, needsEmailVerification, needsOnboarding, isVerifiedAdmin, settings } =
    useAuth();
  const [route, setRoute] = useState<RouteKey>(() => parseHashRoute());
  const [authOpen, setAuthOpen] = useState(false);
  const [selectedTournament, setSelectedTournament] = useState<Tournament | null>(null);

  useEffect(() => {
    const onHash = () => setRoute(parseHashRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Automatically guide signed-in users who haven't completed email verification or onboarding
  useEffect(() => {
    if (authReady && firebaseUser && route !== 'admin' && (needsEmailVerification || needsOnboarding)) {
      setAuthOpen(true);
    }
  }, [authReady, firebaseUser, needsEmailVerification, needsOnboarding, route]);

  // Keep document title synchronized with admin-configured siteName
  useEffect(() => {
    if (settings.siteName) {
      document.title = `${settings.siteName} — BGMI 1v1 TDM Tournament Platform`;
    }
  }, [settings.siteName]);

  const navigate = (next: RouteKey) => {
    setRoute(next);
    window.location.hash = next === 'home' ? '' : `#/${next}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!authReady) {
    return <ArenaLoader fullScreen label="Initializing FENIX JOD" />;
  }

  const maintenanceActive = settings.maintenanceMode && !isVerifiedAdmin && route !== 'admin';

  return (
    <div className="min-h-screen flex flex-col bg-[#07070B] text-[#F4F4F8]">
      <Navbar activeRoute={route} onNavigate={navigate} onOpenAuth={() => setAuthOpen(true)} />

      <main className="flex-1">
        {maintenanceActive ? (
          <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-4">
            <h1 className="font-display text-4xl font-bold text-white">Scheduled Maintenance</h1>
            <p className="text-sm text-[#9CA3B8] leading-relaxed">
              {settings.siteName} is temporarily paused while administrators update the tournament schedule. Please check back shortly.
            </p>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={route}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {route === 'home' && (
                <HomePage
                  onNavigate={navigate}
                  onOpenAuth={() => setAuthOpen(true)}
                  onSelectTournament={(t) => {
                    setSelectedTournament(t);
                    navigate('tournaments');
                  }}
                />
              )}
              {route === 'tournaments' && (
                <TournamentsPage
                  initialSelected={selectedTournament}
                  onClearInitialSelected={() => setSelectedTournament(null)}
                  onOpenAuth={() => setAuthOpen(true)}
                />
              )}
              {route === 'matches' && <MatchesPage />}
              {route === 'leaderboard' && <LeaderboardPage />}
              {route === 'support' && <SupportPage onOpenAuth={() => setAuthOpen(true)} />}
              {route === 'dashboard' && (
                <DashboardPage onOpenAuth={() => setAuthOpen(true)} onNavigate={navigate} />
              )}
              {route === 'admin' && <AdminPage />}
            </motion.div>
          </AnimatePresence>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-white/[0.07] bg-[#07070B]/95">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#9CA3B8]">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <img
                src={settings.logoUrl || '/src/assets/images/fenix_jod_logo_1798284664644.jpg'}
                alt={settings.siteName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-lg object-cover shrink-0"
              />
              <p className="font-display text-lg font-bold text-white tracking-wide">
                {settings.siteName}
              </p>
            </div>
            <p>
              © {new Date().getFullYear()} {settings.siteName} · Free-entry BGMI 1v1 TDM platform
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => navigate('tournaments')}
              className="hover:text-white transition-colors"
            >
              Tournaments
            </button>
            <button
              type="button"
              onClick={() => navigate('matches')}
              className="hover:text-white transition-colors"
            >
              Matches
            </button>
            <button
              type="button"
              onClick={() => navigate('leaderboard')}
              className="hover:text-white transition-colors"
            >
              Leaderboard
            </button>
            <button
              type="button"
              onClick={() => navigate('support')}
              className="hover:text-white transition-colors"
            >
              Support
            </button>
          </div>
        </div>
      </footer>

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={() => {
          if (route === 'home') navigate('dashboard');
        }}
      />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
