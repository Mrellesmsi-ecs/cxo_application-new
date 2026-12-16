// config/chat.ts
import AsyncStorage from "@react-native-async-storage/async-storage";
import { logger } from "../services/api/logger";

// Use your computer's LAN IP on a real device. "localhost" is the phone itself.
// Android emulator: 10.0.2.2
const HOST = "10.105.36.21";

export const CHAT_WS_URL = `ws://${HOST}:8883`;

export type ChatType = "private" | "public";
export type Session = { token: string; id: string; kind: "user" | "guest" };

// Must match STORAGE_KEY in AuthContext.tsx
const STORAGE_KEY = "cxo_user";

function decodeJwt(token: string): Record<string, unknown> {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(part + "=".repeat((4 - (part.length % 4)) % 4)));
  } catch {
    return {};
  }
}

export async function getSession(chatType: ChatType): Promise<Session | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) {
    logger.warn(`session: nothing stored under "${STORAGE_KEY}". Log in again`);
    return null;
  }

  const user = JSON.parse(raw);
  const token = user?.token;
  if (typeof token !== "string" || !token) {
    logger.warn(
      "session: stored user has no token. Stored fields:",
      Object.keys(user ?? {}),
    );
    return null;
  }

  // Same order as getUserId() in socketHandler.js, so "is this my message?" matches.
  const claims = decodeJwt(token);
  const id =
    claims.uid ??
    claims.user_id ??
    claims.sub ??
    claims.username ??
    user.uid ??
    user.user_id ??
    user.id;
  if (id == null || id === "") {
    logger.warn("session: no user id in the token or the stored user");
    return null;
  }

  return { token, id: String(id), kind: "user" };
}

export type ChatMessage = {
  type: "message";
  uid: string | number | null;
  guest_id: string | number | null;
  from: string | null;
  channel: string;
  message: string;
  is_anonymous: boolean;
  anonymous_name: string | null;
  timestamp: string | number | null;
};

export type ServerEvent =
  | ChatMessage
  | { type: "message-history"; channel: string; messages: ChatMessage[] }
  | { type: "message-cooldown"; error: string; retryAfter: number }
  | { type: "total-clients"; channel?: string; total: number }
  | { type?: undefined; error: string };

export const protocol = {
  // socketHandler reads `channel` (the raw room id) and `type` from the query.
  // How `token` is read depends on authenticateSocket.js.
  url: (roomId: string, chatType: ChatType, token: string) =>
    `${CHAT_WS_URL}/?channel=${encodeURIComponent(roomId)}` +
    `&type=${chatType}&token=${encodeURIComponent(token)}`,
  // The shape of this depends on validateMessage.js.
  send: (roomId: string, chatType: ChatType, text: string) => ({
    type: "message",
    channel: `room:${chatType}:${roomId}`,
    message: text,
    anonymity: false,
    anonymousName: null,
  }),
};
