import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, Clock, Copy, KeyRound, Search, Trophy, Users, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Tournament, TournamentRegistration, TournamentRoomSecrets, TournamentStatus } from '../types';
import {
  fetchMyRegistrations,
  fetchTournamentRegistrations,
  fetchTournamentRoomSecrets,
  fetchTournaments,
  registerForTournament,
} from '../lib/firestore-service';
import { useAuth } from '../context/AuthContext';
import { extractFriendlyError } from '../lib/firebase';
import { getMapImage } from '../lib/validation';
import {
  ArenaLoader,
  BannerNotice,
  EmptyPanel,
  SafeImage,
  TournamentStatusText,
} from '../components/UiPrimitives';

interface TournamentsPageProps {
  initialSelected?: Tournament | null;
  onClearInitialSelected?: () => void;
  onOpenAuth: () => void;
}

const FILTERS: { key: 'all' | TournamentStatus; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'registration_open', label: 'Open' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'ongoing', label: 'Ongoing' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
];

export const TournamentsPage: React.FC<TournamentsPageProps> = ({
  initialSelected,
  onClearInitialSelected,
  onOpenAuth,
}) => {
  const { firebaseUser, profile, settings, isVerifiedAdmin, needsEmailVerification, needsOnboarding } = useAuth();
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [myRegIds, setMyRegIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | TournamentStatus>('all');
  const [queryText, setQueryText] = useState('');

  const [selected, setSelected] = useState<Tournament | null>(initialSelected ?? null);
  const [participants, setParticipants] = useState<TournamentRegistration[]>([]);
  const [loadingParticipants, setLoadingParticipants] = useState(false);
  const [roomSecretsMap, setRoomSecretsMap] = useState<Record<string, TournamentRoomSecrets | null>>({});
  const [loadingRoom, setLoadingRoom] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleRevealTournamentRoom = async (t: Tournament) => {
    setError('');
    setNotice('');
    setLoadingRoom(true);
    try {
      const sec = await fetchTournamentRoomSecrets(t.id);
      setRoomSecretsMap((prev) => ({ ...prev, [t.id]: sec }));
      if (!sec) setNotice('Room ID & Password have not been posted yet.');
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setLoadingRoom(false);
    }
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchTournaments(80);
      setTournaments(list);
      if (firebaseUser && profile) {
        const myRegs = await fetchMyRegistrations(firebaseUser.uid).catch(() => []);
        setMyRegIds(new Set(myRegs.map((r) => r.tournamentId)));
      }
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, profile]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (initialSelected) {
      setSelected(initialSelected);
      onClearInitialSelected?.();
    }
  }, [initialSelected, onClearInitialSelected]);

  useEffect(() => {
    if (!selected) return;
    let active = true;
    setLoadingParticipants(true);
    fetchTournamentRegistrations(selected.id)
      .then((rows) => {
        if (active) setParticipants(rows);
      })
      .catch(() => {
        if (active) setParticipants([]);
      })
      .finally(() => {
        if (active) setLoadingParticipants(false);
      });
    return () => {
      active = false;
    };
  }, [selected]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return tournaments.filter((t) => {
      if (filter !== 'all' && t.status !== filter) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q) ||
        t.mapName.toLowerCase().includes(q)
      );
    });
  }, [tournaments, filter, queryText]);

  const handleRegister = async (t: Tournament) => {
    setError('');
    setNotice('');
    if (!firebaseUser || needsEmailVerification || needsOnboarding || !profile) {
      onOpenAuth();
      return;
    }
    if (settings.maintenanceMode) {
      setError('The platform is currently in maintenance mode.');
      return;
    }
    if (t.status !== 'registration_open') {
      setError('Registration is not currently open for this tournament.');
      return;
    }
    if (t.registeredCount >= t.maxParticipants) {
      setError('All slots for this tournament are full.');
      return;
    }
    setRegistering(true);
    try {
      await registerForTournament(t, profile);
      setNotice(`Registered for ${t.name}. Confirmation added to your notifications.`);
      await loadData();
      const updatedRegs = await fetchTournamentRegistrations(t.id);
      setParticipants(updatedRegs);
      setSelected((prev) =>
        prev && prev.id === t.id ? { ...prev, registeredCount: prev.registeredCount + 1 } : prev
      );
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setRegistering(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 border-b border-white/[0.08] pb-6">
        <div className="space-y-1.5">
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white">
            Daily 1v1 Tournaments
          </h1>
          <p className="text-sm text-[#9CA3B8]">
            Browse scheduled free-entry brackets, check available slots, and lock in your spot.
          </p>
        </div>
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#9CA3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search name, code, or map"
            className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#7C3AED]"
          />
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              filter === f.key
                ? 'bg-[#7C3AED] text-white'
                : 'bg-[#0C0C14] border border-white/[0.08] text-[#9CA3B8] hover:text-white'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && <BannerNotice tone="error" message={error} onDismiss={() => setError('')} />}
      {notice && <BannerNotice tone="success" message={notice} onDismiss={() => setNotice('')} />}

      {loading ? (
        <ArenaLoader label="Loading tournament brackets" />
      ) : filtered.length === 0 ? (
        <EmptyPanel
          title="No Matching Tournaments"
          description="No tournaments match your current filter. Check back once an administrator schedules the next bracket."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((t) => {
            const isRegistered = myRegIds.has(t.id);
            const slotsLeft = Math.max(0, t.maxParticipants - t.registeredCount);
            const fillPct = Math.min(100, (t.registeredCount / Math.max(1, t.maxParticipants)) * 100);
            return (
              <article
                key={t.id}
                onClick={() => setSelected(t)}
                className="glass-panel glass-panel-hover rounded-xl overflow-hidden cursor-pointer flex flex-col"
              >
                <div className="relative aspect-[16/9]">
                  <SafeImage
                    src={getMapImage(t.mapName)}
                    alt={`${t.mapName} TDM arena`}
                    fallbackTitle={t.mapName}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#11111D] via-transparent to-transparent" />
                </div>
                <div className="p-5 flex-1 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-[#9CA3B8] min-w-0">
                      <TournamentStatusText status={t.status} />
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[#C4C9D4]">{t.code}</span>
                    </div>
                    {isRegistered && <span className="text-emerald-300 font-medium shrink-0">Joined</span>}
                  </div>
                  <h2 className="font-display text-2xl font-bold text-white leading-tight">{t.name}</h2>
                  <p className="text-xs text-[#9CA3B8] line-clamp-2 leading-relaxed">{t.description}</p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#C4C9D4] tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#8B5CF6]" /> {t.date}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#38BDF8]" /> {t.startTime}
                    </span>
                    <span>{t.mapName}</span>
                  </div>
                  <div className="mt-auto pt-3 border-t border-white/[0.07] space-y-2">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="text-[#9CA3B8]">
                        {t.registeredCount} / {t.maxParticipants} slots filled
                      </span>
                      <span className="text-white font-medium">{slotsLeft} open</span>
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

      {/* Tournament Details Modal */}
      <AnimatePresence>
        {selected && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18 }}
              className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto glass-panel rounded-2xl border border-white/10"
            >
              <div className="relative aspect-[16/9] max-h-72 w-full overflow-hidden bg-black">
                <SafeImage
                  src={getMapImage(selected.mapName)}
                  alt={`${selected.name} — 1v1 TDM`}
                  className="w-full h-full object-cover object-center"
                />
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="absolute top-3 right-3 p-2 rounded-lg bg-black/65 text-white hover:bg-black/85 transition-colors"
                  aria-label="Close tournament details"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="px-6 pt-5 space-y-1">
                <div className="flex items-center gap-2 text-xs text-[#C4C9D4]">
                  <TournamentStatusText status={selected.status} />
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{selected.code}</span>
                  <span aria-hidden="true">·</span>
                  <span>Free Entry</span>
                </div>
                <h2 className="font-display text-3xl font-bold text-white">{selected.name}</h2>
              </div>

              <div className="p-6 space-y-6">
                <p className="text-sm text-[#C4C9D4] leading-relaxed">{selected.description}</p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-y border-white/[0.08] py-4 text-xs">
                  <div>
                    <p className="text-[#9CA3B8]">Date</p>
                    <p className="text-white font-medium mt-1 tabular-nums">{selected.date}</p>
                  </div>
                  <div>
                    <p className="text-[#9CA3B8]">Start Time</p>
                    <p className="text-white font-medium mt-1 tabular-nums">{selected.startTime}</p>
                  </div>
                  <div>
                    <p className="text-[#9CA3B8]">Map & Loadout</p>
                    <p className="text-white font-medium mt-1">
                      {selected.mapName} · {selected.weaponRule}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#9CA3B8]">Slots</p>
                    <p className="text-white font-medium mt-1 tabular-nums">
                      {selected.registeredCount} / {selected.maxParticipants}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#C4B5FD]">
                    <Trophy className="w-4 h-4" />
                    <span>Recognition / Non-Cash Reward</span>
                  </div>
                  <p className="text-sm text-white">{selected.rewardTitle}</p>
                  {selected.winnerUsername && (
                    <p className="text-sm text-emerald-300 font-medium pt-1">
                      Tournament Winner: {selected.winnerUsername}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <h3 className="text-xs font-semibold text-[#C4C9D4]">Rules</h3>
                  <p className="text-xs text-[#9CA3B8] whitespace-pre-line leading-relaxed">
                    {selected.rulesText || settings.rulesText}
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#C4C9D4] inline-flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" /> Registered Players ({participants.length})
                    </span>
                  </div>
                  {loadingParticipants ? (
                    <p className="text-xs text-[#9CA3B8]">Loading roster...</p>
                  ) : participants.length === 0 ? (
                    <p className="text-xs text-[#9CA3B8]">No players registered yet. Be the first.</p>
                  ) : (
                    <div className="max-h-40 overflow-y-auto divide-y divide-white/[0.06] border border-white/[0.08] rounded-lg px-3">
                      {participants.map((p) => (
                        <div key={p.uid} className="py-2 flex items-center justify-between text-xs">
                          <span className="text-white font-medium">
                            {p.username}{' '}
                            <span className="text-[#9CA3B8] font-normal">({p.bgmiName})</span>
                          </span>
                          <span className="font-mono text-[#9CA3B8] tabular-nums">{p.status}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Private Room ID & Password Vault (registered players & admins only) */}
                {(myRegIds.has(selected.id) || isVerifiedAdmin) && (
                  <div className="space-y-2 rounded-xl bg-[#0C0C14] border border-[#38BDF8]/30 p-4">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#38BDF8] inline-flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5" /> Tournament Room ID & Password
                      </span>
                      {!roomSecretsMap[selected.id] && (
                        <button
                          type="button"
                          disabled={loadingRoom || !selected.hasRoomSecrets}
                          onClick={() => void handleRevealTournamentRoom(selected)}
                          className="text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-white/[0.08] disabled:text-[#9CA3B8] px-3 py-1 rounded-md transition-colors"
                        >
                          {!selected.hasRoomSecrets
                            ? 'Awaiting ID & Pass'
                            : loadingRoom
                            ? 'Loading...'
                            : 'View ID & Pass'}
                        </button>
                      )}
                    </div>
                    {roomSecretsMap[selected.id] && (
                      <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/[0.08] text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <span className="text-[#9CA3B8] block">Room ID</span>
                            <span className="font-mono font-bold text-white text-sm tabular-nums">
                              {roomSecretsMap[selected.id]!.roomId}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard.writeText(roomSecretsMap[selected.id]!.roomId);
                              setNotice('Room ID copied.');
                            }}
                            className="text-[#38BDF8] hover:text-sky-300"
                            aria-label="Copy Room ID"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <span className="text-[#9CA3B8] block">Password</span>
                            <span className="font-mono font-bold text-white text-sm tabular-nums">
                              {roomSecretsMap[selected.id]!.roomPassword}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard.writeText(roomSecretsMap[selected.id]!.roomPassword);
                              setNotice('Room password copied.');
                            }}
                            className="text-[#38BDF8] hover:text-sky-300"
                            aria-label="Copy Room Password"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="px-4 py-2.5 rounded-lg text-sm text-[#9CA3B8] hover:text-white hover:bg-white/5 transition-colors"
                  >
                    Close
                  </button>
                  {myRegIds.has(selected.id) ? (
                    <span className="px-5 py-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-sm font-medium">
                      Already Registered
                    </span>
                  ) : selected.status === 'registration_open' &&
                    selected.registeredCount < selected.maxParticipants ? (
                    <button
                      type="button"
                      disabled={registering}
                      onClick={() => void handleRegister(selected)}
                      className="px-6 py-2.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
                    >
                      {registering ? 'Locking Slot...' : 'Register Free'}
                    </button>
                  ) : (
                    <span className="px-5 py-2.5 rounded-lg bg-white/[0.06] text-[#9CA3B8] text-sm">
                      {selected.registeredCount >= selected.maxParticipants
                        ? 'Slots Full'
                        : 'Registration Closed'}
                    </span>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
