import React, {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { loginRequest } from "../services/api";
import type { User } from "../types";

export type AuthContextValue = {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const STORAGE_KEY = "cxo_user";

export const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  signIn: async () => {},
  signOut: async () => {},
});

function normalizeUser(raw: any): User {
  if (!raw || typeof raw !== "object") {
    throw new Error("Login response was not an object.");
  }

  const root = raw.data && typeof raw.data === "object" ? raw.data : raw;
  const userPart =
    root.user && typeof root.user === "object" ? root.user : root;

  const token =
    root.token ??
    root.accessToken ??
    root.access_token ??
    userPart.token ??
    userPart.accessToken ??
    userPart.access_token ??
    undefined;

  const merged: User = {
    ...userPart,
    ...root,
    token,
  };

  return merged;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          setUser(normalizeUser(JSON.parse(raw)));
        }
      } catch (e) {
        console.warn("[auth] could not hydrate user from storage", e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const raw = await loginRequest(email, password);
    if (__DEV__) console.log("[auth] login response:", raw);

    const u = normalizeUser(raw);

    if (__DEV__ && !u.token) {
      console.warn(
        "[auth] login response has no recognizable token field. " +
          "Authenticated calls will fail. Add the correct field in normalizeUser.",
        raw,
      );
    }

    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(u));
    setUser(u);
  }, []);

  const signOut = useCallback(async () => {
    await AsyncStorage.removeItem(STORAGE_KEY);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, signIn, signOut }),
    [user, loading, signIn, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
