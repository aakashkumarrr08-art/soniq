import React, { createContext, useContext, useState, useEffect } from 'react';
import { authAPI } from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('vasufy_demo_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('vasufy_auth_token'));
  const [loading, setLoading] = useState(true);

  // Sync session with backend on initial mount
  useEffect(() => {
    const verifySession = async () => {
      const storedToken = localStorage.getItem('vasufy_auth_token');
      if (storedToken) {
        try {
          const res = await authAPI.getMe();
          if (res?.data?.user) {
            setUser(res.data.user);
            localStorage.setItem('vasufy_demo_user', JSON.stringify(res.data.user));
          }
        } catch {
          // Keep existing local session active if network/offline
        }
      }
      setLoading(false);
    };

    verifySession();
  }, []);

  const login = async (email, password) => {
    try {
      const res = await authAPI.login(email, password);
      if (res?.data?.token && res?.data?.user) {
        localStorage.setItem('vasufy_auth_token', res.data.token);
        localStorage.setItem('vasufy_demo_user', JSON.stringify(res.data.user));
        setToken(res.data.token);
        setUser(res.data.user);
        return { success: true, user: res.data.user };
      }
    } catch {
      // In offline or fallback mode
    }

    const fallbackUser = {
      id: 'usr_' + Date.now(),
      username: email.split('@')[0] || 'VibraListener',
      email: email,
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
      role: email.includes('admin') ? 'admin' : 'user',
      memberSince: 'October 2026',
    };
    localStorage.setItem('vasufy_demo_user', JSON.stringify(fallbackUser));
    setUser(fallbackUser);
    return { success: true, user: fallbackUser };
  };

  const signup = async (username, email, password) => {
    const fallbackUser = {
      id: 'usr_' + Date.now(),
      username: username || 'VibraListener',
      email: email,
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
      role: 'user',
      memberSince: 'October 2026',
    };

    // Instant optimistic update
    setUser(fallbackUser);
    localStorage.setItem('vasufy_demo_user', JSON.stringify(fallbackUser));

    try {
      const res = await authAPI.register(username, email, password);
      if (res?.data?.token && res?.data?.user) {
        setToken(res.data.token);
        setUser(res.data.user);
        localStorage.setItem('vasufy_auth_token', res.data.token);
        localStorage.setItem('vasufy_demo_user', JSON.stringify(res.data.user));
        return { success: true, user: res.data.user };
      }
    } catch {
      // Offline fallback
    }

    return { success: true, user: fallbackUser };
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('vasufy_auth_token');
    localStorage.removeItem('vasufy_demo_user');
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, isAuthenticated: !!user, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
