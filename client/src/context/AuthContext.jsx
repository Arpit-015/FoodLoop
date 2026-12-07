import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState
} from 'react';
import api from '../services/api.js';
import { connectSocket, disconnectSocket } from '../services/socket.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('foodloop_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('foodloop_token')));
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const syncNotificationsCount = useCallback(async () => {
    if (!localStorage.getItem('foodloop_token')) return;
    try {
      const { data } = await api.get('/notifications?limit=1');
      setUnreadNotifications(data.unreadCount || 0);
    } catch {
      // Ignore background badge sync error
    }
  }, []);

  const loadCurrentUser = useCallback(async () => {
    const storedToken = localStorage.getItem('foodloop_token');
    if (!storedToken) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      const sock = connectSocket(storedToken);
      if (sock) {
        sock.off('notification:new');
        sock.on('notification:new', () => {
          setUnreadNotifications((prev) => prev + 1);
        });
      }
      await syncNotificationsCount();
    } catch {
      localStorage.removeItem('foodloop_token');
      setToken(null);
      setUser(null);
      disconnectSocket();
    } finally {
      setLoading(false);
    }
  }, [syncNotificationsCount]);

  useEffect(() => {
    loadCurrentUser();
    return () => disconnectSocket();
  }, [loadCurrentUser]);

  const login = async (credentials) => {
    const { data } = await api.post('/auth/login', credentials);
    localStorage.setItem('foodloop_token', data.token);
    setToken(data.token);
    setUser(data.user);
    const sock = connectSocket(data.token);
    if (sock) {
      sock.off('notification:new');
      sock.on('notification:new', () => {
        setUnreadNotifications((prev) => prev + 1);
      });
    }
    await syncNotificationsCount();
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    localStorage.setItem('foodloop_token', data.token);
    setToken(data.token);
    setUser(data.user);
    const sock = connectSocket(data.token);
    if (sock) {
      sock.off('notification:new');
      sock.on('notification:new', () => {
        setUnreadNotifications((prev) => prev + 1);
      });
    }
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('foodloop_token');
    setToken(null);
    setUser(null);
    setUnreadNotifications(0);
    disconnectSocket();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user),
        unreadNotifications,
        setUnreadNotifications,
        syncNotificationsCount,
        refreshUser: loadCurrentUser,
        setUser,
        login,
        register,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
