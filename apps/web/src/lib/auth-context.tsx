'use client';

import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { auth } from './firebase';

interface AuthState {
  user: User | null;
  loading: boolean;
  isStaff: boolean;
  mustChangePassword: boolean;
  /** Recarrega as claims do token (use após trocar a senha). */
  refreshClaims: () => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isStaff, setIsStaff] = useState(false);
  const [mustChangePassword, setMust] = useState(false);

  const readClaims = useCallback(async (u: User | null, force = false) => {
    if (!u) {
      setIsStaff(false);
      setMust(false);
      return;
    }
    const res = await u.getIdTokenResult(force);
    setIsStaff(res.claims.staff === true);
    setMust(res.claims.mustChangePassword === true);
  }, []);

  useEffect(() => {
    return onAuthStateChanged(auth, async (u) => {
      setLoading(true);
      setUser(u);
      try {
        await readClaims(u);
      } finally {
        setLoading(false);
      }
    });
  }, [readClaims]);

  const value = useMemo<AuthState>(
    () => ({
      user,
      loading,
      isStaff,
      mustChangePassword,
      refreshClaims: () => readClaims(auth.currentUser, true),
      logout: () => signOut(auth),
    }),
    [user, loading, isStaff, mustChangePassword, readClaims],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth fora do AuthProvider');
  return v;
}
