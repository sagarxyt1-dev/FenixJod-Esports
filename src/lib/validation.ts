// Shared validation constants synchronized with firebase-blueprint.json

export const PATTERNS = {
  id: /^[a-zA-Z0-9_-]+$/,
  username: /^[a-zA-Z0-9_]+$/,
  usernameLower: /^[a-z0-9_]+$/,
  bgmiId: /^[0-9]+$/,
  code: /^[A-Z0-9-]+$/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
};

export const LIMITS = {
  usernameMin: 3,
  usernameMax: 24,
  bgmiNameMin: 2,
  bgmiNameMax: 32,
  bgmiIdMin: 6,
  bgmiIdMax: 16,
  tournamentNameMin: 3,
  tournamentNameMax: 100,
  descriptionMax: 600,
  rulesMax: 2000,
  ticketSubjectMin: 4,
  ticketSubjectMax: 140,
  ticketMessageMin: 10,
  ticketMessageMax: 2000,
  roomFieldMax: 32,
  announcementMax: 320,
};

// Updated disposable/temporary email domain blocklist.
// Note: No static or dynamic blocklist can guarantee 100% blocking of every disposable domain.
const DISPOSABLE_EMAIL_DOMAINS = new Set([
  '10minutemail.com', '10minutemail.net', '20minutemail.com', '33mail.com',
  'anonbox.net', 'binkmail.com', 'bobmail.info', 'burnermail.io', 'byom.de',
  'discard.email', 'discardmail.com', 'discardmail.de', 'dispostable.com',
  'dropmail.me', 'emailondeck.com', 'fakeinbox.com', 'fakemail.net',
  'fakemailgenerator.com', 'fastacura.com', 'filzmail.com', 'getairmail.com',
  'getnada.com', 'grr.la', 'guerrillamail.biz', 'guerrillamail.com',
  'guerrillamail.de', 'guerrillamail.info', 'guerrillamail.net', 'guerrillamail.org',
  'guerrillamailblock.com', 'harakirimail.com', 'inboxalias.com', 'inboxbear.com',
  'incognitomail.org', 'instant-mail.de', 'jetable.org', 'kasmail.com',
  'klzlk.com', 'koszmail.pl', 'mailcatch.com', 'maildrop.cc', 'mailexpire.com',
  'mailforspam.com', 'mailin8r.com', 'mailinator.com', 'mailinator.net',
  'mailinator2.com', 'mailnesia.com', 'mailnull.com', 'mailsac.com',
  'mailscrap.com', 'mailtemp.info', 'mailtothis.com', 'mintemail.com',
  'mohmal.com', 'mytemp.email', 'mytrashmail.com', 'nada.email', 'nospam.ze.tc',
  'nowmymail.com', 'objectmail.com', 'oneoffemail.com', 'pokemail.net',
  'putthisinyourspamdatabase.com', 'quickinbox.com', 'rmqkr.net', 'sharklasers.com',
  'shitmail.me', 'smellfear.com', 'spam4.me', 'spambox.us', 'spamcero.com',
  'spamex.com', 'spamfree24.org', 'spamgourmet.com', 'spamherelots.com',
  'spamhole.com', 'spamify.com', 'spaml.com', 'spammotel.com', 'spamobox.com',
  'spamslicer.com', 'spamspot.com', 'spamthis.co.uk', 'temp-mail.io',
  'temp-mail.org', 'temp-mail.ru', 'tempail.com', 'tempalias.com', 'tempe-mail.com',
  'tempemail.biz', 'tempemail.com', 'tempemail.net', 'tempinbox.com', 'tempmail.co',
  'tempmail.de', 'tempmail.email', 'tempmail.eu', 'tempmail.id', 'tempmail.it',
  'tempmail.net', 'tempmail.plus', 'tempmail.us', 'tempmailaddress.com',
  'tempmailer.com', 'tempmailo.com', 'tempomail.fr', 'temporaryemail.net',
  'temporaryinbox.com', 'tempr.email', 'thankyou2010.com', 'throwaway.email',
  'throwawayemailaddress.com', 'tmail.com', 'tmailinator.com', 'trash-mail.at',
  'trash-mail.com', 'trashmail.at', 'trashmail.com', 'trashmail.de', 'trashmail.io',
  'trashmail.me', 'trashmail.net', 'trashmail.org', 'trashmail.ws', 'trashymail.com',
  'tyldd.com', 'wegwerfemail.de', 'wegwerfmail.de', 'wegwerfmail.net',
  'wegwerfmail.org', 'yopmail.com', 'yopmail.fr', 'yopmail.net',
]);

export function isDisposableEmail(email: string): boolean {
  const parts = email.trim().toLowerCase().split('@');
  if (parts.length !== 2) return false;
  const domain = parts[1];
  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) return true;
  // Also check parent domain for common disposable subdomains (e.g. abc.yopmail.com)
  const labels = domain.split('.');
  if (labels.length > 2) {
    const rootDomain = labels.slice(-2).join('.');
    if (DISPOSABLE_EMAIL_DOMAINS.has(rootDomain)) return true;
  }
  return false;
}

export function isValidEmail(email: string): boolean {
  return PATTERNS.email.test(email.trim());
}

export function generateCaptchaChallenge(): { prompt: string; answer: string } {
  const ops = ['+', '-', '×'] as const;
  const op = ops[Math.floor(Math.random() * ops.length)];
  let a = Math.floor(Math.random() * 14) + 3;
  let b = Math.floor(Math.random() * 9) + 2;
  if (op === '-' && b >= a) {
    const tmp = a;
    a = b + 3;
    b = tmp;
  }
  if (op === '×') {
    a = Math.floor(Math.random() * 7) + 2;
    b = Math.floor(Math.random() * 7) + 2;
  }
  const ans = op === '+' ? a + b : op === '-' ? a - b : a * b;
  return { prompt: `${a} ${op} ${b}`, answer: String(ans) };
}

// Client-side rate limiter to prevent rapid form spam
const actionTimestamps = new Map<string, number[]>();

export function checkRateLimit(key: string, maxAttempts = 5, windowMs = 60_000): { allowed: boolean; waitSeconds: number } {
  const now = Date.now();
  const prev = (actionTimestamps.get(key) ?? []).filter((t) => now - t < windowMs);
  if (prev.length >= maxAttempts) {
    const waitMs = windowMs - (now - prev[0]);
    return { allowed: false, waitSeconds: Math.max(1, Math.ceil(waitMs / 1000)) };
  }
  prev.push(now);
  actionTimestamps.set(key, prev);
  return { allowed: true, waitSeconds: 0 };
}

export function sanitizeSlug(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `${prefix}-${ts}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function generatePlayerCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  const suffix = Math.random().toString(36).substring(2, 4).toUpperCase();
  return `FXJ-${num}${suffix}`;
}

export function isSafeHttpUrl(url?: string): boolean {
  if (!url || !url.trim()) return true;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatDateTime(ts: unknown): string {
  if (!ts) return '—';
  if (typeof ts === 'string') {
    const d = new Date(ts);
    return Number.isNaN(d.getTime()) ? ts : d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  return '—';
}

export function getMapImage(mapName: string): string {
  if (mapName === 'Ruins') return '/src/assets/images/map_ruins_tdm_1798281184779.jpg';
  return '/src/assets/images/map_warehouse_tdm_1798281188445.jpg';
}
