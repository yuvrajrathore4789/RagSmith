/*import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken } from '../api/client.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(getToken()));

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    if (!getToken()) return;
    api('/api/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    window.addEventListener('ragsmith:unauthorized', logout);
    return () => window.removeEventListener('ragsmith:unauthorized', logout);
  }, [logout]);

  const value = useMemo(() => {
    const authenticate = async (mode, fields) => {
      const data = await api(`/api/auth/${mode}`, { method: 'POST', body: fields });
      setToken(data.token);
      setUser(data.user);
    };
    return {
      user,
      loading,
      login: (fields) => authenticate('login', fields),
      register: (fields) => authenticate('register', fields),
      logout,
    };
  }, [user, loading, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}*/

import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken } from '../api/client.js';
import { AuthContext } from './authContext.js';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(getToken()));

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    if (!getToken()) return;
    api('/api/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    window.addEventListener('ragsmith:unauthorized', logout);
    return () => window.removeEventListener('ragsmith:unauthorized', logout);
  }, [logout]);

  const value = useMemo(() => {
    const authenticate = async (mode, fields) => {
      const data = await api(`/api/auth/${mode}`, { method: 'POST', body: fields });
      setToken(data.token);
      setUser(data.user);
    };
    return {
      user,
      loading,
      login: (fields) => authenticate('login', fields),
      register: (fields) => authenticate('register', fields),
      logout,
    };
  }, [user, loading, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}