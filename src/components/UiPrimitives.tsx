import React from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { MatchStatus, SupportTicket, TournamentStatus } from '../types';

export const ArenaLoader: React.FC<{ label?: string; fullScreen?: boolean }> = ({
  label = 'Loading arena data',
  fullScreen = false,
}) => {
  const inner = (
    <div className="flex flex-col items-center justify-center gap-4 py-12">
      <div className="relative w-12 h-12 flex items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'linear' }}
          className="absolute inset-0 rounded-full border-2 border-transparent border-t-[#7C3AED] border-r-[#38BDF8]"
        />
        <motion.div
          animate={{ scale: [0.85, 1, 0.85], opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
          className="w-3 h-3 rotate-45 bg-gradient-to-br from-[#8B5CF6] to-[#38BDF8]"
        />
      </div>
      <p className="text-xs font-medium text-[#9CA3B8] tracking-wide">{label}</p>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="min-h-screen bg-[#07070B] flex items-center justify-center">
        {inner}
      </div>
    );
  }
  return inner;
};

export const BannerNotice: React.FC<{
  tone: 'error' | 'success' | 'info';
  message: string;
  onDismiss?: () => void;
}> = ({ tone, message, onDismiss }) => {
  const styles =
    tone === 'error'
      ? 'bg-red-500/10 border-red-500/30 text-red-200'
      : tone === 'success'
      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
      : 'bg-[#2563EB]/10 border-[#38BDF8]/30 text-sky-100';

  const Icon = tone === 'error' ? AlertCircle : tone === 'success' ? CheckCircle2 : Info;

  return (
    <div
      role="status"
      className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${styles}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <Icon className="w-4 h-4 mt-0.5 shrink-0" />
        <span className="leading-snug break-words">{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 opacity-70 hover:opacity-100 transition-opacity p-0.5"
          aria-label="Dismiss notice"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};

// Clean unboxed text labels for zero-pill metadata discipline
export const TournamentStatusText: React.FC<{ status: TournamentStatus }> = ({ status }) => {
  const map: Record<TournamentStatus, { label: string; color: string }> = {
    upcoming: { label: 'Upcoming', color: 'text-sky-300' },
    registration_open: { label: 'Registration Open', color: 'text-emerald-300' },
    registration_closed: { label: 'Registration Closed', color: 'text-amber-300' },
    ongoing: { label: 'In Progress', color: 'text-[#C4B5FD]' },
    completed: { label: 'Completed', color: 'text-[#9CA3B8]' },
    cancelled: { label: 'Cancelled', color: 'text-red-300' },
  };
  const cfg = map[status] ?? map.upcoming;
  return <span className={`font-medium ${cfg.color}`}>{cfg.label}</span>;
};

export const MatchStatusText: React.FC<{ status: MatchStatus }> = ({ status }) => {
  const map: Record<MatchStatus, { label: string; color: string }> = {
    scheduled: { label: 'Scheduled', color: 'text-[#9CA3B8]' },
    room_ready: { label: 'Room Ready', color: 'text-sky-300' },
    live: { label: 'Live', color: 'text-[#C4B5FD]' },
    completed: { label: 'Completed', color: 'text-emerald-300' },
    disputed: { label: 'Disputed', color: 'text-amber-300' },
    cancelled: { label: 'Cancelled', color: 'text-red-300' },
  };
  const cfg = map[status] ?? map.scheduled;
  return <span className={`font-medium ${cfg.color}`}>{cfg.label}</span>;
};

export const TicketStatusText: React.FC<{ status: SupportTicket['status'] }> = ({ status }) => {
  const map: Record<SupportTicket['status'], { label: string; color: string }> = {
    open: { label: 'Open', color: 'text-sky-300' },
    in_review: { label: 'In Review', color: 'text-amber-300' },
    resolved: { label: 'Resolved', color: 'text-emerald-300' },
    closed: { label: 'Closed', color: 'text-[#9CA3B8]' },
  };
  const cfg = map[status] ?? map.open;
  return <span className={`font-medium ${cfg.color}`}>{cfg.label}</span>;
};

export const EmptyPanel: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="glass-panel rounded-xl px-6 py-12 text-center space-y-3">
    <h3 className="font-display text-xl font-bold tracking-wide text-white">{title}</h3>
    <p className="text-sm text-[#9CA3B8] max-w-md mx-auto leading-relaxed">{description}</p>
    {action && <div className="pt-2">{action}</div>}
  </div>
);

export const SafeImage: React.FC<{
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}> = ({ src, alt, className = '', fallbackTitle }) => {
  const [failed, setFailed] = React.useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-[#171728] via-[#0C0C14] to-[#1E1B4B]/60 ${className}`}
      >
        <span className="font-display text-lg font-bold tracking-wide text-[#C4B5FD]/80 px-4 text-center">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
