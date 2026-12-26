import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Calendar,
  CheckCircle2,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Swords,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  adminAdjustUserPoints,
  adminDeleteUser,
  adminSetUserStatus,
  adminUpdateSupportTicket,
  BOOTSTRAPPED_ADMIN_EMAIL,
  fetchAllAdmins,
  fetchAllSupportTickets,
  fetchAuditLogs,
  fetchLeaderboardUsers,
  fetchMatches,
  fetchTournaments,
  syncPublicStatsAdmin,
} from '../lib/firestore-service';
import {
  AdminRecord,
  AuditLog,
  Match,
  SupportTicket,
  Tournament,
  UserPublic,
} from '../types';
import { extractFriendlyError } from '../lib/firebase';
import { formatDateTime } from '../lib/validation';
import { ArenaLoader, BannerNotice, TicketStatusText } from '../components/UiPrimitives';
import { AdminTournamentsTab } from '../components/admin/AdminTournamentsTab';
import { AdminMatchesTab } from '../components/admin/AdminMatchesTab';
import { AdminSettingsTab } from '../components/admin/AdminSettingsTab';

type AdminTab =
  | 'overview'
  | 'users'
  | 'tournaments'
  | 'matches'
  | 'leaderboard'
  | 'support'
  | 'settings';

export const AdminPage: React.FC = () => {
  const {
    firebaseUser,
    adminRecord,
    isVerifiedAdmin,
    settings,
    signInWithGoogle,
    loginWithEmail,
    sendVerificationEmailAgain,
    recheckEmailVerification,
    refreshSettings,
    signOut,
  } = useAuth();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [users, setUsers] = useState<UserPublic[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const [userSearch, setUserSearch] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [statusDrafts, setStatusDrafts] = useState<Record<string, SupportTicket['status']>>({});
  const [pointDrafts, setPointDrafts] = useState<Record<string, string>>({});

  // Admin Login Form (no hardcoded passwords!)
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPass, setAdminPass] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadAll = useCallback(async () => {
    if (!isVerifiedAdmin) return;
    setLoading(true);
    try {
      const [u, t, m, tk, logs, adms] = await Promise.all([
        fetchLeaderboardUsers(200).catch(() => []),
        fetchTournaments(100).catch(() => []),
        fetchMatches(150).catch(() => []),
        fetchAllSupportTickets().catch(() => []),
        fetchAuditLogs(80).catch(() => []),
        fetchAllAdmins().catch(() => []),
      ]);
      setUsers(u);
      setTournaments(t);
      setMatches(m);
      setTickets(tk);
      setAuditLogs(logs);
      setAdmins(adms);
      await refreshSettings();
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [isVerifiedAdmin, refreshSettings]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.bgmiId.includes(q) ||
        u.bgmiName.toLowerCase().includes(q) ||
        u.playerCode.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const stats = useMemo(() => {
    const activeUsers = users.filter((u) => u.status === 'active').length;
    const upcomingTournaments = tournaments.filter(
      (t) => t.status === 'upcoming' || t.status === 'registration_open'
    ).length;
    const completedMatches = matches.filter((m) => m.status === 'completed').length;
    const totalWins = users.reduce((sum, u) => sum + (u.wins || 0), 0);
    return {
      verifiedCustomers: users.length,
      activeUsers,
      totalTournaments: tournaments.length,
      upcomingTournaments,
      completedMatches,
      totalWins,
      openTickets: tickets.filter((tk) => tk.status === 'open' || tk.status === 'in_review').length,
    };
  }, [users, tournaments, matches, tickets]);

  // Independent Admin Sign-In Gate
  if (!firebaseUser || !isVerifiedAdmin) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 space-y-6">
        <div className="glass-panel rounded-2xl p-8 space-y-5 border border-white/10">
          <div className="w-12 h-12 rounded-xl bg-[#7C3AED]/15 border border-[#7C3AED]/40 flex items-center justify-center">
            <Shield className="w-6 h-6 text-[#C4B5FD]" />
          </div>
          <div className="space-y-1">
            <h1 className="font-display text-3xl font-bold text-white">Admin Console Access</h1>
            <p className="text-sm text-[#9CA3B8]">
              Protected console for authorized administrators only. Public admin registration is permanently disabled.
            </p>
          </div>

          {firebaseUser && !isVerifiedAdmin && (
            firebaseUser.email?.trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL && !firebaseUser.emailVerified ? (
              <div className="space-y-3">
                <BannerNotice
                  tone="info"
                  message="This admin email is recognized! Please verify your email inbox (or sign in with Google) to unlock the Admin Console."
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={async () => {
                      setAuthBusy(true);
                      setError('');
                      setNotice('');
                      try {
                        await sendVerificationEmailAgain();
                        setNotice('Verification email sent. Check your inbox and spam folder.');
                      } catch (err) {
                        setError(extractFriendlyError(err));
                      } finally {
                        setAuthBusy(false);
                      }
                    }}
                    className="py-2 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-medium text-white"
                  >
                    Send Verification Email
                  </button>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={async () => {
                      setAuthBusy(true);
                      setError('');
                      setNotice('');
                      try {
                        const verified = await recheckEmailVerification();
                        if (!verified) {
                          setError('Email is not verified yet. Open the link in your inbox or use Google Sign-In.');
                        }
                      } catch (err) {
                        setError(extractFriendlyError(err));
                      } finally {
                        setAuthBusy(false);
                      }
                    }}
                    className="py-2 px-3 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-xs font-semibold text-white"
                  >
                    Check Verification
                  </button>
                </div>
              </div>
            ) : (
              <BannerNotice
                tone="error"
                message={`Signed in as ${firebaseUser.email || 'unknown'}, which does not have verified administrator privileges.`}
              />
            )
          )}
          {notice && <BannerNotice tone="success" message={notice} onDismiss={() => setNotice('')} />}
          {error && <BannerNotice tone="error" message={error} onDismiss={() => setError('')} />}

          <button
            type="button"
            disabled={authBusy}
            onClick={async () => {
              setAuthBusy(true);
              setError('');
              try {
                await signInWithGoogle();
              } catch (err) {
                setError(extractFriendlyError(err));
              } finally {
                setAuthBusy(false);
              }
            }}
            className="w-full py-2.5 rounded-lg bg-white text-[#07070B] hover:bg-zinc-100 text-sm font-semibold transition-colors"
          >
            Sign In with Authorized Google Account
          </button>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setAuthBusy(true);
              setError('');
              try {
                await loginWithEmail(adminEmail, adminPass);
              } catch (err) {
                setError(extractFriendlyError(err));
              } finally {
                setAuthBusy(false);
              }
            }}
            className="space-y-3 pt-2 border-t border-white/[0.08]"
          >
            <input
              type="email"
              required
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              placeholder="Admin email"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white"
            />
            <input
              type="password"
              required
              value={adminPass}
              onChange={(e) => setAdminPass(e.target.value)}
              placeholder="Password"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white"
            />
            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold"
            >
              Sign In
            </button>
          </form>

          {firebaseUser && (
            <button
              type="button"
              onClick={() => void signOut()}
              className="w-full text-xs text-[#9CA3B8] hover:text-white"
            >
              Sign out current account
            </button>
          )}
        </div>
      </div>
    );
  }

  const NAV_ITEMS: { key: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'users', label: 'Users', icon: Users },
    { key: 'tournaments', label: 'Tournaments', icon: Calendar },
    { key: 'matches', label: 'Matches', icon: Swords },
    { key: 'leaderboard', label: 'Leaderboard', icon: Trophy },
    { key: 'support', label: `Support (${stats.openTickets})`, icon: LifeBuoy },
    { key: 'settings', label: 'Settings & Logs', icon: Settings },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-8">
        {/* Admin Sidebar */}
        <aside className="space-y-4">
          <div className="glass-panel rounded-xl p-5 space-y-1">
            <p className="text-xs font-medium text-[#C4B5FD]">Admin Console</p>
            <p className="text-sm font-semibold text-white truncate">
              {adminRecord?.displayName || 'Administrator'}
            </p>
            <p className="text-[11px] font-mono text-[#9CA3B8] capitalize">
              {adminRecord?.role.replace('_', ' ')}
            </p>
          </div>

          <nav className="glass-panel rounded-xl p-2 flex lg:flex-col gap-1 overflow-x-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-[#9CA3B8] hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => void signOut()}
            className="hidden lg:flex w-full items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs text-[#E5E7EB]"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </aside>

        {/* Main Admin Content */}
        <div className="space-y-6 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-white capitalize">
              {tab === 'settings' ? 'Website Settings & Security' : tab}
            </h1>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs text-[#E5E7EB]"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh Data
            </button>
          </div>

          {error && <BannerNotice tone="error" message={error} onDismiss={() => setError('')} />}
          {notice && <BannerNotice tone="success" message={notice} onDismiss={() => setNotice('')} />}

          {loading ? (
            <ArenaLoader label="Loading admin console" />
          ) : tab === 'overview' ? (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {[
                  { label: 'Verified Customers', value: stats.verifiedCustomers },
                  { label: 'Active Accounts', value: stats.activeUsers },
                  { label: 'Total Tournaments', value: stats.totalTournaments },
                  { label: 'Upcoming Brackets', value: stats.upcomingTournaments },
                  { label: 'Completed Matches', value: stats.completedMatches },
                  { label: 'Total Recorded Wins', value: stats.totalWins },
                ].map((kpi) => (
                  <div key={kpi.label} className="glass-panel rounded-xl p-5">
                    <p className="text-xs text-[#9CA3B8]">{kpi.label}</p>
                    <p className="font-display text-4xl font-bold text-white tabular-nums mt-1">
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>
              <div className="glass-panel rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-white">Sync Public Counter Snapshot</h2>
                  <p className="text-xs text-[#9CA3B8]">
                    Reconciles the atomic verified customer counter with live database counts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await syncPublicStatsAdmin();
                      setNotice('Public stats snapshot synchronized.');
                    } catch (err) {
                      setError(extractFriendlyError(err));
                    }
                  }}
                  className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold"
                >
                  Sync Counters Now
                </button>
              </div>
            </div>
          ) : tab === 'users' ? (
            <div className="space-y-4">
              <div className="relative max-w-sm">
                <Search className="w-4 h-4 text-[#9CA3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search username or BGMI ID"
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white"
                />
              </div>
              <div className="glass-panel rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-white/[0.08] text-[#9CA3B8]">
                      <tr>
                        <th className="px-5 py-3 font-medium">Player</th>
                        <th className="px-5 py-3 font-medium">BGMI ID</th>
                        <th className="px-5 py-3 font-medium">Joined</th>
                        <th className="px-5 py-3 font-medium">Status</th>
                        <th className="px-5 py-3 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {filteredUsers.map((u) => (
                        <tr key={u.uid} className="hover:bg-white/[0.02]">
                          <td className="px-5 py-3.5">
                            <div className="font-semibold text-white">{u.username}</div>
                            <div className="text-[#9CA3B8] font-mono">{u.playerCode}</div>
                          </td>
                          <td className="px-5 py-3.5 font-mono text-[#C4C9D4]">{u.bgmiId}</td>
                          <td className="px-5 py-3.5 text-[#9CA3B8]">{formatDateTime(u.createdAt)}</td>
                          <td className="px-5 py-3.5">
                            <span className={u.status === 'active' ? 'text-emerald-300' : 'text-red-300'}>
                              {u.status}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await adminSetUserStatus(
                                    u.uid,
                                    u.status === 'active' ? 'blocked' : 'active',
                                    u.username
                                  );
                                  setNotice(`Updated ${u.username}.`);
                                  await loadAll();
                                } catch (err) {
                                  setError(extractFriendlyError(err));
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-white/5 hover:bg-white/10 text-amber-200"
                            >
                              {u.status === 'active' ? (
                                <>
                                  <Ban className="w-3.5 h-3.5" /> Block
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5" /> Unblock
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await adminDeleteUser(u);
                                  setNotice(`Deleted ${u.username}.`);
                                  await loadAll();
                                } catch (err) {
                                  setError(extractFriendlyError(err));
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-red-500/10 hover:bg-red-500/20 text-red-300"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : tab === 'tournaments' ? (
            <AdminTournamentsTab
              tournaments={tournaments}
              defaultRules={settings.rulesText}
              onRefresh={loadAll}
              onError={setError}
              onNotice={setNotice}
            />
          ) : tab === 'matches' ? (
            <AdminMatchesTab
              tournaments={tournaments}
              users={users}
              matches={matches}
              onRefresh={loadAll}
              onError={setError}
              onNotice={setNotice}
            />
          ) : tab === 'leaderboard' ? (
            <div className="glass-panel rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/[0.08] text-[#9CA3B8]">
                    <tr>
                      <th className="px-5 py-3 font-medium">Rank</th>
                      <th className="px-5 py-3 font-medium">Player</th>
                      <th className="px-5 py-3 font-medium">W / L</th>
                      <th className="px-5 py-3 font-medium">Points</th>
                      <th className="px-5 py-3 font-medium text-right">Adjust Points</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {users.map((u, idx) => (
                      <tr key={u.uid} className="hover:bg-white/[0.02]">
                        <td className="px-5 py-3 font-mono text-[#C4B5FD]">#{idx + 1}</td>
                        <td className="px-5 py-3 font-semibold text-white">{u.username}</td>
                        <td className="px-5 py-3 font-mono tabular-nums text-[#C4C9D4]">
                          {u.wins}W / {u.losses}L
                        </td>
                        <td className="px-5 py-3 font-mono tabular-nums text-white font-bold">
                          {u.points}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <input
                              type="number"
                              min={0}
                              value={pointDrafts[u.uid] ?? String(u.points)}
                              onChange={(e) =>
                                setPointDrafts((p) => ({ ...p, [u.uid]: e.target.value }))
                              }
                              className="w-20 px-2 py-1 rounded bg-[#0C0C14] border border-white/10 font-mono text-white"
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await adminAdjustUserPoints(
                                    u.uid,
                                    Number(pointDrafts[u.uid] ?? u.points),
                                    u.username
                                  );
                                  setNotice(`Updated points for ${u.username}.`);
                                  await loadAll();
                                } catch (err) {
                                  setError(extractFriendlyError(err));
                                }
                              }}
                              className="px-2.5 py-1 rounded bg-[#7C3AED] text-white font-medium"
                            >
                              Save
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : tab === 'support' ? (
            <div className="space-y-4">
              {tickets.length === 0 ? (
                <div className="glass-panel rounded-xl p-8 text-center text-sm text-[#9CA3B8]">
                  No support tickets or match disputes submitted yet.
                </div>
              ) : (
                tickets.map((tk) => (
                  <div key={tk.id} className="glass-panel rounded-xl p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9CA3B8]">
                      <span>
                        <span className="text-white font-semibold">{tk.username}</span> ({tk.bgmiId || 'No ID'}) ·{' '}
                        <span className="capitalize">{tk.category.replace('_', ' ')}</span> ·{' '}
                        {formatDateTime(tk.createdAt)}
                      </span>
                      <TicketStatusText status={tk.status} />
                    </div>
                    <h3 className="text-base font-semibold text-white">{tk.subject}</h3>
                    <p className="text-xs text-[#C4C9D4] leading-relaxed">{tk.message}</p>
                    {tk.matchId && (
                      <p className="text-xs font-mono text-[#38BDF8]">Match ID: {tk.matchId}</p>
                    )}
                    <div className="grid grid-cols-1 md:grid-cols-[160px_1fr_auto] gap-3 pt-2 border-t border-white/[0.07]">
                      <select
                        value={statusDrafts[tk.id] ?? tk.status}
                        onChange={(e) =>
                          setStatusDrafts((p) => ({
                            ...p,
                            [tk.id]: e.target.value as SupportTicket['status'],
                          }))
                        }
                        className="px-3 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-xs text-white"
                      >
                        <option value="open">Open</option>
                        <option value="in_review">In Review</option>
                        <option value="resolved">Resolved</option>
                        <option value="closed">Closed</option>
                      </select>
                      <input
                        type="text"
                        value={replyDrafts[tk.id] ?? tk.adminReply ?? ''}
                        onChange={(e) =>
                          setReplyDrafts((p) => ({ ...p, [tk.id]: e.target.value }))
                        }
                        placeholder="Write admin response..."
                        className="px-3 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await adminUpdateSupportTicket(
                              tk.id,
                              statusDrafts[tk.id] ?? tk.status,
                              replyDrafts[tk.id] ?? tk.adminReply ?? ''
                            );
                            setNotice(`Updated ticket "${tk.subject}".`);
                            await loadAll();
                          } catch (err) {
                            setError(extractFriendlyError(err));
                          }
                        }}
                        className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold"
                      >
                        Update
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <AdminSettingsTab
              settings={settings}
              admins={admins}
              auditLogs={auditLogs}
              isSuperAdmin={adminRecord?.role === 'super_admin'}
              onRefresh={loadAll}
              onError={setError}
              onNotice={setNotice}
            />
          )}
        </div>
      </div>
    </div>
  );
};
