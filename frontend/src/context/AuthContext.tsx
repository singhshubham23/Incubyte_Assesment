import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { apiRequest } from "../services/api";
import type { User } from "../types";

type AuthResponse = {
  user: User;
  token: string;
};

type AuthContextValue = {
  user: User | null;
  token: string | null;
  authenticate: (input: {
    mode: "login" | "register";
    name?: string;
    email: string;
    password: string;
  }) => Promise<void>;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthResponse | null>(null);

  async function authenticate(input: {
    mode: "login" | "register";
    name?: string;
    email: string;
    password: string;
  }) {
    const path = input.mode === "register" ? "/api/auth/register" : "/api/auth/login";
    const body = input.mode === "register"
      ? { name: input.name, email: input.email, password: input.password }
      : { email: input.email, password: input.password };
    const response = await apiRequest<AuthResponse>(path, { method: "POST", body });
    setSession(response);
  }

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      authenticate,
      signOut: () => setSession(null),
    }),
    [session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider.");
  return context;
}
