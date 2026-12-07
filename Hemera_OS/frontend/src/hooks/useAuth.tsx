import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  authService,
  DEFAULT_SCHOOL_TENANT_ID,
  DEFAULT_TURMA_ID,
} from '@/services/api';

export type UserRole = 'professor' | 'aluno';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  schoolTenantId: string;
  turmaId: string;
}

export interface LoginOptions {
  email?: string;
  name?: string;
  token?: string;
  schoolTenantId?: string;
  turmaId?: string;
}

export interface RegisterPayload {
  name: string;
  username?: string;
  email: string;
  password: string;
  role?: UserRole;
}

export interface AuthContextType {
  user: User | null;
  role: UserRole | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (role: UserRole, options?: LoginOptions) => void;
  loginWithCredentials: (email: string, password: string) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<User>;
  logout: () => void;
}

const STORAGE_USER_KEY = '@Hemera:user';
const STORAGE_TOKEN_KEY = '@Hemera:token';
const STORAGE_ROLE_KEY = 'hemera_user_role';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function readStoredSession(): { user: User | null; token: string | null } {
  try {
    const rawUser = localStorage.getItem(STORAGE_USER_KEY);
    const storedToken = localStorage.getItem(STORAGE_TOKEN_KEY);
    if (rawUser) {
      const parsed = JSON.parse(rawUser) as Partial<User>;
      if (parsed.role === 'professor' || parsed.role === 'aluno') {
        return {
          user: {
            id: String(parsed.id || '1'),
            name: parsed.name || (parsed.role === 'professor' ? 'Professor Hemera' : 'Aluno Hemera'),
            email: parsed.email || 'usuario@hemera.os',
            role: parsed.role,
            schoolTenantId: parsed.schoolTenantId || DEFAULT_SCHOOL_TENANT_ID,
            turmaId: parsed.turmaId || DEFAULT_TURMA_ID,
          },
          token: storedToken || 'hemera-offline-demo-token',
        };
      }
    }

    const legacyRole = localStorage.getItem(STORAGE_ROLE_KEY);
    if (legacyRole === 'professor' || legacyRole === 'aluno') {
      return {
        user: {
          id: '1',
          name: legacyRole === 'professor' ? 'Professor Hemera' : 'Aluno Hemera',
          email: 'admin@hemera.os',
          role: legacyRole,
          schoolTenantId: DEFAULT_SCHOOL_TENANT_ID,
          turmaId: DEFAULT_TURMA_ID,
        },
        token: storedToken || 'hemera-offline-demo-token',
      };
    }
  } catch {
    // Sessão corrompida é descartada com segurança
  }
  return { user: null, token: null };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<{ user: User | null; token: string | null }>(() =>
    readStoredSession(),
  );

  const persistSession = useCallback((nextUser: User, nextToken: string) => {
    localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(nextUser));
    localStorage.setItem(STORAGE_TOKEN_KEY, nextToken);
    localStorage.setItem(STORAGE_ROLE_KEY, nextUser.role);
    setSession({ user: nextUser, token: nextToken });
  }, []);

  useEffect(() => {
    const restored = readStoredSession();
    if (restored.user) {
      setSession(restored);
    }
  }, []);

  const login = useCallback(
    (role: UserRole, options?: LoginOptions) => {
      const normalizedEmail = options?.email?.trim() || `${role}@hemera.os`;
      const derivedName =
        options?.name?.trim() ||
        normalizedEmail.split('@')[0] ||
        (role === 'professor' ? 'Professor Hemera' : 'Aluno Hemera');
      const nextUser: User = {
        id: '1',
        name: derivedName,
        email: normalizedEmail,
        role,
        schoolTenantId: options?.schoolTenantId || DEFAULT_SCHOOL_TENANT_ID,
        turmaId: options?.turmaId || DEFAULT_TURMA_ID,
      };
      persistSession(nextUser, options?.token || 'hemera-offline-demo-token');
    },
    [persistSession],
  );

  const loginWithCredentials = useCallback(
    async (email: string, password: string): Promise<User> => {
      const authData = await authService.login({ email, password });
      const nextUser: User = {
        id: String(authData.user.id),
        name: authData.user.name,
        email: authData.user.email,
        role: authData.user.role,
        schoolTenantId: authData.user.school_tenant_id || DEFAULT_SCHOOL_TENANT_ID,
        turmaId: authData.user.turma_id || DEFAULT_TURMA_ID,
      };
      persistSession(nextUser, authData.token);
      return nextUser;
    },
    [persistSession],
  );

  const register = useCallback(
    async (payload: RegisterPayload): Promise<User> => {
      const resolvedRole: UserRole =
        payload.role || (payload.email.toLowerCase().includes('prof') ? 'professor' : 'aluno');
      const authData = await authService.register({
        name: payload.name,
        username: payload.username || payload.email,
        email: payload.email,
        password: payload.password,
        role: resolvedRole,
      });

      const createdUser: User = {
        id: String(authData.user.id),
        name: authData.user.name || payload.name.trim(),
        email: authData.user.email || payload.email.trim(),
        role: authData.user.role || resolvedRole,
        schoolTenantId: authData.user.school_tenant_id || DEFAULT_SCHOOL_TENANT_ID,
        turmaId: authData.user.turma_id || DEFAULT_TURMA_ID,
      };
      persistSession(createdUser, authData.token);
      return createdUser;
    },
    [persistSession],
  );

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_USER_KEY);
    localStorage.removeItem(STORAGE_TOKEN_KEY);
    localStorage.removeItem(STORAGE_ROLE_KEY);
    setSession({ user: null, token: null });
  }, []);

  const role = session.user ? session.user.role : null;

  return (
    <AuthContext.Provider
      value={{
        user: session.user,
        role,
        token: session.token,
        isAuthenticated: Boolean(session.user),
        login,
        loginWithCredentials,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth deve ser usado dentro de um AuthProvider');
  }
  return context;
};
