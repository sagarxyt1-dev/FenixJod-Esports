import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, Copy, KeyRound, LogOut, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  fetchLeaderboardUsers,
  fetchMatches,
  fetchMatchRoomSecrets,
  fetchMyRegistrations,
  fetchReadNotificationIds,
  fetchTournamentRoomSecrets,
  fetchUserNotifications,
  markNotificationRead,
  updatePlayerBgmiName,
} from '../lib/firestore-service';
import {
  AppNotification,
  Match,
  MatchRoomSecrets,
  MyRegistration,
  RouteKey,
  TournamentRoomSecrets,
} from '../types';
import { extractFriendlyError } from '../lib/firebase';
import { formatDateTime, LIMITS } from '../lib/validation';
import { ArenaLoader, BannerNotice, EmptyPanel, MatchStatusText } from '../components/UiPrimitives';

interface DashboardPageProps {
  onOpenAuth: () => void;
  onNavigate: (route: RouteKey) => void;
}

type DashTab = 'overview' | 'history' | 'notifications' | 'profile';

export const DashboardPage: React.FC<DashboardPageProps> = ({ onOpenAuth, onNavigate }) => {
  const {
    firebaseUser,
    profile,
    privateInfo,
    needsEmailVerification,
    needsOnboarding,
    refreshProfile,
    signOut,
  } = useAuth();

  const [tab, setTab] = useState<DashTab>('overview');
  const [myRegs, setMyRegs] = useState<MyRegistration[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [rankPosition, setRankPosition] = useState<number | null>(null);
  const [roomSecrets, setRoomSecrets] = useState<Record<string, MatchRoomSecrets | null>>({});
  const [tournamentRooms, setTournamentRooms] = useState<Record<string, TournamentRoomSecrets | null>>({});
  const [loading, setLoading] = useState(true);

  const [bgmiNameDraft, setBgmiNameDraft] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadDashboard = useCallback(async () => {
    if (!firebaseUser || !profile) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [regs, allMatches, notifs, reads, board] = await Promise.all([
        fetchMyRegistrations(firebaseUser.uid).catch(() => []),
        fetchMatches(100).catch(() => []),
        fetchUserNotifications(firebaseUser.uid).catch(() => []),
        fetchReadNotificationIds(firebaseUser.uid).catch(() => new Set<string>()),
        fetchLeaderboardUsers(100).catch(() => []),
      ]);
      setMyRegs(regs);
      setMatches(allMatches.filter((m) => m.player1Uid === firebaseUser.uid || m.player2Uid === firebaseUser.uid));
      setNotifications(notifs);
      setReadIds(reads);
      const pos = board.findIndex((u) => u.uid === firebaseUser.uid);
      setRankPosition(pos >= 0 ? pos + 1 : null);
      setBgmiNameDraft(profile.bgmiName);
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, profile]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const upcomingMatches = useMemo(
    () => matches.filter((m) => m.status !== 'completed' && m.status !== 'cancelled'),
    [matches]
  );
  const historyMatches = useMemo(
    () => matches.filter((m) => m.status === 'completed' || m.status === 'cancelled'),
    [matches]
  );
  const unreadCount = useMemo(
    () => notifications.filter((n) => !readIds.has(n.id)).length,
    [notifications, readIds]
  );

  if (!firebaseUser || needsEmailVerification || needsOnboarding || !profile) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20">
        <EmptyPanel
          title={
            !firebaseUser
              ? 'Sign In to Access Your Dashboard'
              : needsEmailVerification
              ? 'Verify Your Email First'
              : 'Complete Your Player Profile'
          }
          description="Your personal dashboard, match room credentials, notifications, and competitive stats require a verified account."
          action={
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-6 py-2.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-sm font-semibold transition-colors"
            >
              {!firebaseUser ? 'Sign In / Register' : needsEmailVerification ? 'Verify Email' : 'Complete Onboarding'}
            </button>
          }
        />
      </div>
    );
  }

  const winRate =
    profile.matchesPlayed > 0 ? `${Math.round((profile.wins / profile.matchesPlayed) * 100)}%` : '0%';

  const handleRevealRoom = async (matchId: string) => {
    setError('');
    try {
      const sec = await fetchMatchRoomSecrets(matchId);
      setRoomSecrets((prev) => ({ ...prev, [matchId]: sec }));
      if (!sec) setNotice('Room credentials have not been added yet.');
    } catch (err) {
      setError(extractFriendlyError(err));
    }
  };

  const handleRevealTournamentRoom = async (tournamentId: string) => {
    setError('');
    try {
      const sec = await fetchTournamentRoomSecrets(tournamentId);
      setTournamentRooms((prev) => ({ ...prev, [tournamentId]: sec }));
      if (!sec) setNotice('Room ID & Password have not been posted for this tournament yet.');
    } catch (err) {
      setError(extractFriendlyError(err));
    }
  };

  const handleMarkRead = async (notificationId: string) => {
    if (readIds.has(notificationId)) return;
    await markNotificationRead(profile.uid, notificationId);
    setReadIds((prev) => new Set([...prev, notificationId]));
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = bgmiNameDraft.trim();
    if (cleaned.length < LIMITS.bgmiNameMin || cleaned.length > LIMITS.bgmiNameMax) {
      setError('BGMI In-Game Name must be 2–32 characters.');
      return;
    }
    setSavingProfile(true);
    setError('');
    setNotice('');
    try {
      await updatePlayerBgmiName(profile.uid, cleaned);
      await refreshProfile();
      setNotice('Profile updated successfully.');
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-[#9CA3B8]">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span className="text-emerald-300 font-medium">Verified Player</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[#C4C9D4]">{profile.playerCode}</span>
            <span aria-hidden="true">·</span>
            <span className={profile.status === 'active' ? 'text-[#C4C9D4]' : 'text-red-300'}>
              {profile.status === 'active' ? 'Active Account' : 'Blocked'}
            </span>
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white">
            Welcome back, {profile.username}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-[#E5E7EB] w-fit"
        >
          <LogOut className="w-3.5 h-3.5" /> Sign Out
        </button>
      </div>

      {/* Real Stats Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-px bg-white/[0.08] border border-white/[0.08] rounded-xl overflow-hidden">
        {[
          { label: 'Tournaments Joined', value: String(myRegs.length) },
          { label: 'Matches Played', value: String(profile.matchesPlayed) },
          { label: 'Wins', value: String(profile.wins) },
          { label: 'Losses', value: String(profile.losses) },
          { label: 'Win Rate', value: winRate },
          { label: 'Leaderboard Rank', value: rankPosition ? `#${rankPosition}` : '—' },
        ].map((stat) => (
          <div key={stat.label} className="bg-[#0C0C14]/95 px-4 py-4">
            <p className="text-[11px] text-[#9CA3B8]">{stat.label}</p>
            <p className="font-display text-3xl font-bold text-white tabular-nums mt-0.5">
              {loading ? '—' : stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {[
          { key: 'overview', label: 'Overview' },
          { key: 'history', label: `Match History (${historyMatches.length})` },
          { key: 'notifications', label: `Notifications (${unreadCount} unread)` },
          { key: 'profile', label: 'Profile Settings' },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key as DashTab)}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === item.key
                ? 'bg-[#7C3AED] text-white'
                : 'bg-[#0C0C14] border border-white/[0.08] text-[#9CA3B8] hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && <BannerNotice tone="error" message={error} onDismiss={() => setError('')} />}
      {notice && <BannerNotice tone="success" message={notice} onDismiss={() => setNotice('')} />}

      {loading ? (
        <ArenaLoader label="Loading your stats and matches" />
      ) : tab === 'overview' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Active & Upcoming Matches with Room Locker */}
          <div className="glass-panel rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h2 className="font-display text-2xl font-bold text-white">Your Upcoming Matches</h2>
              <button
                type="button"
                onClick={() => onNavigate('matches')}
                className="text-xs text-[#38BDF8] hover:text-sky-300"
              >
                All Matches
              </button>
            </div>
            {upcomingMatches.length === 0 ? (
              <p className="text-sm text-[#9CA3B8] py-6">
                No match pairings assigned yet. Once an admin pairs you in a tournament, your private room locker appears here.
              </p>
            ) : (
              <div className="space-y-4">
                {upcomingMatches.map((m) => {
                  const opponent =
                    m.player1Uid === profile.uid ? m.player2Username : m.player1Username;
                  const sec = roomSecrets[m.id];
                  return (
                    <div key={m.id} className="rounded-lg bg-[#0C0C14] border border-white/[0.08] p-4 space-y-3">
                      <div className="flex items-center justify-between text-xs text-[#9CA3B8]">
                        <span>
                          {m.tournamentName} · {m.roundLabel}
                        </span>
                        <MatchStatusText status={m.status} />
                      </div>
                      <p className="text-base font-semibold text-white">
                        vs {opponent} <span className="text-xs text-[#9CA3B8] font-normal">({m.scheduledTime})</span>
                      </p>
                      {sec ? (
                        <div className="grid grid-cols-2 gap-3 text-xs pt-1 border-t border-white/[0.06]">
                          <div className="flex items-center justify-between">
                            <div>
                              <span className="text-[#9CA3B8] block">Room ID</span>
                              <span className="font-mono font-bold text-white">{sec.roomId}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard.writeText(sec.roomId);
                                setNotice('Room ID copied.');
                              }}
                              className="text-[#38BDF8]"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="flex items-center justify-between">
                            <div>
                              <span className="text-[#9CA3B8] block">Password</span>
                              <span className="font-mono font-bold text-white">{sec.roomPassword}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard.writeText(sec.roomPassword);
                                setNotice('Room password copied.');
                              }}
                              className="text-[#38BDF8]"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={!m.hasRoomSecrets}
                          onClick={() => void handleRevealRoom(m.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#38BDF8] hover:text-sky-300 disabled:text-[#6B7280]"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          {m.hasRoomSecrets ? 'Reveal Private Room Details' : 'Awaiting room details'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Registered Tournaments */}
          <div className="glass-panel rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h2 className="font-display text-2xl font-bold text-white">Joined Tournaments</h2>
              <button
                type="button"
                onClick={() => onNavigate('tournaments')}
                className="text-xs text-[#38BDF8] hover:text-sky-300"
              >
                Browse Brackets
              </button>
            </div>
            {myRegs.length === 0 ? (
              <p className="text-sm text-[#9CA3B8] py-6">
                You have not joined any daily brackets yet. Head to Tournaments to reserve a free slot.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {myRegs.map((r) => {
                  const tRoom = tournamentRooms[r.tournamentId];
                  return (
                    <div key={r.tournamentId} className="py-3 space-y-2">
                      <div className="flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">{r.tournamentName}</p>
                          <p className="text-xs text-[#9CA3B8] tabular-nums">
                            {r.mapName} · {r.date} at {r.startTime}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleRevealTournamentRoom(r.tournamentId)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#38BDF8] hover:text-sky-300 shrink-0"
                        >
                          <KeyRound className="w-3.5 h-3.5" /> ID / Pass
                        </button>
                      </div>
                      {tRoom && (
                        <div className="grid grid-cols-2 gap-3 rounded-lg bg-[#0C0C14] border border-[#38BDF8]/30 px-3 py-2 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <span className="text-[#9CA3B8] block text-[10px]">Room ID</span>
                              <span className="font-mono font-bold text-white">{tRoom.roomId}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard.writeText(tRoom.roomId);
                                setNotice('Room ID copied.');
                              }}
                              className="text-[#38BDF8]"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <span className="text-[#9CA3B8] block text-[10px]">Password</span>
                              <span className="font-mono font-bold text-white">{tRoom.roomPassword}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard.writeText(tRoom.roomPassword);
                                setNotice('Room password copied.');
                              }}
                              className="text-[#38BDF8]"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : tab === 'history' ? (
        historyMatches.length === 0 ? (
          <EmptyPanel
            title="No Completed Matches Yet"
            description="Your completed 1v1 match records, scores, and outcomes will appear here."
          />
        ) : (
          <div className="glass-panel rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] text-xs text-[#9CA3B8]">
                  <tr>
                    <th className="px-5 py-3.5 font-medium">Tournament</th>
                    <th className="px-5 py-3.5 font-medium">Opponent</th>
                    <th className="px-5 py-3.5 font-medium text-right">Score</th>
                    <th className="px-5 py-3.5 font-medium text-right">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {historyMatches.map((m) => {
                    const isP1 = m.player1Uid === profile.uid;
                    const opponent = isP1 ? m.player2Username : m.player1Username;
                    const myScore = isP1 ? m.player1Score : m.player2Score;
                    const oppScore = isP1 ? m.player2Score : m.player1Score;
                    const won = m.winnerUid === profile.uid;
                    return (
                      <tr key={m.id} className="hover:bg-white/[0.02]">
                        <td className="px-5 py-3.5 text-white">{m.tournamentName}</td>
                        <td className="px-5 py-3.5 text-[#C4C9D4]">{opponent}</td>
                        <td className="px-5 py-3.5 font-mono tabular-nums text-right text-white">
                          {myScore} - {oppScore}
                        </td>
                        <td
                          className={`px-5 py-3.5 text-right text-xs font-semibold ${
                            m.status === 'cancelled'
                              ? 'text-[#9CA3B8]'
                              : won
                              ? 'text-emerald-300'
                              : 'text-red-300'
                          }`}
                        >
                          {m.status === 'cancelled' ? 'Cancelled' : won ? 'Victory' : 'Loss'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : tab === 'notifications' ? (
        notifications.length === 0 ? (
          <EmptyPanel
            title="No Notifications"
            description="Announcements, registration confirmations, match assignments, and room alerts will appear here."
          />
        ) : (
          <div className="space-y-3">
            {notifications.map((n) => {
              const isRead = readIds.has(n.id);
              return (
                <div
                  key={n.id}
                  onClick={() => void handleMarkRead(n.id)}
                  className={`glass-panel rounded-xl p-5 cursor-pointer transition-colors ${
                    !isRead ? 'border-[#7C3AED]/45' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs text-[#9CA3B8]">
                        <Bell className="w-3.5 h-3.5 text-[#8B5CF6]" />
                        <span className="capitalize">{n.type.replace('_', ' ')}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDateTime(n.createdAt)}</span>
                        {!isRead && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#38BDF8] font-medium">Unread</span>
                          </>
                        )}
                      </div>
                      <h3 className="text-base font-semibold text-white">{n.title}</h3>
                      <p className="text-sm text-[#C4C9D4] leading-relaxed">{n.message}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="glass-panel rounded-xl p-6 sm:p-8 max-w-2xl space-y-6">
          <div className="flex items-center gap-3 border-b border-white/[0.08] pb-4">
            <User className="w-5 h-5 text-[#8B5CF6]" />
            <h2 className="font-display text-2xl font-bold text-white">Profile Settings</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="rounded-lg bg-[#0C0C14] border border-white/[0.08] p-3.5">
              <p className="text-[#9CA3B8]">Unique Username</p>
              <p className="text-white font-semibold mt-1">{profile.username}</p>
            </div>
            <div className="rounded-lg bg-[#0C0C14] border border-white/[0.08] p-3.5">
              <p className="text-[#9CA3B8]">Unique Player ID</p>
              <p className="font-mono text-white font-semibold mt-1">{profile.playerCode}</p>
            </div>
            <div className="rounded-lg bg-[#0C0C14] border border-white/[0.08] p-3.5">
              <p className="text-[#9CA3B8]">BGMI Character ID</p>
              <p className="font-mono text-white font-semibold mt-1">{profile.bgmiId}</p>
            </div>
            <div className="rounded-lg bg-[#0C0C14] border border-white/[0.08] p-3.5">
              <p className="text-[#9CA3B8]">Verified Email (Private)</p>
              <p className="text-white font-medium mt-1 truncate">
                {privateInfo?.email || firebaseUser.email}
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4 pt-2 border-t border-white/[0.08]">
            <div>
              <label className="block text-xs font-medium text-[#C4C9D4] mb-1.5">
                BGMI In-Game Name (IGN)
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={32}
                value={bgmiNameDraft}
                onChange={(e) => setBgmiNameDraft(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
              />
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
            >
              {savingProfile ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
