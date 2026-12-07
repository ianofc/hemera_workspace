import React from 'react';
import { AuthProvider, useAuth, type User, type UserRole } from '@/hooks/useAuth';

export interface HemeraContextData {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (username: string, token: string) => Promise<void>;
  logout: () => void;
}

/**
 * Camada de compatibilidade sobre o AuthProvider unificado (src/hooks/useAuth.tsx).
 * Evita conflitos entre dois provedores de autenticação no Hemera OS.
 */
export const HemeraProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return <AuthProvider>{children}</AuthProvider>;
};

export const useHemera = (): HemeraContextData => {
  const { user, token, isAuthenticated, login: authLogin, logout } = useAuth();

  const login = async (username: string, newToken: string) => {
    const resolvedRole: UserRole = username.toLowerCase().includes('prof') ? 'professor' : 'aluno';
    authLogin(resolvedRole, {
      name: username.charAt(0).toUpperCase() + username.slice(1),
      email: username.includes('@') ? username : `${username}@hemera.os`,
      token: newToken,
    });
  };

  return {
    user,
    token,
    isAuthenticated,
    login,
    logout,
  };
};
