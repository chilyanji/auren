import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authService } from '../services/auth.service.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  /* True until the first /me call resolves. Without this flag a protected
     route would bounce a signed-in user to /login on every page load,
     because `user` is null for the few hundred ms before /me returns. */
  const [initialising, setInitialising] = useState(true);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const data = await authService.me();
        if (!cancelled) setUser(data.user);
      } catch {
        // 401 here is the normal signed-out case, not an error to report.
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setInitialising(false);
      }
    })();

    // Strict Mode mounts twice in development; this stops the unmounted
    // first run from writing state after the second has settled.
    return () => { cancelled = true; };
  }, []);

  const login = useCallback(async (credentials) => {
    const data = await authService.login(credentials);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await authService.register(payload);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      // Clear locally even if the request failed — the cookie expires anyway.
      setUser(null);
    }
  }, []);

  const updateProfile = useCallback(async (payload) => {
    const data = await authService.updateProfile(payload);
    setUser(data.user);
    return data.user;
  }, []);

  /* Memoised so consumers don't re-render every time this provider does.
     Without it the value object is a new reference on every render. */
  const value = useMemo(
    () => ({
      user,
      initialising,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === 'admin',
      login, register, logout, updateProfile,
    }),
    [user, initialising, login, register, logout, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}