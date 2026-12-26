import React, { useCallback, useEffect, useState } from 'react';
import { ChevronDown, LifeBuoy, Send } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { createSupportTicket, fetchMySupportTickets } from '../lib/firestore-service';
import { SupportTicket } from '../types';
import { checkRateLimit, formatDateTime, LIMITS } from '../lib/validation';
import { extractFriendlyError } from '../lib/firebase';
import { BannerNotice, TicketStatusText } from '../components/UiPrimitives';

interface SupportPageProps {
  onOpenAuth: () => void;
}

const FAQS = [
  {
    q: 'Are tournaments completely free to enter?',
    a: 'Yes. Every tournament on this platform is 100% free entry with no entry fees, deposits, or cash-prize payouts. Winners earn leaderboard points and non-cash recognition.',
  },
  {
    q: 'Why can I not see the Room ID and password for a match?',
    a: 'Room credentials are stored in a protected vault accessible strictly to the two assigned match participants and platform administrators.',
  },
  {
    q: 'How are match disputes resolved?',
    a: 'Select "Match Dispute" below, include the match ID and a clear summary of what occurred. An administrator reviews logs and posts a resolution directly inside your ticket.',
  },
  {
    q: 'Why do I need to verify my email before joining?',
    a: 'Only verified accounts with unique usernames and BGMI Character IDs count as registered players and can enter brackets. This keeps competition fair and reduces duplicate accounts.',
  },
];

export const SupportPage: React.FC<SupportPageProps> = ({ onOpenAuth }) => {
  const { firebaseUser, profile, settings, needsEmailVerification, needsOnboarding } = useAuth();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [category, setCategory] = useState<SupportTicket['category']>('general');
  const [subject, setSubject] = useState('');
  const [matchId, setMatchId] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const loadTickets = useCallback(async () => {
    if (!firebaseUser || !profile) {
      setTickets([]);
      return;
    }
    try {
      const list = await fetchMySupportTickets(firebaseUser.uid);
      setTickets(list);
    } catch {
      setTickets([]);
    }
  }, [firebaseUser, profile]);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || needsEmailVerification || needsOnboarding || !profile) {
      onOpenAuth();
      return;
    }
    const rl = checkRateLimit('support_ticket', 4, 60_000);
    if (!rl.allowed) {
      setError(`Please wait ${rl.waitSeconds}s before submitting another request.`);
      return;
    }
    if (subject.trim().length < LIMITS.ticketSubjectMin) {
      setError('Subject must be at least 4 characters.');
      return;
    }
    if (message.trim().length < LIMITS.ticketMessageMin) {
      setError('Please describe the issue in at least 10 characters.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await createSupportTicket({
        profile,
        category,
        subject,
        message,
        matchId: category === 'match_dispute' ? matchId : '',
      });
      setSubject('');
      setMessage('');
      setMatchId('');
      setNotice('Support request submitted. Our admin team will respond here.');
      await loadTickets();
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-12">
      <div className="border-b border-white/[0.08] pb-6 space-y-1.5">
        <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white">
          Support & Disputes
        </h1>
        <p className="text-sm text-[#9CA3B8]">
          Submit a match dispute, report a bug, or ask for account help. Direct handle:{' '}
          <span className="text-white font-medium">{settings.supportUsername}</span> ·{' '}
          <span className="text-[#C4C9D4]">{settings.supportEmail}</span>
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Submit Ticket Form */}
        <div className="lg:col-span-6 glass-panel rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2.5">
            <LifeBuoy className="w-5 h-5 text-[#8B5CF6]" />
            <h2 className="font-display text-2xl font-bold text-white">Submit a Request</h2>
          </div>

          {error && <BannerNotice tone="error" message={error} onDismiss={() => setError('')} />}
          {notice && <BannerNotice tone="success" message={notice} onDismiss={() => setNotice('')} />}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#C4C9D4] mb-1.5">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SupportTicket['category'])}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
              >
                <option value="general">General Support</option>
                <option value="match_dispute">Match Dispute</option>
                <option value="account">Account Issue</option>
                <option value="bug">Report a Problem</option>
              </select>
            </div>

            {category === 'match_dispute' && (
              <div>
                <label className="block text-xs font-medium text-[#C4C9D4] mb-1.5">
                  Match ID (optional)
                </label>
                <input
                  type="text"
                  value={matchId}
                  onChange={(e) => setMatchId(e.target.value)}
                  placeholder="e.g. mch-..."
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0C0C14] border border-white/10 font-mono text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#7C3AED]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#C4C9D4] mb-1.5">Subject</label>
              <input
                type="text"
                required
                minLength={4}
                maxLength={140}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief summary"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#7C3AED]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C4C9D4] mb-1.5">Details</label>
              <textarea
                required
                rows={4}
                minLength={10}
                maxLength={2000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Include timestamps, opponent username, and any details that help us review quickly."
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#7C3AED]"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
            >
              <Send className="w-4 h-4" />
              {firebaseUser && profile
                ? busy
                  ? 'Submitting...'
                  : 'Submit Ticket'
                : 'Sign In to Submit'}
            </button>
          </form>
        </div>

        {/* FAQ & My Tickets */}
        <div className="lg:col-span-6 space-y-6">
          <div className="glass-panel rounded-2xl p-6 sm:p-8 space-y-4">
            <h2 className="font-display text-2xl font-bold text-white">Frequently Asked Questions</h2>
            <div className="divide-y divide-white/[0.07]">
              {FAQS.map((item, idx) => (
                <div key={item.q} className="py-3.5">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 text-left text-sm font-medium text-white"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#9CA3B8] shrink-0 transition-transform ${
                        openFaq === idx ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {openFaq === idx && (
                    <p className="mt-2 text-xs text-[#9CA3B8] leading-relaxed">{item.a}</p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {firebaseUser && profile && (
            <div className="glass-panel rounded-2xl p-6 sm:p-8 space-y-4">
              <h2 className="font-display text-2xl font-bold text-white">
                Your Tickets ({tickets.length})
              </h2>
              {tickets.length === 0 ? (
                <p className="text-sm text-[#9CA3B8]">You have not submitted any tickets yet.</p>
              ) : (
                <div className="space-y-3">
                  {tickets.map((t) => (
                    <div key={t.id} className="rounded-lg bg-[#0C0C14] border border-white/[0.08] p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#9CA3B8]">
                        <span className="capitalize">
                          {t.category.replace('_', ' ')} · {formatDateTime(t.createdAt)}
                        </span>
                        <TicketStatusText status={t.status} />
                      </div>
                      <p className="text-sm font-semibold text-white">{t.subject}</p>
                      <p className="text-xs text-[#9CA3B8] leading-relaxed">{t.message}</p>
                      {t.adminReply && (
                        <div className="pt-2 mt-2 border-t border-white/[0.07] text-xs">
                          <span className="text-[#38BDF8] font-semibold">Admin Reply: </span>
                          <span className="text-[#E5E7EB]">{t.adminReply}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
