import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  AdminRecord,
  AppNotification,
  AuditLog,
  DEFAULT_SETTINGS,
  Match,
  MatchResult,
  MatchRoomSecrets,
  MatchStatus,
  MyRegistration,
  NotificationType,
  PublicStats,
  SupportTicket,
  Tournament,
  TournamentRegistration,
  TournamentRoomSecrets,
  TournamentStatus,
  UserPrivate,
  UserPublic,
  WebsiteSettings,
} from '../types';
import { generatePlayerCode, sanitizeSlug } from './validation';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'samaksh1012@gmail.com';

export function isBootstrappedAdminEmail(email?: string | null, verified?: boolean): boolean {
  return Boolean(verified && email && email.trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL);
}

// ==========================================
// SETTINGS & PUBLIC STATS
// ==========================================

export async function fetchWebsiteSettings(): Promise<WebsiteSettings> {
  const path = 'settings/website';
  try {
    const snap = await getDoc(doc(db, 'settings', 'website'));
    if (!snap.exists()) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(snap.data() as WebsiteSettings) };
  } catch (error) {
    console.warn('Using default website settings:', error);
    return DEFAULT_SETTINGS;
  }
}

export async function saveWebsiteSettings(
  settings: Omit<WebsiteSettings, 'updatedAt' | 'updatedBy'>
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required.');
  const path = 'settings/website';
  try {
    await setDoc(doc(db, 'settings', 'website'), {
      ...settings,
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
    await writeAuditLog('UPDATE_SETTINGS', 'settings', 'website', `Updated site settings (${settings.siteName})`);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchPublicStats(): Promise<PublicStats> {
  try {
    const [statsSnap, usersCount, tournamentsCount, matchesCount, completedCount] = await Promise.allSettled([
      getDoc(doc(db, 'stats', 'public')),
      getCountFromServer(query(collection(db, 'users'), where('isVerifiedCustomer', '==', true))),
      getCountFromServer(query(collection(db, 'tournaments'), where('maxParticipants', '>=', 2))),
      getCountFromServer(query(collection(db, 'matches'), where('tournamentId', '!=', ''))),
      getCountFromServer(
        query(collection(db, 'matches'), where('tournamentId', '!=', ''), where('status', '==', 'completed'))
      ),
    ]);

    const base =
      statsSnap.status === 'fulfilled' && statsSnap.value.exists()
        ? (statsSnap.value.data() as PublicStats)
        : null;

    return {
      verifiedCustomers:
        usersCount.status === 'fulfilled'
          ? usersCount.value.data().count
          : base?.verifiedCustomers ?? 0,
      totalTournaments:
        tournamentsCount.status === 'fulfilled'
          ? tournamentsCount.value.data().count
          : base?.totalTournaments ?? 0,
      totalMatches:
        matchesCount.status === 'fulfilled'
          ? matchesCount.value.data().count
          : base?.totalMatches ?? 0,
      completedMatches:
        completedCount.status === 'fulfilled'
          ? completedCount.value.data().count
          : base?.completedMatches ?? 0,
    };
  } catch (error) {
    console.warn('Could not load public stats:', error);
    return {
      verifiedCustomers: 0,
      totalTournaments: 0,
      totalMatches: 0,
      completedMatches: 0,
    };
  }
}

export async function syncPublicStatsAdmin(): Promise<void> {
  const path = 'stats/public';
  try {
    const stats = await fetchPublicStats();
    await setDoc(doc(db, 'stats', 'public'), {
      verifiedCustomers: stats.verifiedCustomers,
      totalTournaments: stats.totalTournaments,
      totalMatches: stats.totalMatches,
      completedMatches: stats.completedMatches,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ==========================================
// USERS & ONBOARDING (ATOMIC UNIQUENESS)
// ==========================================

export async function checkUsernameAvailable(username: string): Promise<boolean> {
  const clean = username.trim().toLowerCase();
  if (!clean) return false;
  try {
    const snap = await getDoc(doc(db, 'usernames', clean));
    return !snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `usernames/${clean}`);
  }
}

export async function checkBgmiIdAvailable(bgmiId: string): Promise<boolean> {
  const clean = bgmiId.trim();
  if (!clean) return false;
  try {
    const snap = await getDoc(doc(db, 'bgmiIds', clean));
    return !snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `bgmiIds/${clean}`);
  }
}

export async function fetchUserProfile(uid: string): Promise<UserPublic | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserPublic) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchUserPrivate(uid: string): Promise<UserPrivate | null> {
  const path = `users/${uid}/private/account`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'account'));
    return snap.exists() ? (snap.data() as UserPrivate) : null;
  } catch (error) {
    console.warn('Could not read private profile:', error);
    return null;
  }
}

export async function checkAdminStatus(uid: string, email?: string | null, emailVerified?: boolean): Promise<AdminRecord | null> {
  if (!uid) return null;
  if (isBootstrappedAdminEmail(email, emailVerified)) {
    return {
      uid,
      email: email ?? BOOTSTRAPPED_ADMIN_EMAIL,
      displayName: 'Platform Owner',
      role: 'super_admin',
    };
  }
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists() ? (snap.data() as AdminRecord) : null;
  } catch {
    return null;
  }
}

export async function completePlayerRegistration(params: {
  uid: string;
  email: string;
  emailVerified: boolean;
  authProvider: string;
  username: string;
  bgmiName: string;
  bgmiId: string;
}): Promise<UserPublic> {
  const usernameClean = params.username.trim();
  const usernameLower = usernameClean.toLowerCase();
  const bgmiIdClean = params.bgmiId.trim();
  const bgmiNameClean = params.bgmiName.trim();

  // Check uniqueness before atomic batch
  const [uAvail, bAvail] = await Promise.all([
    checkUsernameAvailable(usernameLower),
    checkBgmiIdAvailable(bgmiIdClean),
  ]);
  if (!uAvail) throw new Error('That username is already taken. Please choose another.');
  if (!bAvail) throw new Error('That BGMI Character ID is already registered to another account.');

  const statsSnap = await getDoc(doc(db, 'stats', 'public')).catch(() => null);
  const playerCode = generatePlayerCode();

  const userDoc: Record<string, unknown> = {
    uid: params.uid,
    playerCode,
    username: usernameClean,
    usernameLower,
    bgmiName: bgmiNameClean,
    bgmiId: bgmiIdClean,
    status: 'active',
    isVerifiedCustomer: true,
    tournamentsJoined: 0,
    matchesPlayed: 0,
    wins: 0,
    losses: 0,
    points: 0,
    avatarSeed: usernameLower.slice(0, 2).toUpperCase(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', params.uid), userDoc);
    batch.set(doc(db, 'usernames', usernameLower), {
      uid: params.uid,
      usernameLower,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'bgmiIds', bgmiIdClean), {
      uid: params.uid,
      bgmiId: bgmiIdClean,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', params.uid, 'private', 'account'), {
      uid: params.uid,
      email: params.email,
      emailVerified: params.emailVerified,
      authProvider: params.authProvider,
      captchaVerifiedAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    // Atomic verified customer counter increment if stats/public already initialized
    if (statsSnap?.exists()) {
      batch.update(doc(db, 'stats', 'public'), {
        verifiedCustomers: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return {
      ...userDoc,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as unknown as UserPublic;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${params.uid}`);
  }
}

export async function updatePlayerBgmiName(uid: string, bgmiName: string, avatarSeed?: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      bgmiName: bgmiName.trim(),
      ...(avatarSeed ? { avatarSeed: avatarSeed.slice(0, 40) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchLeaderboardUsers(maxCount = 100): Promise<UserPublic[]> {
  const path = 'users';
  try {
    const q = query(
      collection(db, 'users'),
      where('isVerifiedCustomer', '==', true),
      limit(maxCount)
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => d.data() as UserPublic);
    return rows.sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.wins !== a.wins) return b.wins - a.wins;
      return a.losses - b.losses;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminSetUserStatus(targetUid: string, status: 'active' | 'blocked', username: string): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      status,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(
      status === 'blocked' ? 'BLOCK_USER' : 'UNBLOCK_USER',
      'user',
      targetUid,
      `Set player ${username} status to ${status}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteUser(user: UserPublic): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', user.uid));
    batch.delete(doc(db, 'users', user.uid, 'private', 'account'));
    batch.delete(doc(db, 'usernames', user.usernameLower));
    batch.delete(doc(db, 'bgmiIds', user.bgmiId));
    await batch.commit();
    await writeAuditLog('DELETE_USER', 'user', user.uid, `Deleted player account ${user.username} (${user.bgmiId})`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminAdjustUserPoints(targetUid: string, points: number, username: string): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      points: Math.max(0, Math.round(points)),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog('UPDATE_POINTS', 'user', targetUid, `Set ${username} points to ${Math.max(0, Math.round(points))}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ==========================================
// TOURNAMENTS & REGISTRATIONS
// ==========================================

export async function fetchTournaments(maxCount = 50): Promise<Tournament[]> {
  const path = 'tournaments';
  try {
    const q = query(
      collection(db, 'tournaments'),
      where('maxParticipants', '>=', 2),
      limit(maxCount)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Tournament)
      .sort((a, b) => {
        const dateCmp = (b.date || '').localeCompare(a.date || '');
        if (dateCmp !== 0) return dateCmp;
        return (a.startTime || '').localeCompare(b.startTime || '');
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchTournamentRegistrations(tournamentId: string): Promise<TournamentRegistration[]> {
  const path = `tournaments/${tournamentId}/registrations`;
  try {
    const q = query(
      collection(db, 'tournaments', tournamentId, 'registrations'),
      where('tournamentId', '==', tournamentId),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as TournamentRegistration);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchMyRegistrations(uid: string): Promise<MyRegistration[]> {
  const path = `users/${uid}/myRegistrations`;
  try {
    const q = query(collection(db, 'users', uid, 'myRegistrations'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as MyRegistration);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function registerForTournament(tournament: Tournament, profile: UserPublic): Promise<void> {
  const path = `tournaments/${tournament.id}/registrations/${profile.uid}`;
  if (profile.status === 'blocked') {
    throw new Error('Your account is currently suspended from joining tournaments.');
  }
  try {
    const existing = await getDoc(doc(db, 'tournaments', tournament.id, 'registrations', profile.uid));
    if (existing.exists()) {
      throw new Error('You are already registered for this tournament.');
    }

    const notifId = sanitizeSlug('ntf');
    const batch = writeBatch(db);
    batch.set(doc(db, 'tournaments', tournament.id, 'registrations', profile.uid), {
      uid: profile.uid,
      tournamentId: tournament.id,
      tournamentName: tournament.name,
      username: profile.username,
      bgmiName: profile.bgmiName,
      bgmiId: profile.bgmiId,
      status: 'registered',
      registeredAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', profile.uid, 'myRegistrations', tournament.id), {
      tournamentId: tournament.id,
      tournamentName: tournament.name,
      mapName: tournament.mapName,
      date: tournament.date,
      startTime: tournament.startTime,
      status: 'registered',
      registeredAt: serverTimestamp(),
    });
    batch.update(doc(db, 'tournaments', tournament.id), {
      registeredCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      recipientUid: profile.uid,
      type: 'registration',
      title: 'Registration Confirmed',
      message: `Your free slot in ${tournament.name} (${tournament.date} at ${tournament.startTime}) is locked.`,
      tournamentId: tournament.id,
      createdBy: profile.uid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminCreateTournament(data: {
  name: string;
  description: string;
  mapName: Tournament['mapName'];
  weaponRule: string;
  date: string;
  startTime: string;
  maxParticipants: number;
  status: TournamentStatus;
  rewardTitle: string;
  rulesText: string;
}): Promise<Tournament> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Admin auth required.');
  const id = sanitizeSlug('trn');
  const code = `TDM-${Math.floor(1000 + Math.random() * 9000)}`;
  const path = `tournaments/${id}`;
  const payload = {
    id,
    code,
    name: data.name.trim(),
    description: data.description.trim(),
    mapName: data.mapName,
    weaponRule: data.weaponRule.trim(),
    date: data.date.trim(),
    startTime: data.startTime.trim(),
    maxParticipants: Math.max(2, Math.min(512, Math.round(data.maxParticipants))),
    registeredCount: 0,
    status: data.status,
    rewardTitle: data.rewardTitle.trim() || 'Champion Badge & Leaderboard Points',
    rulesText: data.rulesText.trim(),
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'tournaments', id), payload);
    await writeAuditLog('CREATE_TOURNAMENT', 'tournament', id, `Created tournament ${data.name} (${code})`);
    return { ...payload, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() } as Tournament;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminUpdateTournament(
  tournamentId: string,
  patch: Partial<
    Pick<
      Tournament,
      | 'name'
      | 'description'
      | 'mapName'
      | 'weaponRule'
      | 'date'
      | 'startTime'
      | 'maxParticipants'
      | 'status'
      | 'rewardTitle'
      | 'rulesText'
      | 'winnerUid'
      | 'winnerUsername'
    >
  >,
  auditMessage: string
): Promise<void> {
  const path = `tournaments/${tournamentId}`;
  try {
    await updateDoc(doc(db, 'tournaments', tournamentId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog('UPDATE_TOURNAMENT', 'tournament', tournamentId, auditMessage);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteTournament(tournament: Tournament): Promise<void> {
  const path = `tournaments/${tournament.id}`;
  try {
    await deleteDoc(doc(db, 'tournaments', tournament.id));
    await writeAuditLog('DELETE_TOURNAMENT', 'tournament', tournament.id, `Deleted tournament ${tournament.name}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchTournamentRoomSecrets(tournamentId: string): Promise<TournamentRoomSecrets | null> {
  const path = `tournaments/${tournamentId}/secrets/room`;
  try {
    const snap = await getDoc(doc(db, 'tournaments', tournamentId, 'secrets', 'room'));
    return snap.exists() ? (snap.data() as TournamentRoomSecrets) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function adminSetTournamentRoomCredentials(
  tournament: Tournament,
  roomId: string,
  roomPassword: string,
  notifyPlayers = true
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Admin auth required.');
  const path = `tournaments/${tournament.id}/secrets/room`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'tournaments', tournament.id, 'secrets', 'room'), {
      tournamentId: tournament.id,
      roomId: roomId.trim(),
      roomPassword: roomPassword.trim(),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'tournaments', tournament.id), {
      hasRoomSecrets: true,
      updatedAt: serverTimestamp(),
    });

    if (notifyPlayers) {
      const regs = await fetchTournamentRegistrations(tournament.id).catch(() => []);
      // Cap notifications per batch to stay well under Firestore's 500-op batch limit
      regs.slice(0, 100).forEach((reg) => {
        const nid = sanitizeSlug('ntf');
        batch.set(doc(db, 'notifications', nid), {
          id: nid,
          recipientUid: reg.uid,
          type: 'room_ready',
          title: 'Room ID & Password Posted',
          message: `Room details for ${tournament.name} are ready. Open the tournament or your Dashboard to view them.`,
          tournamentId: tournament.id,
          createdBy: uid,
          createdAt: serverTimestamp(),
        });
      });
    }

    await batch.commit();
    await writeAuditLog(
      'SET_TOURNAMENT_ROOM',
      'tournament',
      tournament.id,
      `Updated room credentials for tournament ${tournament.name}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ==========================================
// MATCHES & PRIVATE ROOM CREDENTIAL VAULT
// ==========================================

export async function fetchMatches(maxCount = 80): Promise<Match[]> {
  const path = 'matches';
  try {
    const q = query(collection(db, 'matches'), where('tournamentId', '!=', ''), limit(maxCount));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Match).sort((a, b) => (b.id > a.id ? 1 : -1));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchMatchResults(maxCount = 60): Promise<MatchResult[]> {
  const path = 'matchResults';
  try {
    const q = query(collection(db, 'matchResults'), where('winnerUid', '!=', ''), limit(maxCount));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as MatchResult).sort((a, b) => (b.id > a.id ? 1 : -1));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchMatchRoomSecrets(matchId: string): Promise<MatchRoomSecrets | null> {
  const path = `matches/${matchId}/secrets/room`;
  try {
    const snap = await getDoc(doc(db, 'matches', matchId, 'secrets', 'room'));
    return snap.exists() ? (snap.data() as MatchRoomSecrets) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function adminCreateMatch(params: {
  tournament: Tournament;
  roundLabel: string;
  player1: UserPublic;
  player2: UserPublic;
  scheduledTime: string;
  pointsAwarded: number;
}): Promise<Match> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Admin auth required.');
  const id = sanitizeSlug('mch');
  const path = `matches/${id}`;
  const payload = {
    id,
    tournamentId: params.tournament.id,
    tournamentName: params.tournament.name,
    roundLabel: params.roundLabel.trim() || 'Round 1',
    player1Uid: params.player1.uid,
    player1Username: params.player1.username,
    player1BgmiId: params.player1.bgmiId,
    player2Uid: params.player2.uid,
    player2Username: params.player2.username,
    player2BgmiId: params.player2.bgmiId,
    status: 'scheduled' as MatchStatus,
    player1Score: 0,
    player2Score: 0,
    pointsAwarded: Math.max(0, Math.min(500, Math.round(params.pointsAwarded))),
    scheduledTime: params.scheduledTime.trim(),
    hasRoomSecrets: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'matches', id), payload);
    const n1 = sanitizeSlug('ntf');
    const n2 = sanitizeSlug('ntf');
    batch.set(doc(db, 'notifications', n1), {
      id: n1,
      recipientUid: params.player1.uid,
      type: 'match_assigned',
      title: 'Match Assigned',
      message: `You are paired against ${params.player2.username} in ${params.tournament.name} (${payload.roundLabel}) at ${payload.scheduledTime}.`,
      tournamentId: params.tournament.id,
      matchId: id,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'notifications', n2), {
      id: n2,
      recipientUid: params.player2.uid,
      type: 'match_assigned',
      title: 'Match Assigned',
      message: `You are paired against ${params.player1.username} in ${params.tournament.name} (${payload.roundLabel}) at ${payload.scheduledTime}.`,
      tournamentId: params.tournament.id,
      matchId: id,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    await writeAuditLog(
      'CREATE_MATCH',
      'match',
      id,
      `Paired ${params.player1.username} vs ${params.player2.username} in ${params.tournament.name}`
    );
    return { ...payload, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() } as Match;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminSetRoomCredentials(
  match: Match,
  roomId: string,
  roomPassword: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Admin auth required.');
  const path = `matches/${match.id}/secrets/room`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'matches', match.id, 'secrets', 'room'), {
      matchId: match.id,
      roomId: roomId.trim(),
      roomPassword: roomPassword.trim(),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'matches', match.id), {
      hasRoomSecrets: true,
      status: match.status === 'scheduled' ? 'room_ready' : match.status,
      updatedAt: serverTimestamp(),
    });
    const n1 = sanitizeSlug('ntf');
    const n2 = sanitizeSlug('ntf');
    batch.set(doc(db, 'notifications', n1), {
      id: n1,
      recipientUid: match.player1Uid,
      type: 'room_ready',
      title: 'Room Credentials Ready',
      message: `Custom room details for your match vs ${match.player2Username} (${match.tournamentName}) are ready in your Match Locker.`,
      tournamentId: match.tournamentId,
      matchId: match.id,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'notifications', n2), {
      id: n2,
      recipientUid: match.player2Uid,
      type: 'room_ready',
      title: 'Room Credentials Ready',
      message: `Custom room details for your match vs ${match.player1Username} (${match.tournamentName}) are ready in your Match Locker.`,
      tournamentId: match.tournamentId,
      matchId: match.id,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    await writeAuditLog('SET_ROOM_CREDENTIALS', 'match', match.id, `Updated private room credentials for ${match.player1Username} vs ${match.player2Username}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminUpdateMatchStatus(match: Match, status: MatchStatus): Promise<void> {
  const path = `matches/${match.id}`;
  try {
    await updateDoc(doc(db, 'matches', match.id), {
      status,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog('UPDATE_MATCH_STATUS', 'match', match.id, `Changed match status to ${status}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeclareWinner(params: {
  match: Match;
  winnerUid: string;
  player1Score: number;
  player2Score: number;
  pointsAwarded: number;
  announceToAll?: boolean;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Admin auth required.');
  const { match, winnerUid, player1Score, player2Score, pointsAwarded, announceToAll } = params;
  const p1Won = winnerUid === match.player1Uid;
  const winnerUsername = p1Won ? match.player1Username : match.player2Username;
  const loserUid = p1Won ? match.player2Uid : match.player1Uid;
  const loserUsername = p1Won ? match.player2Username : match.player1Username;
  const winnerScore = p1Won ? player1Score : player2Score;
  const loserScore = p1Won ? player2Score : player1Score;
  const pts = Math.max(0, Math.min(500, Math.round(pointsAwarded)));
  const alreadyCompleted = match.status === 'completed';

  const resultId = `res-${match.id}`;
  const path = `matches/${match.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'matches', match.id), {
      status: 'completed',
      player1Score: Math.max(0, Math.min(100, Math.round(player1Score))),
      player2Score: Math.max(0, Math.min(100, Math.round(player2Score))),
      winnerUid,
      winnerUsername,
      pointsAwarded: pts,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'matchResults', resultId), {
      id: resultId,
      matchId: match.id,
      tournamentId: match.tournamentId,
      tournamentName: match.tournamentName,
      winnerUid,
      winnerUsername,
      loserUid,
      loserUsername,
      winnerScore: Math.max(0, Math.min(100, Math.round(winnerScore))),
      loserScore: Math.max(0, Math.min(100, Math.round(loserScore))),
      pointsAwarded: pts,
      declaredBy: uid,
      declaredAt: serverTimestamp(),
    });

    if (!alreadyCompleted) {
      batch.update(doc(db, 'users', winnerUid), {
        matchesPlayed: increment(1),
        wins: increment(1),
        points: increment(pts),
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'users', loserUid), {
        matchesPlayed: increment(1),
        losses: increment(1),
        updatedAt: serverTimestamp(),
      });
    }

    const nWin = sanitizeSlug('ntf');
    const nLose = sanitizeSlug('ntf');
    batch.set(doc(db, 'notifications', nWin), {
      id: nWin,
      recipientUid: winnerUid,
      type: 'match_result',
      title: 'Victory Confirmed',
      message: `You defeated ${loserUsername} (${winnerScore}-${loserScore}) in ${match.tournamentName} and earned ${pts} leaderboard points.`,
      tournamentId: match.tournamentId,
      matchId: match.id,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'notifications', nLose), {
      id: nLose,
      recipientUid: loserUid,
      type: 'match_result',
      title: 'Match Result Posted',
      message: `Final score vs ${winnerUsername} in ${match.tournamentName}: ${loserScore}-${winnerScore}.`,
      tournamentId: match.tournamentId,
      matchId: match.id,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    if (announceToAll) {
      const nAll = sanitizeSlug('ntf');
      batch.set(doc(db, 'notifications', nAll), {
        id: nAll,
        recipientUid: 'ALL',
        type: 'winner',
        title: `Winner Announced: ${winnerUsername}`,
        message: `${winnerUsername} defeated ${loserUsername} (${winnerScore}-${loserScore}) in ${match.tournamentName} — ${match.roundLabel}.`,
        tournamentId: match.tournamentId,
        matchId: match.id,
        createdBy: uid,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
    await writeAuditLog(
      'DECLARE_WINNER',
      'match',
      match.id,
      `Declared ${winnerUsername} winner (${winnerScore}-${loserScore}, +${pts} pts)`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ==========================================
// NOTIFICATIONS
// ==========================================

export async function fetchUserNotifications(uid: string): Promise<AppNotification[]> {
  try {
    const [globalSnap, directSnap] = await Promise.all([
      getDocs(query(collection(db, 'notifications'), where('recipientUid', '==', 'ALL'), limit(30))),
      getDocs(query(collection(db, 'notifications'), where('recipientUid', '==', uid), limit(30))),
    ]);
    const map = new Map<string, AppNotification>();
    globalSnap.docs.forEach((d) => map.set(d.id, d.data() as AppNotification));
    directSnap.docs.forEach((d) => map.set(d.id, d.data() as AppNotification));
    return Array.from(map.values()).sort((a, b) => (b.id > a.id ? 1 : -1));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function fetchReadNotificationIds(uid: string): Promise<Set<string>> {
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'readNotifications'), limit(100)));
    return new Set(snap.docs.map((d) => d.id));
  } catch {
    return new Set();
  }
}

export async function markNotificationRead(uid: string, notificationId: string): Promise<void> {
  try {
    await setDoc(doc(db, 'users', uid, 'readNotifications', notificationId), {
      readAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Could not mark notification read:', error);
  }
}

export async function adminSendNotification(params: {
  recipientUid: string;
  type: NotificationType;
  title: string;
  message: string;
  tournamentId?: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Admin auth required.');
  const id = sanitizeSlug('ntf');
  const path = `notifications/${id}`;
  try {
    await setDoc(doc(db, 'notifications', id), {
      id,
      recipientUid: params.recipientUid,
      type: params.type,
      title: params.title.trim(),
      message: params.message.trim(),
      ...(params.tournamentId ? { tournamentId: params.tournamentId } : {}),
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    await writeAuditLog(
      'SEND_NOTIFICATION',
      'notification',
      id,
      `Sent "${params.title.trim()}" to ${params.recipientUid}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ==========================================
// SUPPORT TICKETS & DISPUTES
// ==========================================

export async function fetchMySupportTickets(uid: string): Promise<SupportTicket[]> {
  try {
    const q = query(collection(db, 'supportTickets'), where('uid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as SupportTicket).sort((a, b) => (b.id > a.id ? 1 : -1));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'supportTickets');
  }
}

export async function fetchAllSupportTickets(): Promise<SupportTicket[]> {
  try {
    const q = query(collection(db, 'supportTickets'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as SupportTicket).sort((a, b) => (b.id > a.id ? 1 : -1));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'supportTickets');
  }
}

export async function createSupportTicket(params: {
  profile: UserPublic;
  category: SupportTicket['category'];
  subject: string;
  message: string;
  matchId?: string;
}): Promise<SupportTicket> {
  const id = sanitizeSlug('tkt');
  const path = `supportTickets/${id}`;
  const payload = {
    id,
    uid: params.profile.uid,
    username: params.profile.username,
    bgmiId: params.profile.bgmiId,
    category: params.category,
    subject: params.subject.trim(),
    message: params.message.trim(),
    ...(params.matchId?.trim() ? { matchId: params.matchId.trim() } : {}),
    status: 'open' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'supportTickets', id), payload);
    return { ...payload, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() } as SupportTicket;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminUpdateSupportTicket(
  ticketId: string,
  status: SupportTicket['status'],
  adminReply: string
): Promise<void> {
  const path = `supportTickets/${ticketId}`;
  try {
    await updateDoc(doc(db, 'supportTickets', ticketId), {
      status,
      adminReply: adminReply.trim(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog('UPDATE_TICKET', 'supportTicket', ticketId, `Set ticket status to ${status}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ==========================================
// ADMIN MANAGEMENT & AUDIT LOGS
// ==========================================

export async function fetchAuditLogs(maxCount = 80): Promise<AuditLog[]> {
  try {
    const q = query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(maxCount));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AuditLog);
  } catch (error) {
    // Fallback if orderBy index pending
    try {
      const snap = await getDocs(query(collection(db, 'auditLogs'), limit(maxCount)));
      return snap.docs.map((d) => d.data() as AuditLog).sort((a, b) => (b.id > a.id ? 1 : -1));
    } catch (inner) {
      handleFirestoreError(inner, OperationType.LIST, 'auditLogs');
    }
  }
}

export async function writeAuditLog(
  action: string,
  targetType: string,
  targetId: string,
  details: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const id = sanitizeSlug('log');
  try {
    await setDoc(doc(db, 'auditLogs', id), {
      id,
      actorUid: user.uid,
      actorEmail: user.email ?? 'unknown',
      action: action.slice(0, 100),
      targetType: targetType.slice(0, 60),
      targetId: targetId.slice(0, 128),
      details: details.slice(0, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Could not write audit log:', error);
  }
}

export async function fetchAllAdmins(): Promise<AdminRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'admins'), limit(50)));
    return snap.docs.map((d) => d.data() as AdminRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admins');
  }
}

export async function adminGrantRole(params: {
  uid: string;
  email: string;
  displayName: string;
  role: 'super_admin' | 'moderator';
}): Promise<void> {
  const path = `admins/${params.uid}`;
  try {
    await setDoc(doc(db, 'admins', params.uid), {
      uid: params.uid.trim(),
      email: params.email.trim(),
      displayName: params.displayName.trim(),
      role: params.role,
      createdAt: serverTimestamp(),
    });
    await writeAuditLog('GRANT_ADMIN', 'admin', params.uid, `Granted ${params.role} to ${params.email}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminRevokeRole(targetUid: string): Promise<void> {
  const path = `admins/${targetUid}`;
  try {
    await deleteDoc(doc(db, 'admins', targetUid));
    await writeAuditLog('REVOKE_ADMIN', 'admin', targetUid, `Revoked admin role for ${targetUid}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
