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

type AuthContextValue = {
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

/**
 * Normalizes whatever the backend returns into a `User` with a `.token`.
 * Accepts:
 *  - { token, ...user }              (flat)
 *  - { accessToken, ...user }        (flat, alt name)
 *  - { access_token, ...user }       (flat, snake_case)
 *  - { user: {...}, token }          (nested)
 *  - { user: {...}, accessToken }    (nested, alt name)
 *  - { data: { user, token } }       (double-nested)
 */
function normalizeUser(raw: any): User {
  if (!raw || typeof raw !== "object") {
    throw new Error("Login response was not an object.");
  }

  // Unwrap `data` if present
  const root = raw.data && typeof raw.data === "object" ? raw.data : raw;

  // Unwrap `user` if nested
  const userPart =
    root.user && typeof root.user === "object" ? root.user : root;

  // Pull the token from every common location
  const token =
    root.token ??
    root.accessToken ??
    root.access_token ??
    userPart.token ??
    userPart.accessToken ??
    userPart.access_token ??
    undefined;

  // Merge so we keep all fields, but guarantee `.token`
  const merged: User = {
    ...userPart,
    ...root, // root-level fields win (id/email usually live here)
    token, // ...but always expose `.token`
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
          // Re-normalize on hydrate in case the stored shape is old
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

    if (__DEV__) {
      console.log("[auth] login response:", raw);
    }

    const u = normalizeUser(raw);

    if (__DEV__ && !u.token) {
      console.warn(
        "[auth] login response has no recognizable token field. " +
          "Authenticated calls (AgendaBuilder / Sponsors) will fail. " +
          "Add the correct field name in `normalizeUser`.",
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
