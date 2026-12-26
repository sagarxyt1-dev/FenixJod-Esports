import React, { useEffect, useMemo, useState } from 'react';
import { Search, Trophy } from 'lucide-react';
import { UserPublic } from '../types';
import { fetchLeaderboardUsers } from '../lib/firestore-service';
import { extractFriendlyError } from '../lib/firebase';
import { ArenaLoader, BannerNotice, EmptyPanel } from '../components/UiPrimitives';

export const LeaderboardPage: React.FC = () => {
  const [players, setPlayers] = useState<UserPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchLeaderboardUsers(100)
      .then((rows) => {
        if (active) setPlayers(rows);
      })
      .catch((err) => {
        if (active) setError(extractFriendlyError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return players;
    return players.filter(
      (p) =>
        p.username.toLowerCase().includes(q) ||
        p.bgmiId.includes(q) ||
        p.playerCode.toLowerCase().includes(q) ||
        p.bgmiName.toLowerCase().includes(q)
    );
  }, [players, search]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
        <div className="space-y-1.5">
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white">
            Leaderboard
          </h1>
          <p className="text-sm text-[#9CA3B8]">
            Official rankings of verified competitors ordered by tournament points and total wins.
          </p>
        </div>
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#9CA3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search username or BGMI ID"
            className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#7C3AED]"
          />
        </div>
      </div>

      {error && <BannerNotice tone="error" message={error} onDismiss={() => setError('')} />}

      {loading ? (
        <ArenaLoader label="Loading rankings" />
      ) : players.length === 0 ? (
        <EmptyPanel
          title="No Verified Players Yet"
          description="Once verified players register and complete matches, official rankings will populate here."
        />
      ) : (
        <>
          {/* Top 3 Highlight */}
          {!search.trim() && players.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {players.slice(0, 3).map((p, idx) => {
                const winRate =
                  p.matchesPlayed > 0 ? Math.round((p.wins / p.matchesPlayed) * 100) : 0;
                return (
                  <div
                    key={p.uid}
                    className={`glass-panel rounded-xl p-6 space-y-3 ${
                      idx === 0 ? 'border-[#7C3AED]/50' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs text-[#9CA3B8]">
                      <span className="font-mono font-semibold text-[#C4B5FD]">
                        Rank #{idx + 1}
                      </span>
                      {idx === 0 && <Trophy className="w-4 h-4 text-[#38BDF8]" />}
                    </div>
                    <div>
                      <h2 className="font-display text-3xl font-bold text-white truncate">
                        {p.username}
                      </h2>
                      <p className="text-xs text-[#9CA3B8] truncate">{p.bgmiName}</p>
                    </div>
                    <div className="flex items-end justify-between pt-2 border-t border-white/[0.07] tabular-nums">
                      <div>
                        <p className="text-[11px] text-[#9CA3B8]">Points</p>
                        <p className="font-mono text-xl font-bold text-white">{p.points}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[11px] text-[#9CA3B8]">Win Rate</p>
                        <p className="font-mono text-sm font-semibold text-emerald-300">
                          {winRate}% ({p.wins}W/{p.losses}L)
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Full table */}
          <div className="glass-panel rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] text-xs text-[#9CA3B8]">
                  <tr>
                    <th className="px-5 py-3.5 font-medium">Rank</th>
                    <th className="px-5 py-3.5 font-medium">Player</th>
                    <th className="px-5 py-3.5 font-medium">Player ID</th>
                    <th className="px-5 py-3.5 font-medium text-right">Played</th>
                    <th className="px-5 py-3.5 font-medium text-right">Wins</th>
                    <th className="px-5 py-3.5 font-medium text-right">Losses</th>
                    <th className="px-5 py-3.5 font-medium text-right">Win Rate</th>
                    <th className="px-5 py-3.5 font-medium text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {filtered.map((p) => {
                    const rank = players.findIndex((x) => x.uid === p.uid) + 1;
                    const winRate =
                      p.matchesPlayed > 0 ? `${Math.round((p.wins / p.matchesPlayed) * 100)}%` : '0%';
                    return (
                      <tr key={p.uid} className="hover:bg-white/[0.02]">
                        <td className="px-5 py-3.5 font-mono tabular-nums text-[#C4B5FD] font-semibold">
                          #{rank}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-white">{p.username}</div>
                          <div className="text-xs text-[#9CA3B8]">{p.bgmiName}</div>
                        </td>
                        <td className="px-5 py-3.5 font-mono text-xs text-[#9CA3B8] tabular-nums">
                          {p.playerCode}
                        </td>
                        <td className="px-5 py-3.5 font-mono tabular-nums text-right text-[#C4C9D4]">
                          {p.matchesPlayed}
                        </td>
                        <td className="px-5 py-3.5 font-mono tabular-nums text-right text-emerald-300">
                          {p.wins}
                        </td>
                        <td className="px-5 py-3.5 font-mono tabular-nums text-right text-[#9CA3B8]">
                          {p.losses}
                        </td>
                        <td className="px-5 py-3.5 font-mono tabular-nums text-right text-sky-300">
                          {winRate}
                        </td>
                        <td className="px-5 py-3.5 font-mono tabular-nums text-right font-bold text-white">
                          {p.points}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
