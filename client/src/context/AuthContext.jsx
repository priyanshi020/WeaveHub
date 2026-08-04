/**
 * Session state.
 *
 * On mount the provider tries to restore a session in two steps: use the access
 * token in sessionStorage if there is one, otherwise attempt a silent refresh
 * against the httpOnly cookie. That second path is what keeps a buyer signed in
 * across a full browser restart without putting a long-lived token in storage.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { endpoints, getAccessToken, onSessionExpired, refreshSession, setAccessToken } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  /** The supplier's business profile, present only for supplier accounts. */
  const [supplier, setSupplier] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | authenticated | anonymous

  const applySession = useCallback((data) => {
    if (data?.accessToken) setAccessToken(data.accessToken);
    setUser(data?.user ?? null);
    setSupplier(data?.supplier ?? null);
    setStatus(data?.user ? 'authenticated' : 'anonymous');
    return data;
  }, []);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    setSupplier(null);
    setStatus('anonymous');
  }, []);

  /* Restore on first load. */
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        if (getAccessToken()) {
          const res = await endpoints.auth.me();
          if (!cancelled) applySession(res.data);
          return;
        }
        // No access token in this tab — the refresh cookie may still be valid.
        const data = await refreshSession();
        if (!cancelled) applySession(data);
      } catch {
        if (!cancelled) clearSession();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [applySession, clearSession]);

  /* A refresh failure anywhere in the app drops the session here too. */
  useEffect(() => onSessionExpired(clearSession), [clearSession]);

  const login = useCallback(
    async (credentials) => {
      const res = await endpoints.auth.login(credentials);
      applySession(res.data);
      return res;
    },
    [applySession]
  );

  const register = useCallback(
    async (payload) => {
      const res = await endpoints.auth.register(payload);
      applySession(res.data);
      return res;
    },
    [applySession]
  );

  const logout = useCallback(async () => {
    try {
      await endpoints.auth.logout();
    } finally {
      // Sign out locally even if the network call fails.
      clearSession();
    }
  }, [clearSession]);

  /** Re-reads the session — used after onboarding and profile edits. */
  const refreshUser = useCallback(async () => {
    const res = await endpoints.auth.me();
    return applySession(res.data);
  }, [applySession]);

  const updateProfile = useCallback(
    async (payload) => {
      const res = await endpoints.auth.updateProfile(payload);
      setUser(res.data.user);
      if (res.data.supplier !== undefined) setSupplier(res.data.supplier);
      return res;
    },
    []
  );

  const value = useMemo(
    () => ({
      user,
      supplier,
      setSupplier,
      status,
      isLoading: status === 'loading',
      isAuthenticated: status === 'authenticated',
      isBuyer: user?.role === 'buyer',
      isSupplier: user?.role === 'supplier',
      needsOnboarding: Boolean(user && !user.onboardingCompleted),
      login,
      register,
      logout,
      refreshUser,
      updateProfile,
      setUser,
    }),
    [user, supplier, status, login, register, logout, refreshUser, updateProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

export default AuthContext;
