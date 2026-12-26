import React, { useState } from 'react';
import { Calendar, Plus, Trash2, Users, X } from 'lucide-react';
import { Tournament, TournamentRegistration, TournamentStatus } from '../../types';
import {
  adminCreateTournament,
  adminDeleteTournament,
  adminUpdateTournament,
  fetchTournamentRegistrations,
} from '../../lib/firestore-service';
import { extractFriendlyError } from '../../lib/firebase';
import { TournamentStatusText } from '../UiPrimitives';

interface Props {
  tournaments: Tournament[];
  defaultRules: string;
  onRefresh: () => Promise<void>;
  onError: (msg: string) => void;
  onNotice: (msg: string) => void;
}

export const AdminTournamentsTab: React.FC<Props> = ({
  tournaments,
  defaultRules,
  onRefresh,
  onError,
  onNotice,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [mapName, setMapName] = useState<Tournament['mapName']>('Warehouse');
  const [weaponRule, setWeaponRule] = useState('M416 Only / Standard TDM');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('20:00');
  const [maxParticipants, setMaxParticipants] = useState(16);
  const [status, setStatus] = useState<TournamentStatus>('registration_open');
  const [rewardTitle, setRewardTitle] = useState('Daily Champion Recognition + 50 Points');
  const [rulesText, setRulesText] = useState(defaultRules);
  const [busy, setBusy] = useState(false);

  const [viewingParticipants, setViewingParticipants] = useState<Tournament | null>(null);
  const [participantRows, setParticipantRows] = useState<TournamentRegistration[]>([]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await adminCreateTournament({
        name,
        description: description || 'Daily free-entry BGMI 1v1 TDM elimination bracket.',
        mapName,
        weaponRule,
        date,
        startTime,
        maxParticipants,
        status,
        rewardTitle,
        rulesText,
      });
      setName('');
      setDescription('');
      onNotice('Tournament created successfully.');
      await onRefresh();
    } catch (err) {
      onError(extractFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (t: Tournament, nextStatus: TournamentStatus) => {
    try {
      await adminUpdateTournament(t.id, { status: nextStatus }, `Changed ${t.name} status to ${nextStatus}`);
      onNotice(`Updated ${t.name} status to ${nextStatus.replace('_', ' ')}.`);
      await onRefresh();
    } catch (err) {
      onError(extractFriendlyError(err));
    }
  };

  const handleDelete = async (t: Tournament) => {
    try {
      await adminDeleteTournament(t);
      onNotice(`Deleted tournament ${t.name}.`);
      await onRefresh();
    } catch (err) {
      onError(extractFriendlyError(err));
    }
  };

  const handleViewParticipants = async (t: Tournament) => {
    setViewingParticipants(t);
    try {
      const rows = await fetchTournamentRegistrations(t.id);
      setParticipantRows(rows);
    } catch (err) {
      onError(extractFriendlyError(err));
      setParticipantRows([]);
    }
  };

  return (
    <div className="space-y-8">
      {/* Create Tournament Form */}
      <form onSubmit={handleCreate} className="glass-panel rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3">
          <Plus className="w-4 h-4 text-[#8B5CF6]" />
          <h2 className="font-display text-2xl font-bold text-white">Create Daily Tournament</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2">
            <label className="block text-xs text-[#C4C9D4] mb-1">Tournament Name</label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Evening Warehouse 1v1 Cup"
              className="w-full px-3.5 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C4C9D4] mb-1">Map</label>
            <select
              value={mapName}
              onChange={(e) => setMapName(e.target.value as Tournament['mapName'])}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
            >
              <option value="Warehouse">Warehouse</option>
              <option value="Ruins">Ruins</option>
              <option value="Library">Library</option>
              <option value="Town">Town</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#C4C9D4] mb-1">Date</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C4C9D4] mb-1">Start Time</label>
            <input
              type="time"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C4C9D4] mb-1">Max Participants</label>
            <input
              type="number"
              required
              min={2}
              max={512}
              value={maxParticipants}
              onChange={(e) => setMaxParticipants(Number(e.target.value))}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0C0C14] border border-white/10 font-mono text-sm text-white focus:outline-none focus:border-[#7C3AED]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C4C9D4] mb-1">Weapon Rule</label>
            <input
              type="text"
              required
              maxLength={80}
              value={weaponRule}
              onChange={(e) => setWeaponRule(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C4C9D4] mb-1">Initial Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as TournamentStatus)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
            >
              <option value="registration_open">Registration Open</option>
              <option value="upcoming">Upcoming</option>
              <option value="registration_closed">Registration Closed</option>
              <option value="ongoing">Ongoing</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#C4C9D4] mb-1">Non-Cash Recognition</label>
            <input
              type="text"
              maxLength={120}
              value={rewardTitle}
              onChange={(e) => setRewardTitle(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs text-[#C4C9D4] mb-1">Description</label>
            <input
              type="text"
              maxLength={600}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short overview shown on the tournament card"
              className="w-full px-3.5 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs text-[#C4C9D4] mb-1">Tournament Rules</label>
            <textarea
              rows={3}
              maxLength={2000}
              value={rulesText}
              onChange={(e) => setRulesText(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-xs text-white focus:outline-none focus:border-[#7C3AED]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="px-5 py-2.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
        >
          {busy ? 'Creating...' : 'Create Tournament'}
        </button>
      </form>

      {/* Tournament List */}
      <div className="glass-panel rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center gap-2">
          <Calendar className="w-4 h-4 text-[#38BDF8]" />
          <h2 className="font-display text-2xl font-bold text-white">
            Manage Tournaments ({tournaments.length})
          </h2>
        </div>
        {tournaments.length === 0 ? (
          <p className="p-6 text-sm text-[#9CA3B8]">No tournaments created yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/[0.08] text-xs text-[#9CA3B8]">
                <tr>
                  <th className="px-5 py-3 font-medium">Tournament</th>
                  <th className="px-5 py-3 font-medium">Schedule</th>
                  <th className="px-5 py-3 font-medium">Slots</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {tournaments.map((t) => (
                  <tr key={t.id} className="hover:bg-white/[0.02]">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-white">{t.name}</div>
                      <div className="text-xs text-[#9CA3B8] font-mono">
                        {t.code} · {t.mapName}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#C4C9D4] tabular-nums">
                      {t.date} · {t.startTime}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs tabular-nums text-white">
                      {t.registeredCount}/{t.maxParticipants}
                    </td>
                    <td className="px-5 py-3.5">
                      <select
                        value={t.status}
                        onChange={(e) => void handleStatusChange(t, e.target.value as TournamentStatus)}
                        className="px-2.5 py-1.5 rounded bg-[#0C0C14] border border-white/10 text-xs text-white focus:outline-none focus:border-[#7C3AED]"
                      >
                        <option value="upcoming">Upcoming</option>
                        <option value="registration_open">Registration Open</option>
                        <option value="registration_closed">Registration Closed</option>
                        <option value="ongoing">Ongoing</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                      <div className="sr-only">
                        <TournamentStatusText status={t.status} />
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => void handleViewParticipants(t)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-white/5 hover:bg-white/10 text-xs text-[#38BDF8]"
                      >
                        <Users className="w-3.5 h-3.5" /> Players
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(t)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-red-500/10 hover:bg-red-500/20 text-xs text-red-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Participant Viewer Modal */}
      {viewingParticipants && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
          <div className="glass-panel rounded-xl p-6 max-w-lg w-full space-y-4 border border-white/10">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h3 className="font-display text-2xl font-bold text-white">
                {viewingParticipants.name} — Roster ({participantRows.length})
              </h3>
              <button
                type="button"
                onClick={() => setViewingParticipants(null)}
                className="text-[#9CA3B8] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {participantRows.length === 0 ? (
              <p className="text-sm text-[#9CA3B8]">No participants registered yet.</p>
            ) : (
              <div className="max-h-72 overflow-y-auto divide-y divide-white/[0.06]">
                {participantRows.map((p) => (
                  <div key={p.uid} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <p className="text-white font-semibold">{p.username}</p>
                      <p className="text-[#9CA3B8]">
                        {p.bgmiName} · <span className="font-mono">{p.bgmiId}</span>
                      </p>
                    </div>
                    <span className="font-mono text-[#C4B5FD]">{p.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
