import { createContext, useContext, useState } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);

function normalizeUser(user) {
  return user ? { ...user, must_change_password: Number(user.must_change_password) === 1 ? 1 : 0 } : null;
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [user, setUser] = useState(() => {
    try { return normalizeUser(JSON.parse(localStorage.getItem('user'))); } catch { return null; }
  });

  async function login(username, password) {
    const data = await api('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });
    localStorage.setItem('token', data.token);
    const signedInUser = normalizeUser(data.user);
    localStorage.setItem('user', JSON.stringify(signedInUser));
    setToken(data.token);
    setUser(signedInUser);
    return signedInUser;
  }

  async function register(company_name, full_name, username, password, confirmPassword) {
    const data = await api('/auth/register', { method: 'POST', body: JSON.stringify({ company_name, full_name, username, password, confirmPassword }) });
    localStorage.setItem('token', data.token);
    const registeredUser = normalizeUser(data.user);
    localStorage.setItem('user', JSON.stringify(registeredUser));
    setToken(data.token);
    setUser(registeredUser);
    return registeredUser;
  }

  async function changePassword(currentPassword, newPassword, confirmPassword) {
    const data = await api('/auth/change-password', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword, confirmPassword }) });
    const changed = normalizeUser(data.user);
    if (!changed) throw new Error('Password changed, but the updated account could not be loaded. Please sign in again.');
    localStorage.setItem('user', JSON.stringify(changed));
    setUser(changed);
  }

  function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
  }

  return <AuthContext.Provider value={{ token, user, login, register, logout, changePassword }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
