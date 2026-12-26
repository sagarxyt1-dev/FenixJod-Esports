import React, { useState } from 'react';
import { Award, KeyRound, Plus, Swords, X } from 'lucide-react';
import { Match, MatchStatus, Tournament, UserPublic } from '../../types';
import {
  adminCreateMatch,
  adminDeclareWinner,
  adminSetRoomCredentials,
  adminUpdateMatchStatus,
  fetchMatchRoomSecrets,
} from '../../lib/firestore-service';
import { extractFriendlyError } from '../../lib/firebase';
import { MatchStatusText } from '../UiPrimitives';

interface Props {
  tournaments: Tournament[];
  users: UserPublic[];
  matches: Match[];
  onRefresh: () => Promise<void>;
  onError: (msg: string) => void;
  onNotice: (msg: string) => void;
}

export const AdminMatchesTab: React.FC<Props> = ({
  tournaments,
  users,
  matches,
  onRefresh,
  onError,
  onNotice,
}) => {
  const [tournamentId, setTournamentId] = useState(tournaments[0]?.id ?? '');
  const [roundLabel, setRoundLabel] = useState('Round 1');
  const [player1Uid, setPlayer1Uid] = useState('');
  const [player2Uid, setPlayer2Uid] = useState('');
  const [scheduledTime, setScheduledTime] = useState('20:30');
  const [pointsAwarded, setPointsAwarded] = useState(25);
  const [creating, setCreating] = useState(false);

  // Room vault modal
  const [roomMatch, setRoomMatch] = useState<Match | null>(null);
  const [roomId, setRoomId] = useState('');
  const [roomPassword, setRoomPassword] = useState('');

  // Declare winner modal
  const [winnerMatch, setWinnerMatch] = useState<Match | null>(null);
  const [winnerUid, setWinnerUid] = useState('');
  const [p1Score, setP1Score] = useState(0);
  const [p2Score, setP2Score] = useState(0);
  const [winPoints, setWinPoints] = useState(25);
  const [announceWinner, setAnnounceWinner] = useState(true);

  const handleCreateMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trn = tournaments.find((t) => t.id === tournamentId) ?? tournaments[0];
    const p1 = users.find((u) => u.uid === player1Uid);
    const p2 = users.find((u) => u.uid === player2Uid);
    if (!trn || !p1 || !p2) {
      onError('Select a tournament and two distinct players.');
      return;
    }
    if (p1.uid === p2.uid) {
      onError('Player 1 and Player 2 must be different players.');
      return;
    }
    setCreating(true);
    try {
      await adminCreateMatch({
        tournament: trn,
        roundLabel,
        player1: p1,
        player2: p2,
        scheduledTime,
        pointsAwarded,
      });
      onNotice(`Match created: ${p1.username} vs ${p2.username}. Notifications sent.`);
      setPlayer1Uid('');
      setPlayer2Uid('');
      await onRefresh();
    } catch (err) {
      onError(extractFriendlyError(err));
    } finally {
      setCreating(false);
    }
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomMatch) return;
    try {
      await adminSetRoomCredentials(roomMatch, roomId, roomPassword);
      onNotice('Private room credentials saved and participants notified.');
      setRoomMatch(null);
      setRoomId('');
      setRoomPassword('');
      await onRefresh();
    } catch (err) {
      onError(extractFriendlyError(err));
    }
  };

  const handleSaveWinner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!winnerMatch || !winnerUid) return;
    try {
      await adminDeclareWinner({
        match: winnerMatch,
        winnerUid,
        player1Score: p1Score,
        player2Score: p2Score,
        pointsAwarded: winPoints,
        announceToAll: announceWinner,
      });
      onNotice('Match winner declared, leaderboard updated, and notifications dispatched.');
      setWinnerMatch(null);
      await onRefresh();
    } catch (err) {
      onError(extractFriendlyError(err));
    }
  };

  const handleStatusChange = async (m: Match, next: MatchStatus) => {
    try {
      await adminUpdateMatchStatus(m, next);
      onNotice(`Updated match status to ${next}.`);
      await onRefresh();
    } catch (err) {
      onError(extractFriendlyError(err));
    }
  };

  return (
    <div className="space-y-8">
      {/* Pair Players Form */}
      <form onSubmit={handleCreateMatch} className="glass-panel rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3">
          <Plus className="w-4 h-4 text-[#8B5CF6]" />
          <h2 className="font-display text-2xl font-bold text-white">Create 1v1 Match Pairing</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-[#C4C9D4] mb-1">Tournament</label>
            <select
              required
              value={tournamentId || tournaments[0]?.id || ''}
              onChange={(e) => setTournamentId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
            >
              {tournaments.length === 0 && <option value="">Create a tournament first</option>}
              {tournaments.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.date})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#C4C9D4] mb-1">Player 1</label>
            <select
              required
              value={player1Uid}
              onChange={(e) => setPlayer1Uid(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
            >
              <option value="">Select player 1</option>
              {users.map((u) => (
                <option key={u.uid} value={u.uid}>
                  {u.username} ({u.bgmiId})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#C4C9D4] mb-1">Player 2</label>
            <select
              required
              value={player2Uid}
              onChange={(e) => setPlayer2Uid(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
            >
              <option value="">Select player 2</option>
              {users.map((u) => (
                <option key={u.uid} value={u.uid}>
                  {u.username} ({u.bgmiId})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#C4C9D4] mb-1">Round Label</label>
            <input
              type="text"
              required
              maxLength={40}
              value={roundLabel}
              onChange={(e) => setRoundLabel(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C4C9D4] mb-1">Scheduled Time</label>
            <input
              type="text"
              required
              maxLength={40}
              value={scheduledTime}
              onChange={(e) => setScheduledTime(e.target.value)}
              placeholder="20:30 IST"
              className="w-full px-3 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C4C9D4] mb-1">Win Points</label>
            <input
              type="number"
              min={0}
              max={500}
              value={pointsAwarded}
              onChange={(e) => setPointsAwarded(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg bg-[#0C0C14] border border-white/10 font-mono text-sm text-white focus:outline-none focus:border-[#7C3AED]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={creating || tournaments.length === 0 || users.length < 2}
          className="px-5 py-2.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
        >
          {creating ? 'Creating Match...' : 'Assign Match'}
        </button>
      </form>

      {/* Matches List */}
      <div className="glass-panel rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center gap-2">
          <Swords className="w-4 h-4 text-[#38BDF8]" />
          <h2 className="font-display text-2xl font-bold text-white">
            Manage Matches ({matches.length})
          </h2>
        </div>
        {matches.length === 0 ? (
          <p className="p-6 text-sm text-[#9CA3B8]">No matches created yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/[0.08] text-xs text-[#9CA3B8]">
                <tr>
                  <th className="px-5 py-3 font-medium">Matchup</th>
                  <th className="px-5 py-3 font-medium">Tournament</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Room</th>
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {matches.map((m) => (
                  <tr key={m.id} className="hover:bg-white/[0.02]">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-white">
                        {m.player1Username} vs {m.player2Username}
                      </div>
                      <div className="text-xs text-[#9CA3B8] font-mono tabular-nums">
                        {m.player1Score} - {m.player2Score} · {m.scheduledTime}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#C4C9D4]">
                      <div>{m.tournamentName}</div>
                      <div className="text-[#9CA3B8]">{m.roundLabel}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <select
                        value={m.status}
                        onChange={(e) => void handleStatusChange(m, e.target.value as MatchStatus)}
                        className="px-2.5 py-1.5 rounded bg-[#0C0C14] border border-white/10 text-xs text-white focus:outline-none"
                      >
                        <option value="scheduled">Scheduled</option>
                        <option value="room_ready">Room Ready</option>
                        <option value="live">Live</option>
                        <option value="disputed">Disputed</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                      <div className="sr-only">
                        <MatchStatusText status={m.status} />
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      <span className={m.hasRoomSecrets ? 'text-emerald-300' : 'text-[#9CA3B8]'}>
                        {m.hasRoomSecrets ? 'Stored in Vault' : 'Not Set'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={async () => {
                          setRoomMatch(m);
                          setRoomId('');
                          setRoomPassword('');
                          if (m.hasRoomSecrets) {
                            try {
                              const sec = await fetchMatchRoomSecrets(m.id);
                              if (sec) {
                                setRoomId(sec.roomId);
                                setRoomPassword(sec.roomPassword);
                              }
                            } catch {
                              // Allow manual overwrite
                            }
                          }
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#2563EB]/20 hover:bg-[#2563EB]/30 text-xs text-sky-200"
                      >
                        <KeyRound className="w-3.5 h-3.5" /> {m.hasRoomSecrets ? 'Edit ID/Pass' : 'ID / Pass'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setWinnerMatch(m);
                          setWinnerUid(m.player1Uid);
                          setP1Score(m.player1Score || 0);
                          setP2Score(m.player2Score || 0);
                          setWinPoints(m.pointsAwarded || 25);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-xs text-emerald-300"
                      >
                        <Award className="w-3.5 h-3.5" /> Winner
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Private Room Credentials Modal */}
      {roomMatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
          <form onSubmit={handleSaveRoom} className="glass-panel rounded-xl p-6 max-w-md w-full space-y-4 border border-white/10">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h3 className="font-display text-2xl font-bold text-white">Room Credentials Vault</h3>
              <button type="button" onClick={() => setRoomMatch(null)} className="text-[#9CA3B8] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#9CA3B8]">
              Only <span className="text-white">{roomMatch.player1Username}</span>,{' '}
              <span className="text-white">{roomMatch.player2Username}</span>, and admins can read these values.
            </p>
            <div>
              <label className="block text-xs text-[#C4C9D4] mb-1">Custom Room ID</label>
              <input
                type="text"
                required
                maxLength={32}
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0C0C14] border border-white/10 font-mono text-sm text-white focus:outline-none focus:border-[#7C3AED]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C4C9D4] mb-1">Room Password</label>
              <input
                type="text"
                required
                maxLength={32}
                value={roomPassword}
                onChange={(e) => setRoomPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0C0C14] border border-white/10 font-mono text-sm text-white focus:outline-none focus:border-[#7C3AED]"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold"
            >
              Save & Notify Players
            </button>
          </form>
        </div>
      )}

      {/* Declare Winner Modal */}
      {winnerMatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
          <form onSubmit={handleSaveWinner} className="glass-panel rounded-xl p-6 max-w-md w-full space-y-4 border border-white/10">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h3 className="font-display text-2xl font-bold text-white">Declare Winner</h3>
              <button type="button" onClick={() => setWinnerMatch(null)} className="text-[#9CA3B8] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs text-[#C4C9D4] mb-1">Winner</label>
              <select
                value={winnerUid}
                onChange={(e) => setWinnerUid(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white"
              >
                <option value={winnerMatch.player1Uid}>{winnerMatch.player1Username}</option>
                <option value={winnerMatch.player2Uid}>{winnerMatch.player2Username}</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#C4C9D4] mb-1">{winnerMatch.player1Username} Score</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={p1Score}
                  onChange={(e) => setP1Score(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#0C0C14] border border-white/10 font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C4C9D4] mb-1">{winnerMatch.player2Username} Score</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={p2Score}
                  onChange={(e) => setP2Score(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#0C0C14] border border-white/10 font-mono text-sm text-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#C4C9D4] mb-1">Points Awarded</label>
              <input
                type="number"
                min={0}
                max={500}
                value={winPoints}
                onChange={(e) => setWinPoints(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-[#0C0C14] border border-white/10 font-mono text-sm text-white"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-[#C4C9D4]">
              <input
                type="checkbox"
                checked={announceWinner}
                onChange={(e) => setAnnounceWinner(e.target.checked)}
              />
              Publish winner announcement to all registered players
            </label>
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold"
            >
              Confirm Winner & Update Rankings
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
