export type RouteKey =
  | 'home'
  | 'tournaments'
  | 'matches'
  | 'leaderboard'
  | 'support'
  | 'dashboard'
  | 'admin';

export interface UserPublic {
  uid: string;
  playerCode: string;
  username: string;
  usernameLower: string;
  bgmiName: string;
  bgmiId: string;
  status: 'active' | 'blocked';
  isVerifiedCustomer: boolean;
  tournamentsJoined: number;
  matchesPlayed: number;
  wins: number;
  losses: number;
  points: number;
  avatarSeed?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivate {
  uid: string;
  email: string;
  emailVerified: boolean;
  authProvider: string;
  captchaVerifiedAt?: unknown;
  lastLoginAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminRecord {
  uid: string;
  email: string;
  displayName: string;
  role: 'super_admin' | 'moderator';
  createdAt?: unknown;
}

export type TournamentStatus =
  | 'upcoming'
  | 'registration_open'
  | 'registration_closed'
  | 'ongoing'
  | 'completed'
  | 'cancelled';

export interface Tournament {
  id: string;
  code: string;
  name: string;
  description: string;
  mapName: 'Warehouse' | 'Ruins' | 'Library' | 'Town';
  weaponRule: string;
  date: string;
  startTime: string;
  maxParticipants: number;
  registeredCount: number;
  status: TournamentStatus;
  rewardTitle: string;
  rulesText: string;
  winnerUid?: string;
  winnerUsername?: string;
  hasRoomSecrets?: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TournamentRoomSecrets {
  tournamentId: string;
  roomId: string;
  roomPassword: string;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface TournamentRegistration {
  uid: string;
  tournamentId: string;
  tournamentName: string;
  username: string;
  bgmiName: string;
  bgmiId: string;
  status: 'registered' | 'checked_in' | 'withdrawn' | 'disqualified';
  registeredAt?: unknown;
}

export interface MyRegistration {
  tournamentId: string;
  tournamentName: string;
  mapName: string;
  date: string;
  startTime: string;
  status: 'registered' | 'checked_in' | 'withdrawn' | 'disqualified';
  registeredAt?: unknown;
}

export type MatchStatus =
  | 'scheduled'
  | 'room_ready'
  | 'live'
  | 'completed'
  | 'disputed'
  | 'cancelled';

export interface Match {
  id: string;
  tournamentId: string;
  tournamentName: string;
  roundLabel: string;
  player1Uid: string;
  player1Username: string;
  player1BgmiId?: string;
  player2Uid: string;
  player2Username: string;
  player2BgmiId?: string;
  status: MatchStatus;
  player1Score: number;
  player2Score: number;
  winnerUid?: string;
  winnerUsername?: string;
  pointsAwarded: number;
  scheduledTime: string;
  hasRoomSecrets: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MatchRoomSecrets {
  matchId: string;
  roomId: string;
  roomPassword: string;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface MatchResult {
  id: string;
  matchId: string;
  tournamentId: string;
  tournamentName: string;
  winnerUid: string;
  winnerUsername: string;
  loserUid: string;
  loserUsername: string;
  winnerScore: number;
  loserScore: number;
  pointsAwarded: number;
  declaredBy: string;
  declaredAt?: unknown;
}

export type NotificationType =
  | 'announcement'
  | 'registration'
  | 'match_assigned'
  | 'room_ready'
  | 'match_result'
  | 'winner'
  | 'cancellation'
  | 'account';

export interface AppNotification {
  id: string;
  recipientUid: string;
  type: NotificationType;
  title: string;
  message: string;
  tournamentId?: string;
  matchId?: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface SupportTicket {
  id: string;
  uid: string;
  username: string;
  bgmiId?: string;
  category: 'general' | 'bug' | 'match_dispute' | 'account';
  subject: string;
  message: string;
  matchId?: string;
  status: 'open' | 'in_review' | 'resolved' | 'closed';
  adminReply?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt?: unknown;
}

export interface WebsiteSettings {
  siteName: string;
  tagline: string;
  logoUrl?: string;
  announcement: string;
  rulesText: string;
  supportUsername: string;
  supportEmail: string;
  registrationsEnabled: boolean;
  maintenanceMode: boolean;
  updatedAt?: unknown;
  updatedBy: string;
}

export interface PublicStats {
  verifiedCustomers: number;
  totalTournaments: number;
  totalMatches: number;
  completedMatches: number;
  updatedAt?: unknown;
}

export const DEFAULT_SETTINGS: WebsiteSettings = {
  siteName: 'FENIX JOD',
  tagline: 'Free-entry daily BGMI 1v1 TDM competition built for verified players.',
  logoUrl: '/src/assets/images/fenix_jod_logo_1798284664644.jpg',
  announcement: 'Free daily 1v1 TDM brackets open every evening. Verified player profile required to lock a slot.',
  rulesText:
    '1. Only verified players with matching BGMI Character ID may enter.\n2. Standard M416 / TDM loadout rules apply unless a tournament specifies otherwise.\n3. No emulators, hacks, third-party scripts, or teaming.\n4. Players must join the custom room within 10 minutes of credential delivery.\n5. Disconnections or disputes require screenshot proof submitted via Support.',
  supportUsername: '@fenixjod_support',
  supportEmail: 'support@fenixjod.gg',
  registrationsEnabled: true,
  maintenanceMode: false,
  updatedBy: 'system',
};
