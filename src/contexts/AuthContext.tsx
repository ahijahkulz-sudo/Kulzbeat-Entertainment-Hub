import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_SUPER_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { FIELD_LIMITS, isSafeMediaUrl, sanitizeText, toSlug } from '../lib/validation';
import type {
  ArtistProfile,
  ProducerProfile,
  ProducerStatus,
  UserProfileRecord,
  UserRole,
} from '../types/kulzbeat';

export interface ProducerOnboardingDraft {
  stageName: string;
  primaryGenres: string;
  portfolioLink?: string;
  dawSetup?: string;
  bio: string;
}

interface PendingOnboardingPayload {
  accountType: 'artist' | 'producer';
  displayName: string;
  producerDraft?: ProducerOnboardingDraft;
}

interface AuthContextValue {
  authReady: boolean;
  signingIn: boolean;
  user: User | null;
  isAdmin: boolean;
  isProducer: boolean;
  isApprovedProducer: boolean;
  isArtist: boolean;
  isSuspended: boolean;
  isEmailVerified: boolean;
  producerStatus: 'none' | ProducerStatus;
  userRole: UserRole | null;
  roles: UserRole[];
  userProfile: UserProfileRecord | null;
  producerProfile: ProducerProfile | null;
  artistProfile: ArtistProfile | null;
  authError: string | null;
  signInWithGoogle: (
    intendedType?: 'artist' | 'producer',
    producerDraft?: ProducerOnboardingDraft,
  ) => Promise<boolean>;
  registerWithEmail: (params: {
    email: string;
    password: string;
    displayName: string;
    accountType: 'artist' | 'producer';
    producerDraft?: ProducerOnboardingDraft;
  }) => Promise<{ needsVerification: boolean }>;
  loginWithEmail: (email: string, password: string) => Promise<boolean>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationAndSync: () => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<void>;
  submitProducerApplication: (draft: ProducerOnboardingDraft) => Promise<void>;
  refreshUserRoles: () => Promise<void>;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const PENDING_ONBOARDING_PREFIX = 'kb_onboarding_draft_';

function savePendingDraft(uid: string, payload: PendingOnboardingPayload) {
  try {
    localStorage.setItem(`${PENDING_ONBOARDING_PREFIX}${uid}`, JSON.stringify(payload));
  } catch {
    // Ignore storage error
  }
}

function readPendingDraft(uid: string): PendingOnboardingPayload | null {
  try {
    const raw = localStorage.getItem(`${PENDING_ONBOARDING_PREFIX}${uid}`);
    if (!raw) return null;
    return JSON.parse(raw) as PendingOnboardingPayload;
  } catch {
    return null;
  }
}

function clearPendingDraft(uid: string) {
  try {
    localStorage.removeItem(`${PENDING_ONBOARDING_PREFIX}${uid}`);
  } catch {
    // Ignore storage error
  }
}

function formatAuthErrorMessage(error: unknown, fallback: string): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
  switch (code) {
    case 'auth/cancelled-popup-request':
      return '';
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before completing Google authentication.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Please allow popups for this site and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please verify your credentials.';
    case 'auth/too-many-requests':
      return 'Too many attempts detected. Please wait a moment and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled yet in Firebase Console (Authentication -> Sign-in method -> Email/Password). Use Google Sign-In below or enable Email/Password in Firebase Console.';
    default:
      return error instanceof Error ? error.message : fallback;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const signingInRef = useRef(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [roles, setRoles] = useState<UserRole[]>([]);
  const [userProfile, setUserProfile] = useState<UserProfileRecord | null>(null);
  const [producerProfile, setProducerProfile] = useState<ProducerProfile | null>(null);
  const [artistProfile, setArtistProfile] = useState<ArtistProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const syncUserDocuments = useCallback(async (firebaseUser: User | null) => {
    setUser(firebaseUser);
    if (!firebaseUser) {
      setIsAdmin(false);
      setUserRole(null);
      setRoles([]);
      setUserProfile(null);
      setProducerProfile(null);
      setArtistProfile(null);
      setAuthReady(true);
      return;
    }

    try {
      const isBootstrapAdmin =
        firebaseUser.email?.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL &&
        firebaseUser.emailVerified === true;

      let adminRole: UserRole | null = null;
      if (isBootstrapAdmin) {
        adminRole = 'super_admin';
      } else if (firebaseUser.emailVerified) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
          if (adminSnap.exists()) {
            const data = adminSnap.data();
            if (
              data.role === 'super_admin' ||
              data.role === 'admin' ||
              data.role === 'studio_manager'
            ) {
              adminRole = data.role;
            }
          }
        } catch {
          // Non-admin users cannot read admin docs of others
        }
      }

      if (!firebaseUser.emailVerified) {
        setIsAdmin(false);
        setUserRole('artist');
        setRoles(['artist']);
        setUserProfile(null);
        setProducerProfile(null);
        setArtistProfile(null);
        setAuthReady(true);
        return;
      }

      const pendingDraft = readPendingDraft(firebaseUser.uid);
      const userRef = doc(db, 'users', firebaseUser.uid);
      let userSnap = await getDoc(userRef);

      const safeDisplayName = sanitizeText(
        pendingDraft?.displayName || firebaseUser.displayName || 'Kulzbeat Member',
        FIELD_LIMITS.nameMax,
      ) || 'Kulzbeat Member';

      if (!userSnap.exists()) {
        const accountType = pendingDraft?.accountType || 'artist';
        const initialRole: UserRole = adminRole ?? 'artist';
        const initialRoles: UserRole[] = adminRole ? [adminRole, 'artist'] : ['artist'];
        await setDoc(userRef, {
          uid: firebaseUser.uid,
          displayName: safeDisplayName,
          role: initialRole,
          roles: initialRoles,
          requestedAccountType: accountType,
          producerStatus: accountType === 'producer' ? 'pending' : 'none',
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        userSnap = await getDoc(userRef);
      }

      const loadedUser = userSnap.exists()
        ? (userSnap.data() as UserProfileRecord)
        : null;
      setUserProfile(loadedUser);

      // Ensure Artist Profile exists (supports dual Artist + Producer accounts seamlessly)
      const artistRef = doc(db, 'artistProfiles', firebaseUser.uid);
      let artistSnap = await getDoc(artistRef);
      if (!artistSnap.exists() && firebaseUser.email) {
        await setDoc(artistRef, {
          artistUid: firebaseUser.uid,
          artistName: safeDisplayName,
          email: sanitizeText(firebaseUser.email, FIELD_LIMITS.emailMax),
          preferredGenres: [],
          bio: '',
          country: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        artistSnap = await getDoc(artistRef);
      }
      setArtistProfile(artistSnap.exists() ? (artistSnap.data() as ArtistProfile) : null);

      // Check or initialize Producer onboarding if pendingDraft requested producer
      const producerRef = doc(db, 'producerProfiles', firebaseUser.uid);
      let producerSnap = await getDoc(producerRef);

      if (!producerSnap.exists() && pendingDraft?.accountType === 'producer' && pendingDraft.producerDraft) {
        const d = pendingDraft.producerDraft;
        const safeStage = sanitizeText(d.stageName || safeDisplayName, FIELD_LIMITS.stageNameMax) || safeDisplayName;
        const safeSlug = toSlug(`${safeStage}-${firebaseUser.uid.slice(0, 5)}`) || `producer-${firebaseUser.uid.slice(0, 8)}`;
        const genresList = d.primaryGenres
          .split(',')
          .map((g) => sanitizeText(g, 40))
          .filter(Boolean)
          .slice(0, 10);

        await setDoc(producerRef, {
          producerUid: firebaseUser.uid,
          stageName: safeStage,
          slug: safeSlug,
          bio: sanitizeText(d.bio || 'Independent producer on Kulzbeat Track Market.', FIELD_LIMITS.bioMax),
          country: '',
          city: '',
          genres: genresList.length > 0 ? genresList : ['Afrobeat'],
          avatarUrl: '',
          bannerUrl: '',
          socialLinks: {},
          status: 'pending',
          isFeatured: false,
          verifiedBadge: false,
          totalSalesCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await setDoc(doc(db, 'producerApplications', `app-${firebaseUser.uid}`), {
          applicantUid: firebaseUser.uid,
          applicantEmail: sanitizeText(firebaseUser.email || '', FIELD_LIMITS.emailMax),
          stageName: safeStage,
          primaryGenres: sanitizeText(d.primaryGenres || 'Afrobeat', 200),
          portfolioLink: isSafeMediaUrl(d.portfolioLink || '')
            ? sanitizeText(d.portfolioLink || '', 400)
            : '',
          dawSetup: sanitizeText(d.dawSetup || '', 200),
          bio: sanitizeText(
            d.bio || 'Independent producer applying to sell beats on Kulzbeat Track Market.',
            FIELD_LIMITS.descMax,
          ),
          status: 'pending',
          reviewNotes: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        producerSnap = await getDoc(producerRef);
      }

      if (pendingDraft) {
        clearPendingDraft(firebaseUser.uid);
      }

      const loadedProducer = producerSnap.exists()
        ? (producerSnap.data() as ProducerProfile)
        : null;
      setProducerProfile(loadedProducer);

      const resolvedAdmin = Boolean(adminRole);
      const roleSet = new Set<UserRole>(loadedUser?.roles || []);
      if (loadedUser?.role) roleSet.add(loadedUser.role);
      if (adminRole) roleSet.add(adminRole);
      if (loadedProducer?.status === 'approved') roleSet.add('producer');
      if (roleSet.size === 0) roleSet.add('artist');

      const resolvedRoles = Array.from(roleSet);
      setIsAdmin(resolvedAdmin);
      setRoles(resolvedRoles);
      setUserRole(
        adminRole ??
          (loadedProducer?.status === 'approved' ? 'producer' : loadedUser?.role || 'artist'),
      );
    } catch (err) {
      console.error('Auth verification error:', err);
      setIsAdmin(false);
      setUserRole('artist');
      setRoles(['artist']);
    } finally {
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      void syncUserDocuments(firebaseUser);
    });
    return unsubscribe;
  }, [syncUserDocuments]);

  const signInWithGoogle = async (
    intendedType: 'artist' | 'producer' = 'artist',
    producerDraft?: ProducerOnboardingDraft,
  ): Promise<boolean> => {
    if (signingInRef.current) return false;
    signingInRef.current = true;
    setSigningIn(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user) {
        savePendingDraft(cred.user.uid, {
          accountType: intendedType,
          displayName: cred.user.displayName || 'Kulzbeat Member',
          producerDraft,
        });
        await syncUserDocuments(cred.user);
      }
      return true;
    } catch (error) {
      const msg = formatAuthErrorMessage(error, 'Unable to sign in with Google.');
      setAuthError(msg || null);
      return false;
    } finally {
      signingInRef.current = false;
      setSigningIn(false);
    }
  };

  const registerWithEmail = async ({
    email,
    password,
    displayName,
    accountType,
    producerDraft,
  }: {
    email: string;
    password: string;
    displayName: string;
    accountType: 'artist' | 'producer';
    producerDraft?: ProducerOnboardingDraft;
  }): Promise<{ needsVerification: boolean }> => {
    if (signingInRef.current) return { needsVerification: false };
    signingInRef.current = true;
    setSigningIn(true);
    setAuthError(null);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const safeName = sanitizeText(displayName, FIELD_LIMITS.nameMax) || 'Kulzbeat Member';
      await updateProfile(cred.user, { displayName: safeName });
      savePendingDraft(cred.user.uid, {
        accountType,
        displayName: safeName,
        producerDraft,
      });
      await sendEmailVerification(cred.user);
      await syncUserDocuments(cred.user);
      return { needsVerification: !cred.user.emailVerified };
    } catch (error) {
      const msg = formatAuthErrorMessage(error, 'Registration failed.');
      setAuthError(msg || 'Registration failed.');
      throw error;
    } finally {
      signingInRef.current = false;
      setSigningIn(false);
    }
  };

  const loginWithEmail = async (email: string, password: string): Promise<boolean> => {
    if (signingInRef.current) return false;
    signingInRef.current = true;
    setSigningIn(true);
    setAuthError(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      await syncUserDocuments(cred.user);
      return true;
    } catch (error) {
      const msg = formatAuthErrorMessage(error, 'Sign in failed.');
      setAuthError(msg || 'Sign in failed.');
      return false;
    } finally {
      signingInRef.current = false;
      setSigningIn(false);
    }
  };

  const resendVerificationEmail = async () => {
    if (!auth.currentUser) return;
    setAuthError(null);
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (error) {
      const msg = formatAuthErrorMessage(error, 'Unable to send verification email.');
      setAuthError(msg);
      throw error;
    }
  };

  const refreshVerificationAndSync = async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    await syncUserDocuments(auth.currentUser);
    return auth.currentUser.emailVerified;
  };

  const sendPasswordReset = async (email: string) => {
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (error) {
      const msg = formatAuthErrorMessage(error, 'Could not send password reset email.');
      setAuthError(msg);
      throw error;
    }
  };

  const submitProducerApplication = async (draft: ProducerOnboardingDraft) => {
    if (!auth.currentUser) throw new Error('Sign in required.');
    if (!auth.currentUser.emailVerified) {
      throw new Error('Verify your email address before applying as a producer.');
    }
    const uid = auth.currentUser.uid;
    const safeStage = sanitizeText(draft.stageName, FIELD_LIMITS.stageNameMax);
    const safeSlug = toSlug(`${safeStage}-${uid.slice(0, 5)}`) || `producer-${uid.slice(0, 8)}`;
    const genresList = draft.primaryGenres
      .split(',')
      .map((g) => sanitizeText(g, 40))
      .filter(Boolean)
      .slice(0, 10);

    try {
      const producerRef = doc(db, 'producerProfiles', uid);
      const existingProd = await getDoc(producerRef);
      if (!existingProd.exists()) {
        await setDoc(producerRef, {
          producerUid: uid,
          stageName: safeStage,
          slug: safeSlug,
          bio: sanitizeText(draft.bio, FIELD_LIMITS.bioMax),
          country: '',
          city: '',
          genres: genresList.length > 0 ? genresList : ['Afrobeat'],
          avatarUrl: '',
          bannerUrl: '',
          socialLinks: {},
          status: 'pending',
          isFeatured: false,
          verifiedBadge: false,
          totalSalesCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await setDoc(doc(db, 'producerApplications', `app-${uid}`), {
        applicantUid: uid,
        applicantEmail: sanitizeText(auth.currentUser.email || '', FIELD_LIMITS.emailMax),
        stageName: safeStage,
        primaryGenres: sanitizeText(draft.primaryGenres, 200),
        portfolioLink: isSafeMediaUrl(draft.portfolioLink || '')
          ? sanitizeText(draft.portfolioLink || '', 400)
          : '',
        dawSetup: sanitizeText(draft.dawSetup || '', 200),
        bio: sanitizeText(draft.bio, FIELD_LIMITS.descMax),
        status: 'pending',
        reviewNotes: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(
        doc(db, 'users', uid),
        {
          requestedAccountType: 'producer',
          producerStatus: 'pending',
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );

      await syncUserDocuments(auth.currentUser);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `producerApplications/app-${uid}`);
    }
  };

  const refreshUserRoles = useCallback(async () => {
    await syncUserDocuments(auth.currentUser);
  }, [syncUserDocuments]);

  const signOutUser = async () => {
    setAuthError(null);
    try {
      await signOut(auth);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'auth/signOut');
    }
  };

  const isSuspended = userProfile?.status === 'suspended';
  const producerStatus: 'none' | ProducerStatus =
    producerProfile?.status ?? userProfile?.producerStatus ?? 'none';
  const isApprovedProducer =
    producerProfile?.status === 'approved' && !isSuspended && Boolean(user?.emailVerified);
  const isProducer =
    roles.includes('producer') || Boolean(producerProfile);
  const isArtist = Boolean(user) && !isSuspended;

  return (
    <AuthContext.Provider
      value={{
        authReady,
        signingIn,
        user,
        isAdmin,
        isProducer,
        isApprovedProducer,
        isArtist,
        isSuspended,
        isEmailVerified: Boolean(user?.emailVerified),
        producerStatus,
        userRole,
        roles,
        userProfile,
        producerProfile,
        artistProfile,
        authError,
        signInWithGoogle,
        registerWithEmail,
        loginWithEmail,
        resendVerificationEmail,
        refreshVerificationAndSync,
        sendPasswordReset,
        submitProducerApplication,
        refreshUserRoles,
        signOutUser,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
