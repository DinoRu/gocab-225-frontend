"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  api,
  getToken,
  setTokens,
  clearToken,
  setUnauthorizedHandler,
} from "@/lib/api";
import { takeReturn } from "@/lib/returnTo";
import type { CurrentUser, RegisterInput } from "@/lib/types";

interface AuthState {
  user: CurrentUser | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (data: RegisterInput) => Promise<void>; // inscription publique (compte client)
  logout: () => void;
  refreshUser: () => Promise<void>; // relit /auth/me (ex. après changement de photo de profil)
  isAdmin: boolean;
  isCentre: boolean;
  isGuest: boolean; // visiteur sans compte : consulte la boutique
  isClient: boolean; // compte boutique : n'accède qu'à /boutique
}

/** Un membre de l'équipe s'est déjà connecté sur cet appareil. */
export const STAFF_KEY = "gocab_staff";

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  // Déconnexion : vide le token, l'utilisateur, et renvoie au login.
  const logout = useCallback(async () => {
    await api.logout(); // révoque le refresh côté serveur
    clearToken();
    setUser(null);
    router.push("/login");
  }, [router]);

  // Branche le handler 401 du client API sur le logout.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearToken();
      // AuthGuard renvoie à la connexion, sauf dans la boutique, qui se consulte sans compte.
      setUser(null);
    });
  }, []);

  // Appareil de l'équipe : l'adresse du site y mène à la connexion, pas à la boutique (voir AuthGuard).
  useEffect(() => {
    if (user && user.role !== "client") localStorage.setItem(STAFF_KEY, "1");
  }, [user]);

  // Au démarrage : si un token existe, on récupère l'utilisateur.
  useEffect(() => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .me()
      .then((u) => setUser(u))
      .catch(() => {
        clearToken();
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(
    async (username: string, password: string) => {
      const { access_token, refresh_token } = await api.login(
        username,
        password,
      );
      setTokens(access_token, refresh_token);
      const u = await api.me();
      setUser(u);
      // Le centre n'a qu'un module → on l'y envoie directement.
      router.push(
        u.role === "centre" ? "/centres" : u.role === "client" ? (takeReturn() ?? "/boutique") : "/accueil",
      );
    },
    [router],
  );

  const register = useCallback(
    async (data: RegisterInput) => {
      const { access_token, refresh_token } = await api.register(data);
      setTokens(access_token, refresh_token);
      // AuthGuard quitte la page d'inscription dès que l'utilisateur est connu.
      setUser(await api.me());
    },
    [],
  );

  const refreshUser = useCallback(async () => {
    setUser(await api.me());
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        refreshUser,
        isAdmin: user?.role === "admin",
        isCentre: user?.role === "centre",
        isGuest: !loading && !user,
        isClient: user?.role === "client",
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth doit être utilisé dans AuthProvider.");
  return ctx;
}
