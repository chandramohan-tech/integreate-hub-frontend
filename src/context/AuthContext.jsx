import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { fetchSession, loginWithDjango, logoutFromDjango } from '../services/authService.js';

const AuthContext = createContext(null);

const withInitials = (user) => {
  const name = user.name || user.username || '';
  return {
    ...user,
    name,
    permissions: Array.isArray(user.permissions) ? user.permissions : [],
    initials: name.split(/\s+/).filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase() || '?',
  };
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState('');

  useEffect(() => {
    let active = true;
    fetchSession()
      .then((sessionUser) => {
        if (active) setUser(sessionUser ? withInitials(sessionUser) : null);
      })
      .catch((error) => {
        if (active) setSessionError(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const login = useCallback(async (email, password, remember) => {
    try {
      const signedInUser = withInitials(await loginWithDjango(email, password, remember));
      setSessionError('');
      setUser(signedInUser);
      return { success: true, user: signedInUser };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }, []);

  const logout = useCallback(async () => {
    await logoutFromDjango();
    setUser(null);
  }, []);

  const hasPermission = useCallback(
    (permission) => Boolean(user?.permissions?.includes(permission)),
    [user],
  );

  const value = useMemo(() => ({
    user,
    loading,
    sessionError,
    isAuthenticated: Boolean(user),
    hasPermission,
    login,
    logout,
  }), [user, loading, sessionError, hasPermission, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
