import { useEffect, useState } from 'react';
import { AuthContext } from './contextValue';
import { apiRequest } from '../utils/api';


export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadUser() {
      try {
        const currentUser = await apiRequest('/auth/me');

        if (active) setUser(currentUser);
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadUser();

    return () => {
      active = false;
    };
  }, []);

  async function login(email, password) {
    const result = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password },
    });

    setUser(result.user);
    return result.user;
  }

  async function register(displayName, email, password) {
    const result = await apiRequest('/auth/register', {
      method: 'POST',
      body: { display_name: displayName, email, password },
    });

    setUser(result.user);
    return result.user;
  }

  async function logout() {
    await apiRequest('/auth/logout', { method: 'POST' });
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
