import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { APIClient } from './api';
import { UserSession } from './types';

interface AuthContextType {
  session: UserSession | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
  apiClient: APIClient;
}

export function AuthProvider({ children, apiClient }: AuthProviderProps) {
  const [session, setSession] = useState<UserSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check for existing session
    checkSession();
  }, []);

  const checkSession = async () => {
    try {
      // Would check local storage for token
      setIsLoading(false);
    } catch (error) {
      setIsLoading(false);
    }
  };

  const login = async (email: string, password: string) => {
    const newSession = await apiClient.login(email, password);
    setSession(newSession);
    // Would save to local storage
  };

  const logout = async () => {
    await apiClient.logout();
    setSession(null);
    // Would clear local storage
  };

  return (
    <AuthContext.Provider value={{ session, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
