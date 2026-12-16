import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { api, getToken, setToken } from "./api";
import type { AdminRole } from "./types";

export interface AuthUser {
  id: number;
  login: string;
  role: AdminRole;
}

interface AuthValue {
  isAuthed: boolean;
  user: AuthUser | null;
  login: (login: string, password: string) => Promise<void>;
  register: (login: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isAuthed, setAuthed] = useState(() => getToken() !== null);
  const [user, setUser] = useState<AuthUser | null>(null);

  // Token eskirsa yoki yaroqsiz bo'lsa, api.ts shu hodisani yuboradi
  useEffect(() => {
    const onLogout = () => {
      setAuthed(false);
      setUser(null);
    };
    window.addEventListener("auth:logout", onLogout);
    return () => window.removeEventListener("auth:logout", onLogout);
  }, []);

  useEffect(() => {
    if (!isAuthed) return;
    let cancelled = false;
    api<AuthUser>("/auth/me")
      .then((u) => {
        if (!cancelled) setUser(u);
      })
      .catch(() => {
        // 401 bo'lsa auth:logout hodisasi ishga tushadi
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthed]);

  async function login(loginName: string, password: string) {
    const data = await api<{ token: string; admin: AuthUser }>("/auth/login", {
      method: "POST",
      body: { login: loginName, password },
    });
    setToken(data.token);
    setUser(data.admin);
    setAuthed(true);
  }

  async function register(loginName: string, password: string) {
    const data = await api<{ token: string; admin: AuthUser }>("/auth/register", {
      method: "POST",
      body: { login: loginName, password },
    });
    setToken(data.token);
    setUser(data.admin);
    setAuthed(true);
  }

  function logout() {
    setToken(null);
    setUser(null);
    setAuthed(false);
  }

  return (
    <AuthContext.Provider value={{ isAuthed, user, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("AuthProvider kerak");
  return ctx;
}
