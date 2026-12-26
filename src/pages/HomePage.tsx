import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Calendar, Clock, Shield, Trophy, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  fetchLeaderboardUsers,
  fetchMatchResults,
  fetchPublicStats,
  fetchTournaments,
} from '../lib/firestore-service';
import { MatchResult, PublicStats, RouteKey, Tournament, UserPublic } from '../types';
import { getMapImage } from '../lib/validation';
import { ArenaLoader, EmptyPanel, SafeImage, TournamentStatusText } from '../components/UiPrimitives';

interface HomePageProps {
  onNavigate: (route: RouteKey) => void;
  onOpenAuth: () => void;
  onSelectTournament: (t: Tournament) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  onNavigate,
  onOpenAuth,
  onSelectTournament,
}) => {
  const { firebaseUser, profile, settings } = useAuth();
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [leaders, setLeaders] = useState<UserPublic[]>([]);
  const [recentResults, setRecentResults] = useState<MatchResult[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const [sRes, tRes, lRes, rRes] = await Promise.allSettled([
        fetchPublicStats(),
        fetchTournaments(6),
        fetchLeaderboardUsers(5),
        fetchMatchResults(4),
      ]);
      if (!active) return;
      if (sRes.status === 'fulfilled') setStats(sRes.value);
      if (tRes.status === 'fulfilled') setTournaments(tRes.value);
      if (lRes.status === 'fulfilled') setLeaders(lRes.value);
      if (rRes.status === 'fulfilled') setRecentResults(rRes.value);
      setLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-20 pb-20">
      {/* Quiet Platform Announcement Strip */}
      {settings.announcement && (
        <div className="border-b border-white/[0.06] bg-[#0C0C14]/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4 text-xs text-[#C4C9D4]">
            <span className="truncate">{settings.announcement}</span>
            <button
              type="button"
              onClick={() => onNavigate('tournaments')}
              className="text-[#38BDF8] hover:text-sky-300 font-medium whitespace-nowrap shrink-0"
            >
              View Schedule
            </button>
          </div>
        </div>
      )}

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10">
        <div className="relative rounded-2xl overflow-hidden border border-white/[0.09] min-h-[460px] lg:min-h-[520px] flex items-end">
          <SafeImage
            src="/src/assets/images/hero_fenix_jod_bg_1798284072386.jpg"
            alt="FENIX JOD esports arena backdrop"
            fallbackTitle={settings.siteName}
            className="absolute inset-0 w-full h-full object-cover object-center sm:object-[65%_center]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#07070B]/95 via-[#07070B]/35 to-[#07070B]/15" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#07070B]/95 via-[#07070B]/55 to-transparent" />

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 max-w-2xl p-7 sm:p-12 lg:p-14 space-y-6"
          >
            <p className="text-xs sm:text-sm font-medium text-[#C4B5FD] tracking-wide">
              Free-Entry Daily Brackets · Verified BGMI Accounts Only
            </p>
            <h1
              className="font-display text-5xl sm:text-6xl lg:text-7xl font-extrabold leading-[0.98] tracking-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              Daily 1v1 TDM competition built for real players.
            </h1>
            <p className="text-base sm:text-lg text-[#C4C9D4] max-w-xl leading-relaxed">
              {settings.tagline} No entry fees, no wallets—just verified matchups, private room credentials, and live rankings.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={() => (firebaseUser && profile ? onNavigate('tournaments') : onOpenAuth())}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                {firebaseUser && profile ? 'Join Daily Bracket' : 'Create Verified Profile'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('tournaments')}
                className="px-5 py-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.12] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
              >
                Browse Schedule
              </button>
            </div>
          </motion.div>
        </div>

        {/* Full-width 4-column real database KPI strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-white/[0.08] border border-white/[0.08] rounded-xl overflow-hidden mt-6">
          {[
            { label: 'Verified Players', value: stats?.verifiedCustomers ?? 0, icon: Users },
            { label: 'Tournaments Hosted', value: stats?.totalTournaments ?? 0, icon: Trophy },
            { label: 'Matches Scheduled', value: stats?.totalMatches ?? 0, icon: Calendar },
            { label: 'Matches Completed', value: stats?.completedMatches ?? 0, icon: Shield },
          ].map((item) => (
            <div key={item.label} className="bg-[#0C0C14]/95 px-5 py-5 sm:px-6">
              <p className="text-xs text-[#9CA3B8] font-medium">{item.label}</p>
              <p className="font-display text-3xl sm:text-4xl font-bold text-white tabular-nums mt-1">
                {loading ? '—' : item.value.toLocaleString()}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Active & Upcoming Tournaments */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
          <div className="space-y-1">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Daily Tournament Schedule
            </h2>
            <p className="text-sm text-[#9CA3B8]">
              Every bracket is free to join. Slots lock immediately upon verified registration.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('tournaments')}
            className="text-sm font-medium text-[#38BDF8] hover:text-sky-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            All Tournaments <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <ArenaLoader label="Loading tournaments" />
        ) : tournaments.length === 0 ? (
          <EmptyPanel
            title="No Tournaments Scheduled Yet"
            description="Daily 1v1 TDM brackets created in the admin console will appear here automatically."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {tournaments.slice(0, 6).map((t) => {
              const slotsLeft = Math.max(0, t.maxParticipants - t.registeredCount);
              const fillPct = Math.min(100, (t.registeredCount / Math.max(1, t.maxParticipants)) * 100);
              return (
                <article
                  key={t.id}
                  onClick={() => onSelectTournament(t)}
                  className="glass-panel glass-panel-hover rounded-xl overflow-hidden cursor-pointer flex flex-col"
                >
                  <div className="relative aspect-[16/9] overflow-hidden">
                    <SafeImage
                      src={getMapImage(t.mapName)}
                      alt={`${t.mapName} TDM map`}
                      fallbackTitle={t.mapName}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#11111D] via-transparent to-transparent" />
                  </div>
                  <div className="p-5 flex-1 flex flex-col gap-3">
                    <div className="flex items-center gap-2 text-xs text-[#9CA3B8]">
                      <TournamentStatusText status={t.status} />
                      <span aria-hidden="true">·</span>
                      <span>{t.mapName}</span>
                      <span aria-hidden="true">·</span>
                      <span>Free Entry</span>
                    </div>
                    <h3 className="font-display text-2xl font-bold text-white leading-tight">
                      {t.name}
                    </h3>
                    <div className="flex items-center gap-4 text-xs text-[#C4C9D4] tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#8B5CF6]" />
                        {t.date}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#38BDF8]" />
                        {t.startTime}
                      </span>
                    </div>
                    <div className="mt-auto pt-3 space-y-2 border-t border-white/[0.07]">
                      <div className="flex items-center justify-between text-xs tabular-nums">
                        <span className="text-[#9CA3B8]">
                          {t.registeredCount} / {t.maxParticipants} registered
                        </span>
                        <span className="text-white font-medium">{slotsLeft} slots left</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] to-[#38BDF8]"
                          style={{ width: `${fillPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Competition Structure & Trophy Crest */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 glass-panel rounded-2xl p-7 sm:p-10 space-y-7 flex flex-col justify-center">
            <div className="space-y-2">
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                How Daily Brackets Operate
              </h2>
              <p className="text-sm text-[#9CA3B8]">
                A fair, payment-free competitive flow designed around identity verification and private rooms.
              </p>
            </div>
            <div className="space-y-6">
              {[
                {
                  num: '01.',
                  title: 'Verified Player Identity',
                  desc: 'Only email-verified accounts with a unique username and BGMI Character ID are counted as players and allowed to enter brackets.',
                },
                {
                  num: '02.',
                  title: 'Private Room Credential Delivery',
                  desc: 'Room IDs and passwords are stored inside an isolated vault. Only the two assigned players and admins can view them.',
                },
                {
                  num: '03.',
                  title: 'Official Results & Recognition',
                  desc: 'Admins verify match scores, resolve disputes, update standings, and publish non-cash champion recognition across the leaderboard.',
                },
              ].map((step) => (
                <div key={step.num} className="grid grid-cols-[44px_1fr] gap-3 border-t border-white/[0.07] pt-5 first:border-t-0 first:pt-0">
                  <span className="font-display text-2xl font-bold text-[#8B5CF6] tabular-nums">
                    {step.num}
                  </span>
                  <div className="space-y-1">
                    <h3 className="text-base font-semibold text-white">{step.title}</h3>
                    <p className="text-sm text-[#9CA3B8] leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-white/[0.09] min-h-[340px] flex items-end">
            <SafeImage
              src="/src/assets/images/trophy_crest_arena_1798281187910.jpg"
              alt="Championship recognition crest"
              fallbackTitle="Champion Crest"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#07070B] via-[#07070B]/25 to-transparent" />
            <div className="relative z-10 p-7 space-y-1">
              <p className="text-xs font-medium text-[#38BDF8]">Zero Entry Fee Policy</p>
              <p className="font-display text-3xl font-bold text-white">Pure Skill Recognition</p>
              <p className="text-sm text-[#C4C9D4]">
                No deposits, no cash pools—climb rankings through verified daily wins.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Standings & Recent Winners Preview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Top 5 Leaderboard */}
        <div className="glass-panel rounded-2xl p-6 sm:p-7 space-y-5">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
            <h2 className="font-display text-2xl font-bold text-white">Top Standings</h2>
            <button
              type="button"
              onClick={() => onNavigate('leaderboard')}
              className="text-xs font-medium text-[#38BDF8] hover:text-sky-300 whitespace-nowrap"
            >
              Full Leaderboard
            </button>
          </div>
          {leaders.length === 0 ? (
            <p className="text-sm text-[#9CA3B8] py-8 text-center">
              Rankings populate once verified players register and complete matches.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {leaders.map((p, idx) => (
                <div key={p.uid} className="py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="font-mono text-sm font-semibold text-[#8B5CF6] w-6 tabular-nums">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{p.username}</p>
                      <p className="text-xs text-[#9CA3B8] font-mono tabular-nums">
                        {p.wins}W - {p.losses}L
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-sm font-bold text-white tabular-nums shrink-0">
                    {p.points} pts
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Match Winners */}
        <div className="glass-panel rounded-2xl p-6 sm:p-7 space-y-5">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
            <h2 className="font-display text-2xl font-bold text-white">Recent Winners</h2>
            <button
              type="button"
              onClick={() => onNavigate('matches')}
              className="text-xs font-medium text-[#38BDF8] hover:text-sky-300 whitespace-nowrap"
            >
              All Matches
            </button>
          </div>
          {recentResults.length === 0 ? (
            <p className="text-sm text-[#9CA3B8] py-8 text-center">
              Official match results appear here once declared by an administrator.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {recentResults.map((r) => (
                <div key={r.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">
                      {r.winnerUsername} <span className="text-[#9CA3B8] font-normal">def.</span>{' '}
                      {r.loserUsername}
                    </p>
                    <p className="text-xs text-[#9CA3B8] truncate">{r.tournamentName}</p>
                  </div>
                  <span className="font-mono text-sm font-semibold text-emerald-300 tabular-nums shrink-0">
                    {r.winnerScore} - {r.loserScore}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
