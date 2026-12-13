import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { setUnauthorizedHandler, TOKEN_STORAGE_KEY } from '../api/axios';
import { authApi } from '../api/endpoints';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState(null);
  const [club, setClub] = useState(null);
  const [isLoading, setIsLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)));

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setClub(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const refreshProfile = useCallback(async () => {
    const activeToken = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!activeToken) {
      setUser(null);
      setClub(null);
      setIsLoading(false);
      return null;
    }

    try {
      setIsLoading(true);
      const res = await authApi.getMe();
      setUser(res.data.user);
      setClub(res.data.club || null);
      return res.data;
    } catch {
      logout();
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    if (token && !user) {
      refreshProfile();
    } else if (!token) {
      setIsLoading(false);
    }
  }, [token, user, refreshProfile]);

  const setSession = useCallback(({ token: newToken, user: newUser, club: newClub = null }) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
    setToken(newToken);
    setUser(newUser);
    setClub(newClub);
    setIsLoading(false);
  }, []);

  const login = useCallback(
    async (credentials) => {
      const res = await authApi.login(credentials);
      setSession(res.data);
      return res.data;
    },
    [setSession]
  );

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        club,
        isAuthenticated: Boolean(token && user),
        isLoading,
        login,
        logout,
        setSession,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
