import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as fbSignOut,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  reload,
} from 'firebase/auth';
import { auth, googleProvider, testFirestoreConnection, extractFriendlyError } from '../lib/firebase';
import {
  checkAdminStatus,
  fetchUserPrivate,
  fetchUserProfile,
  fetchWebsiteSettings,
} from '../lib/firestore-service';
import { AdminRecord, DEFAULT_SETTINGS, UserPrivate, UserPublic, WebsiteSettings } from '../types';
import { isDisposableEmail } from '../lib/validation';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserPublic | null;
  privateInfo: UserPrivate | null;
  adminRecord: AdminRecord | null;
  settings: WebsiteSettings;
  isVerifiedAdmin: boolean;
  needsOnboarding: boolean;
  needsEmailVerification: boolean;
  refreshProfile: () => Promise<void>;
  refreshSettings: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  registerWithEmail: (email: string, password: string) => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  sendVerificationEmailAgain: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  recheckEmailVerification: () => Promise<boolean>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserPublic | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivate | null>(null);
  const [adminRecord, setAdminRecord] = useState<AdminRecord | null>(null);
  const [settings, setSettings] = useState<WebsiteSettings>(DEFAULT_SETTINGS);

  const refreshSettings = useCallback(async () => {
    const next = await fetchWebsiteSettings();
    setSettings(next);
  }, []);

  const hydrateUser = useCallback(async (u: User | null) => {
    if (!u) {
      setProfile(null);
      setPrivateInfo(null);
      setAdminRecord(null);
      return;
    }
    const [pub, priv, adm] = await Promise.all([
      fetchUserProfile(u.uid).catch(() => null),
      fetchUserPrivate(u.uid).catch(() => null),
      checkAdminStatus(u.uid, u.email, u.emailVerified).catch(() => null),
    ]);
    setProfile(pub);
    setPrivateInfo(priv);
    setAdminRecord(adm);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      await hydrateUser(auth.currentUser);
    }
  }, [hydrateUser]);

  useEffect(() => {
    void testFirestoreConnection();
    void refreshSettings();
    const unsub = onAuthStateChanged(auth, async (u) => {
      setFirebaseUser(u);
      await hydrateUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, [hydrateUser, refreshSettings]);

  const signInWithGoogle = useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.email && isDisposableEmail(cred.user.email)) {
        await fbSignOut(auth);
        throw new Error('Disposable or temporary email domains are not permitted.');
      }
      await hydrateUser(cred.user);
    } catch (error) {
      throw new Error(extractFriendlyError(error, 'Google sign-in failed.'));
    }
  }, [hydrateUser]);

  const registerWithEmail = useCallback(
    async (email: string, password: string) => {
      const cleanEmail = email.trim().toLowerCase();
      if (isDisposableEmail(cleanEmail)) {
        throw new Error(
          'This email domain appears to be temporary or disposable. Please use a permanent email address.'
        );
      }
      try {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await sendEmailVerification(cred.user);
        setFirebaseUser(cred.user);
        await hydrateUser(cred.user);
      } catch (error) {
        throw new Error(extractFriendlyError(error, 'Registration failed.'));
      }
    },
    [hydrateUser]
  );

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      try {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        setFirebaseUser(cred.user);
        await hydrateUser(cred.user);
      } catch (error) {
        throw new Error(extractFriendlyError(error, 'Sign-in failed.'));
      }
    },
    [hydrateUser]
  );

  const sendVerificationEmailAgain = useCallback(async () => {
    if (!auth.currentUser) throw new Error('No signed-in user.');
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (error) {
      throw new Error(extractFriendlyError(error, 'Could not send verification email.'));
    }
  }, []);

  const recheckEmailVerification = useCallback(async () => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    const updated = auth.currentUser;
    if (updated.emailVerified) {
      await updated.getIdToken(true);
      setFirebaseUser(updated);
      await hydrateUser(updated);
      return true;
    }
    setFirebaseUser(updated);
    return false;
  }, [hydrateUser]);

  const requestPasswordReset = useCallback(async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (error) {
      throw new Error(extractFriendlyError(error, 'Could not send password reset email.'));
    }
  }, []);

  const signOut = useCallback(async () => {
    await fbSignOut(auth);
    setFirebaseUser(null);
    setProfile(null);
    setPrivateInfo(null);
    setAdminRecord(null);
  }, []);

  const isVerifiedAdmin = Boolean(firebaseUser?.emailVerified && adminRecord);
  const needsEmailVerification = Boolean(firebaseUser && !firebaseUser.emailVerified);
  const needsOnboarding = Boolean(firebaseUser && firebaseUser.emailVerified && !profile);

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        profile,
        privateInfo,
        adminRecord,
        settings,
        isVerifiedAdmin,
        needsOnboarding,
        needsEmailVerification,
        refreshProfile,
        refreshSettings,
        signInWithGoogle,
        registerWithEmail,
        loginWithEmail,
        sendVerificationEmailAgain,
        requestPasswordReset,
        recheckEmailVerification,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
