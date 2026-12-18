// hooks/useRoomWatcher.ts
import { useEffect } from "react";
import { AppState } from "react-native";
import { CHAT_WS_URL, getSession } from "../config/chat";
import { logger } from "../services/api/logger";
import { syncRoomNotification } from "@/features/notifications/useNotifications";
import {
  applyRoomSummary,
  getLikedRooms,
  likedRoomsReady,
  subscribeLikedRooms,
} from "./useLikedRooms";

type ServerEvent = {
  type: "unread";
  rooms: Record<string, { count: number; latest: number }>;
};

const watchPayload = () =>
  JSON.stringify({
    type: "watch",
    rooms: Object.fromEntries(
      Object.values(getLikedRooms()).map((room) => [room.id, room.since]),
    ),
  });

/** Keeps one lightweight socket open that reports unread counts for liked rooms. */
export function useRoomWatcher(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;

    let ws: WebSocket | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempt = 0;
    let generation = 0;
    let denied = false;
    let disposed = false;
    let lastSent = "";

    const close = () => {
      generation++;
      clearTimeout(timer);
      ws?.close();
      ws = null;
      lastSent = "";
    };

    const sync = () => {
      if (ws?.readyState !== WebSocket.OPEN) return;
      const payload = watchPayload();
      if (payload === lastSent) return;
      lastSent = payload;
      ws.send(payload);
    };

    const connect = async () => {
      close();
      if (denied || disposed || AppState.currentState === "background") return;
      if (Object.keys(getLikedRooms()).length === 0) return;

      const gen = generation;
      const session = await getSession("private").catch(() => null);
      if (!session || gen !== generation) return;

      ws = new WebSocket(
        `${CHAT_WS_URL}/?type=watch&token=${encodeURIComponent(session.token)}`,
      );

      ws.onopen = () => {
        attempt = 0;
        sync();
      };

      ws.onmessage = (e) => {
        let event: ServerEvent;
        try {
          event = JSON.parse(e.data);
        } catch {
          return;
        }
        if (event.type !== "unread") return;

        for (const [id, summary] of Object.entries(event.rooms)) {
          const change = applyRoomSummary(id, summary);
          if (change) syncRoomNotification(change.before, change.after);
        }
        // Reading a room moves its `since`, which the server needs to know.
        sync();
      };

      ws.onclose = (e) => {
        if (gen !== generation) return;
        ws = null;
        logger.warn(
          `room-watch: closed. code=${e.code} reason=${e.reason || "(none)"}`,
        );
        if (e.code === 1008) {
          denied = true;
          return;
        }
        timer = setTimeout(connect, Math.min(1000 * 2 ** attempt++, 30000));
      };
    };

    likedRoomsReady.then(connect);

    const unsubscribe = subscribeLikedRooms(() => {
      const count = Object.keys(getLikedRooms()).length;
      if (count === 0) close();
      else if (!ws) connect();
      else sync();
    });

    const appState = AppState.addEventListener("change", (next) => {
      if (next === "active" && !ws) connect();
      if (next === "background") close();
    });

    return () => {
      disposed = true;
      unsubscribe();
      appState.remove();
      close();
    };
  }, [enabled]);
}
