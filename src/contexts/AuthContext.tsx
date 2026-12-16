import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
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
import type { UserRole } from '../types/kulzbeat';

interface AuthContextValue {
  authReady: boolean;
  signingIn: boolean;
  user: User | null;
  isAdmin: boolean;
  userRole: UserRole | null;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const signingInRef = useRef(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthError(null);

      if (!firebaseUser) {
        setIsAdmin(false);
        setUserRole(null);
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
            // Non-admin users may not have read access or admin doc
          }
        }

        const resolvedRole: UserRole = adminRole ?? 'client';
        setIsAdmin(Boolean(adminRole));
        setUserRole(resolvedRole);

        // Sync non-PII user profile doc when email is verified
        if (firebaseUser.emailVerified) {
          const userRef = doc(db, 'users', firebaseUser.uid);
          try {
            const existingUser = await getDoc(userRef);
            const displayName = (firebaseUser.displayName || 'Kulzbeat Member').slice(0, 120);
            if (!existingUser.exists()) {
              await setDoc(userRef, {
                uid: firebaseUser.uid,
                displayName,
                role: resolvedRole,
                status: 'active',
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
          } catch {
            // Ignore profile sync error if rules reject unverified session
          }
        }
      } catch (err) {
        console.error('Auth verification error:', err);
        setIsAdmin(false);
        setUserRole('client');
      } finally {
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, []);

  const signInWithGoogle = async () => {
    if (signingInRef.current) return;
    signingInRef.current = true;
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code: unknown }).code)
          : '';
      if (code === 'auth/cancelled-popup-request') {
        setAuthError(null);
      } else if (code === 'auth/popup-closed-by-user') {
        setAuthError('Sign-in window was closed before completing Google authentication.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError(
          'Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.',
        );
      } else {
        const msg = error instanceof Error ? error.message : 'Unable to sign in with Google.';
        setAuthError(msg);
      }
    } finally {
      signingInRef.current = false;
      setSigningIn(false);
    }
  };

  const signOutUser = async () => {
    setAuthError(null);
    try {
      await signOut(auth);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'auth/signOut');
    }
  };

  return (
    <AuthContext.Provider
      value={{
        authReady,
        signingIn,
        user,
        isAdmin,
        userRole,
        authError,
        signInWithGoogle,
        signOutUser,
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
