import React, { createContext, useContext, useReducer, type ReactNode } from 'react';
import { getToken, setToken as setApiToken, removeToken as removeApiToken } from '../api/apiClient';

type AuthState = {
  token: string | null;
  isAuthenticated: boolean;
};

type AuthAction = 
  | { type: 'LOGIN'; payload: string }
  | { type: 'LOGOUT' };

const initialState: AuthState = {
  token: getToken(),
  isAuthenticated: !!getToken(),
};

function authReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case 'LOGIN':
      setApiToken(action.payload);
      return { token: action.payload, isAuthenticated: true };
    case 'LOGOUT':
      removeApiToken();
      return { token: null, isAuthenticated: false };
    default:
      return state;
  }
}

type AuthContextType = {
  state: AuthState;
  dispatch: React.Dispatch<AuthAction>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(authReducer, initialState);

  return (
    <AuthContext.Provider value={{ state, dispatch }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
