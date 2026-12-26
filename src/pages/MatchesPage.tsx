import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Copy, KeyRound, Lock, Swords } from 'lucide-react';
import { Match, MatchResult, MatchRoomSecrets } from '../types';
import {
  fetchMatches,
  fetchMatchResults,
  fetchMatchRoomSecrets,
} from '../lib/firestore-service';
import { useAuth } from '../context/AuthContext';
import { extractFriendlyError } from '../lib/firebase';
import { ArenaLoader, BannerNotice, EmptyPanel, MatchStatusText } from '../components/UiPrimitives';

export const MatchesPage: React.FC = () => {
  const { firebaseUser, isVerifiedAdmin } = useAuth();
  const [matches, setMatches] = useState<Match[]>([]);
  const [results, setResults] = useState<MatchResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'active' | 'completed' | 'results'>('active');
  const [unlockedSecrets, setUnlockedSecrets] = useState<Record<string, MatchRoomSecrets | null>>({});
  const [loadingSecretId, setLoadingSecretId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [m, r] = await Promise.all([fetchMatches(100), fetchMatchResults(80)]);
      setMatches(m);
      setResults(r);
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const activeMatches = useMemo(
    () => matches.filter((m) => m.status !== 'completed' && m.status !== 'cancelled'),
    [matches]
  );
  const completedMatches = useMemo(
    () => matches.filter((m) => m.status === 'completed' || m.status === 'cancelled'),
    [matches]
  );

  const handleRevealRoom = async (match: Match) => {
    setError('');
    setNotice('');
    setLoadingSecretId(match.id);
    try {
      const sec = await fetchMatchRoomSecrets(match.id);
      setUnlockedSecrets((prev) => ({ ...prev, [match.id]: sec }));
      if (!sec) {
        setNotice('Room credentials have not been posted by the admin yet.');
      }
    } catch (err) {
      setError(extractFriendlyError(err, 'Only assigned participants and admins can view room credentials.'));
    } finally {
      setLoadingSecretId(null);
    }
  };

  const copyText = (val: string, label: string) => {
    void navigator.clipboard.writeText(val);
    setNotice(`${label} copied to clipboard.`);
  };

  const listToRender = tab === 'active' ? activeMatches : completedMatches;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
        <div className="space-y-1.5">
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white">
            1v1 Matches & Results
          </h1>
          <p className="text-sm text-[#9CA3B8]">
            Scheduled pairings and official winners. Custom room IDs and passwords unlock strictly for assigned players.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0C0C14] border border-white/[0.08] w-fit">
          {[
            { key: 'active', label: `Live & Upcoming (${activeMatches.length})` },
            { key: 'completed', label: `History (${completedMatches.length})` },
            { key: 'results', label: `Winners (${results.length})` },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key as typeof tab)}
              className={`px-3.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                tab === item.key ? 'bg-[#7C3AED] text-white' : 'text-[#9CA3B8] hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {error && <BannerNotice tone="error" message={error} onDismiss={() => setError('')} />}
      {notice && <BannerNotice tone="info" message={notice} onDismiss={() => setNotice('')} />}

      {loading ? (
        <ArenaLoader label="Loading match schedule" />
      ) : tab === 'results' ? (
        results.length === 0 ? (
          <EmptyPanel
            title="No Results Published Yet"
            description="Official 1v1 match winners declared by administrators will appear here."
          />
        ) : (
          <div className="glass-panel rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] text-xs text-[#9CA3B8]">
                  <tr>
                    <th className="px-5 py-3.5 font-medium">Tournament</th>
                    <th className="px-5 py-3.5 font-medium">Winner</th>
                    <th className="px-5 py-3.5 font-medium">Opponent</th>
                    <th className="px-5 py-3.5 font-medium text-right">Score</th>
                    <th className="px-5 py-3.5 font-medium text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {results.map((r) => (
                    <tr key={r.id} className="hover:bg-white/[0.02]">
                      <td className="px-5 py-3.5 text-[#C4C9D4]">{r.tournamentName}</td>
                      <td className="px-5 py-3.5 text-emerald-300 font-semibold">{r.winnerUsername}</td>
                      <td className="px-5 py-3.5 text-[#9CA3B8]">{r.loserUsername}</td>
                      <td className="px-5 py-3.5 font-mono tabular-nums text-right text-white">
                        {r.winnerScore} - {r.loserScore}
                      </td>
                      <td className="px-5 py-3.5 font-mono tabular-nums text-right text-[#C4B5FD]">
                        +{r.pointsAwarded}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : listToRender.length === 0 ? (
        <EmptyPanel
          title={tab === 'active' ? 'No Upcoming Matches' : 'No Completed Matches Yet'}
          description="Matches created and assigned from the Admin Panel will appear here automatically."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {listToRender.map((m) => {
            const isParticipant = Boolean(
              firebaseUser && (m.player1Uid === firebaseUser.uid || m.player2Uid === firebaseUser.uid)
            );
            const canAccessRoom = isParticipant || isVerifiedAdmin;
            const revealed = unlockedSecrets[m.id];

            return (
              <div key={m.id} className="glass-panel rounded-xl p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs text-[#9CA3B8]">
                  <span className="truncate">
                    {m.tournamentName} · {m.roundLabel}
                  </span>
                  <MatchStatusText status={m.status} />
                </div>

                {/* Versus row */}
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 py-3 border-y border-white/[0.07]">
                  <div className="min-w-0">
                    <p
                      className={`font-display text-2xl font-bold truncate ${
                        m.winnerUid === m.player1Uid ? 'text-emerald-300' : 'text-white'
                      }`}
                    >
                      {m.player1Username}
                    </p>
                    <p className="text-[11px] font-mono text-[#9CA3B8] tabular-nums">
                      Score: {m.player1Score}
                    </p>
                  </div>
                  <div className="flex flex-col items-center">
                    <Swords className="w-5 h-5 text-[#8B5CF6]" />
                    <span className="text-[10px] font-mono text-[#6B7280] mt-0.5">1v1</span>
                  </div>
                  <div className="min-w-0 text-right">
                    <p
                      className={`font-display text-2xl font-bold truncate ${
                        m.winnerUid === m.player2Uid ? 'text-emerald-300' : 'text-white'
                      }`}
                    >
                      {m.player2Username}
                    </p>
                    <p className="text-[11px] font-mono text-[#9CA3B8] tabular-nums">
                      Score: {m.player2Score}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#9CA3B8]">
                  <span className="tabular-nums">Scheduled: {m.scheduledTime || 'TBA'}</span>
                  <span className="font-mono tabular-nums text-[#C4B5FD]">
                    Reward: {m.pointsAwarded} pts
                  </span>
                </div>

                {m.winnerUsername && (
                  <p className="text-xs font-medium text-emerald-300">
                    Official Winner: {m.winnerUsername}
                  </p>
                )}

                {/* Private Room Vault */}
                {m.status !== 'completed' && m.status !== 'cancelled' && (
                  <div className="pt-2">
                    {!canAccessRoom ? (
                      <div className="flex items-center gap-2 text-xs text-[#9CA3B8] rounded-lg bg-[#0C0C14] border border-white/[0.06] px-3.5 py-2.5">
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>Room ID and password are visible only to assigned players and admins.</span>
                      </div>
                    ) : revealed ? (
                      <div className="grid grid-cols-2 gap-3 rounded-lg bg-[#0C0C14] border border-[#38BDF8]/30 p-3.5 text-xs">
                        <div className="space-y-1">
                          <span className="text-[#9CA3B8]">Room ID</span>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-bold text-white text-sm tabular-nums">
                              {revealed.roomId}
                            </span>
                            <button
                              type="button"
                              onClick={() => copyText(revealed.roomId, 'Room ID')}
                              className="text-[#38BDF8] hover:text-sky-300"
                              aria-label="Copy Room ID"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <span className="text-[#9CA3B8]">Password</span>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-bold text-white text-sm tabular-nums">
                              {revealed.roomPassword}
                            </span>
                            <button
                              type="button"
                              onClick={() => copyText(revealed.roomPassword, 'Room password')}
                              className="text-[#38BDF8] hover:text-sky-300"
                              aria-label="Copy Room Password"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={loadingSecretId === m.id || !m.hasRoomSecrets}
                        onClick={() => void handleRevealRoom(m)}
                        className="w-full py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-white/[0.06] disabled:text-[#9CA3B8] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        {!m.hasRoomSecrets
                          ? 'Awaiting Room Credentials'
                          : loadingSecretId === m.id
                          ? 'Unlocking Vault...'
                          : 'View Private Room Credentials'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
