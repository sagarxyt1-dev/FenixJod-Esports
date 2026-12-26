import React, { useState } from 'react';
import { Bell, ScrollText, Settings, ShieldPlus, Trash2 } from 'lucide-react';
import { AdminRecord, AuditLog, NotificationType, WebsiteSettings } from '../../types';
import {
  adminGrantRole,
  adminRevokeRole,
  adminSendNotification,
  saveWebsiteSettings,
} from '../../lib/firestore-service';
import { extractFriendlyError } from '../../lib/firebase';
import { formatDateTime, isSafeHttpUrl } from '../../lib/validation';

interface Props {
  settings: WebsiteSettings;
  admins: AdminRecord[];
  auditLogs: AuditLog[];
  isSuperAdmin: boolean;
  onRefresh: () => Promise<void>;
  onError: (msg: string) => void;
  onNotice: (msg: string) => void;
}

export const AdminSettingsTab: React.FC<Props> = ({
  settings,
  admins,
  auditLogs,
  isSuperAdmin,
  onRefresh,
  onError,
  onNotice,
}) => {
  const [siteName, setSiteName] = useState(settings.siteName);
  const [tagline, setTagline] = useState(settings.tagline);
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl ?? '');
  const [announcement, setAnnouncement] = useState(settings.announcement);
  const [rulesText, setRulesText] = useState(settings.rulesText);
  const [supportUsername, setSupportUsername] = useState(settings.supportUsername);
  const [supportEmail, setSupportEmail] = useState(settings.supportEmail);
  const [registrationsEnabled, setRegistrationsEnabled] = useState(settings.registrationsEnabled);
  const [maintenanceMode, setMaintenanceMode] = useState(settings.maintenanceMode);
  const [saving, setSaving] = useState(false);

  // Broadcast notification state
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');
  const [notifType, setNotifType] = useState<NotificationType>('announcement');
  const [notifTarget, setNotifTarget] = useState('ALL');

  // Grant admin role state
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<'moderator' | 'super_admin'>('moderator');

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (logoUrl.trim() && !isSafeHttpUrl(logoUrl)) {
      onError('Logo URL must use https://, http://, or a relative path.');
      return;
    }
    setSaving(true);
    try {
      await saveWebsiteSettings({
        siteName: siteName.trim(),
        tagline: tagline.trim(),
        logoUrl: logoUrl.trim(),
        announcement: announcement.trim(),
        rulesText: rulesText.trim(),
        supportUsername: supportUsername.trim(),
        supportEmail: supportEmail.trim(),
        registrationsEnabled,
        maintenanceMode,
      });
      onNotice('Website settings saved and applied.');
      await onRefresh();
    } catch (err) {
      onError(extractFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSendNotif = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminSendNotification({
        recipientUid: notifTarget.trim() || 'ALL',
        type: notifType,
        title: notifTitle,
        message: notifMessage,
      });
      setNotifTitle('');
      setNotifMessage('');
      onNotice('Notification dispatched.');
      await onRefresh();
    } catch (err) {
      onError(extractFriendlyError(err));
    }
  };

  const handleGrantAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminGrantRole({
        uid: newAdminUid,
        email: newAdminEmail,
        displayName: newAdminName,
        role: newAdminRole,
      });
      setNewAdminUid('');
      setNewAdminEmail('');
      setNewAdminName('');
      onNotice('Admin role granted.');
      await onRefresh();
    } catch (err) {
      onError(extractFriendlyError(err));
    }
  };

  return (
    <div className="space-y-8">
      {/* Website Settings */}
      <form onSubmit={handleSaveSettings} className="glass-panel rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3">
          <Settings className="w-4 h-4 text-[#8B5CF6]" />
          <h2 className="font-display text-2xl font-bold text-white">Website Settings</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#C4C9D4] mb-1">Website Name</label>
            <input
              type="text"
              required
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C4C9D4] mb-1">Logo URL (optional)</label>
            <input
              type="text"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3.5 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs text-[#C4C9D4] mb-1">Hero Tagline</label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs text-[#C4C9D4] mb-1">Global Announcement Banner</label>
            <input
              type="text"
              maxLength={320}
              value={announcement}
              onChange={(e) => setAnnouncement(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C4C9D4] mb-1">Support Username</label>
            <input
              type="text"
              value={supportUsername}
              onChange={(e) => setSupportUsername(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C4C9D4] mb-1">Support Email</label>
            <input
              type="email"
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs text-[#C4C9D4] mb-1">Default Tournament Rules</label>
            <textarea
              rows={4}
              value={rulesText}
              onChange={(e) => setRulesText(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-xs text-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-2 text-sm text-[#C4C9D4]">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={registrationsEnabled}
              onChange={(e) => setRegistrationsEnabled(e.target.checked)}
            />
            Allow new player registrations
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={maintenanceMode}
              onChange={(e) => setMaintenanceMode(e.target.checked)}
            />
            Enable maintenance mode
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white text-sm font-semibold"
        >
          {saving ? 'Saving...' : 'Save Website Settings'}
        </button>
      </form>

      {/* Broadcast Notifications */}
      <form onSubmit={handleSendNotif} className="glass-panel rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3">
          <Bell className="w-4 h-4 text-[#38BDF8]" />
          <h2 className="font-display text-2xl font-bold text-white">Send Notification / Announcement</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-[#C4C9D4] mb-1">Recipient (ALL or Player UID)</label>
            <input
              type="text"
              required
              value={notifTarget}
              onChange={(e) => setNotifTarget(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0C0C14] border border-white/10 font-mono text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C4C9D4] mb-1">Type</label>
            <select
              value={notifType}
              onChange={(e) => setNotifType(e.target.value as NotificationType)}
              className="w-full px-3 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white"
            >
              <option value="announcement">Announcement</option>
              <option value="winner">Winner Announcement</option>
              <option value="cancellation">Tournament Cancellation</option>
              <option value="account">Account Notice</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#C4C9D4] mb-1">Title</label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={notifTitle}
              onChange={(e) => setNotifTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs text-[#C4C9D4] mb-1">Message</label>
            <textarea
              rows={2}
              required
              minLength={2}
              maxLength={800}
              value={notifMessage}
              onChange={(e) => setNotifMessage(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white"
            />
          </div>
        </div>
        <button
          type="submit"
          className="px-5 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold"
        >
          Send Notification
        </button>
      </form>

      {/* Admin RBAC Management (Super Admin only) */}
      {isSuperAdmin && (
        <div className="glass-panel rounded-xl p-6 space-y-5">
          <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3">
            <ShieldPlus className="w-4 h-4 text-[#8B5CF6]" />
            <h2 className="font-display text-2xl font-bold text-white">Admin Role Management</h2>
          </div>
          <form onSubmit={handleGrantAdmin} className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={newAdminUid}
              onChange={(e) => setNewAdminUid(e.target.value)}
              placeholder="Firebase User UID"
              className="px-3 py-2 rounded-lg bg-[#0C0C14] border border-white/10 font-mono text-xs text-white"
            />
            <input
              type="email"
              required
              value={newAdminEmail}
              onChange={(e) => setNewAdminEmail(e.target.value)}
              placeholder="Verified email"
              className="px-3 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-xs text-white"
            />
            <input
              type="text"
              required
              value={newAdminName}
              onChange={(e) => setNewAdminName(e.target.value)}
              placeholder="Display name"
              className="px-3 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-xs text-white"
            />
            <div className="flex gap-2">
              <select
                value={newAdminRole}
                onChange={(e) => setNewAdminRole(e.target.value as 'moderator' | 'super_admin')}
                className="flex-1 px-2 py-2 rounded-lg bg-[#0C0C14] border border-white/10 text-xs text-white"
              >
                <option value="moderator">Moderator</option>
                <option value="super_admin">Super Admin</option>
              </select>
              <button
                type="submit"
                className="px-3 py-2 rounded-lg bg-[#7C3AED] text-white text-xs font-semibold"
              >
                Add
              </button>
            </div>
          </form>

          {admins.length > 0 && (
            <div className="divide-y divide-white/[0.06] border border-white/[0.08] rounded-lg px-4">
              {admins.map((a) => (
                <div key={a.uid} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-white font-semibold">{a.displayName}</span>{' '}
                    <span className="text-[#9CA3B8]">({a.email}) · {a.role}</span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await adminRevokeRole(a.uid);
                        onNotice(`Revoked role for ${a.email}.`);
                        await onRefresh();
                      } catch (err) {
                        onError(extractFriendlyError(err));
                      }
                    }}
                    className="text-red-300 hover:text-red-200 inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Immutable Security Audit Logs */}
      <div className="glass-panel rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center gap-2">
          <ScrollText className="w-4 h-4 text-[#38BDF8]" />
          <h2 className="font-display text-2xl font-bold text-white">
            Immutable Audit Logs ({auditLogs.length})
          </h2>
        </div>
        {auditLogs.length === 0 ? (
          <p className="p-6 text-sm text-[#9CA3B8]">No administrative actions recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.08] text-[#9CA3B8]">
                <tr>
                  <th className="px-5 py-3 font-medium">Action</th>
                  <th className="px-5 py-3 font-medium">Actor</th>
                  <th className="px-5 py-3 font-medium">Details</th>
                  <th className="px-5 py-3 font-medium text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-white/[0.02]">
                    <td className="px-5 py-3 font-mono text-[#C4B5FD]">{log.action}</td>
                    <td className="px-5 py-3 text-[#C4C9D4]">{log.actorEmail}</td>
                    <td className="px-5 py-3 text-[#9CA3B8]">{log.details}</td>
                    <td className="px-5 py-3 text-right font-mono text-[#9CA3B8] whitespace-nowrap">
                      {formatDateTime(log.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
