import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { RouteKey } from '../types';
import { useAuth } from '../context/AuthContext';
import { isSafeHttpUrl } from '../lib/validation';

interface NavbarProps {
  activeRoute: RouteKey;
  onNavigate: (route: RouteKey) => void;
  onOpenAuth: () => void;
}

const NAV_ITEMS: { key: RouteKey; label: string }[] = [
  { key: 'tournaments', label: 'Tournaments' },
  { key: 'matches', label: 'Matches' },
  { key: 'leaderboard', label: 'Leaderboard' },
  { key: 'support', label: 'Support' },
];

export const Navbar: React.FC<NavbarProps> = ({ activeRoute, onNavigate, onOpenAuth }) => {
  const { firebaseUser, profile, settings } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (route: RouteKey) => {
    setMobileOpen(false);
    onNavigate(route);
  };

  const logoSrc =
    settings.logoUrl && isSafeHttpUrl(settings.logoUrl)
      ? settings.logoUrl
      : '/src/assets/images/fenix_jod_logo_1798284664644.jpg';

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#07070B]/85 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] rounded"
        >
          <img
            src={logoSrc}
            alt={settings.siteName}
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-lg object-cover shrink-0"
          />
          <span className="font-display text-2xl font-extrabold tracking-wide text-white whitespace-nowrap shrink-0">
            {settings.siteName}
          </span>
        </button>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const active = activeRoute === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNav(item.key)}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] rounded ${
                  active ? 'text-white' : 'text-[#9CA3B8] hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <motion.span
                    layoutId="nav-active-underline"
                    className="absolute left-0 right-0 -bottom-[21px] h-[2px] bg-gradient-to-r from-[#7C3AED] to-[#38BDF8]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="hidden md:flex items-center shrink-0">
          {firebaseUser ? (
            <button
              type="button"
              onClick={() => handleNav('dashboard')}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-[#7C3AED] hover:bg-[#6D28D9] text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              {profile ? profile.username : 'Complete Profile'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-5 py-2 rounded-lg text-sm font-medium bg-[#7C3AED] hover:bg-[#6D28D9] text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              Sign In
            </button>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="md:hidden p-2 rounded-lg text-[#D1D5DB] hover:text-white hover:bg-white/5 transition-colors"
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.16 }}
            className="md:hidden border-t border-white/[0.07] bg-[#0C0C14]/98 backdrop-blur-xl px-4 py-4 space-y-1"
          >
            {NAV_ITEMS.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNav(item.key)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  activeRoute === item.key
                    ? 'bg-[#7C3AED]/15 text-white'
                    : 'text-[#9CA3B8] hover:text-white hover:bg-white/5'
                }`}
              >
                {item.label}
              </button>
            ))}
            <div className="pt-3 mt-2 border-t border-white/[0.07]">
              {firebaseUser ? (
                <button
                  type="button"
                  onClick={() => handleNav('dashboard')}
                  className="w-full py-2.5 rounded-lg text-sm font-medium bg-[#7C3AED] hover:bg-[#6D28D9] text-white transition-colors"
                >
                  {profile ? `Dashboard (${profile.username})` : 'Complete Profile'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenAuth();
                  }}
                  className="w-full py-2.5 rounded-lg text-sm font-medium bg-[#7C3AED] hover:bg-[#6D28D9] text-white transition-colors"
                >
                  Sign In
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
