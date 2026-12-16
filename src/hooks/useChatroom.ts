// hooks/useChatRoom.ts
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import {
  ChatMessage,
  ChatType,
  ServerEvent,
  Session,
  getSession,
  protocol,
} from "../config/chat";

import { logger } from "../services/api/logger";

export type ChatStatus =
  | "connecting"
  | "online"
  | "offline"
  | "unauthenticated"
  | "denied";

const time = (m: ChatMessage) =>
  m.timestamp ? new Date(m.timestamp).getTime() : 0;
export const keyOf = (m: ChatMessage) =>
  `${m.uid ?? m.guest_id}|${Math.floor(time(m) / 1000)}|${m.message}`;

function merge(a: ChatMessage[], b: ChatMessage[]) {
  const map = new Map([...a, ...b].map((m) => [keyOf(m), m]));
  return [...map.values()].sort((x, y) => time(x) - time(y));
}

type Pending = { text: string; finish: (ok: boolean) => void };

export function useChatRoom(roomId: string, chatType: ChatType) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<ChatStatus>("connecting");
  const [session, setSession] = useState<Session | null>(null);
  const [online, setOnline] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const socket = useRef<WebSocket | null>(null);
  const pending = useRef<Pending | null>(null);

  useEffect(() => {
    let disposed = false;
    let attempt = 0;
    let generation = 0;
    let denied = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setMessages([]);
    setError(null);

    const connect = async () => {
      if (denied) return;
      const gen = ++generation;
      clearTimeout(timer);
      pending.current?.finish(false);
      socket.current?.close();
      setStatus("connecting");

      let current: Session | null = null;
      try {
        current = await getSession(chatType);
      } catch (e) {
        logger.warn("chat: getSession() threw", String(e));
      }
      if (disposed || gen !== generation) return;
      if (!current) {
        logger.warn(
          `chat: getSession("${chatType}") returned null. Check config/chat.ts`,
        );
        return setStatus("unauthenticated");
      }
      const me = current;
      setSession(me);

      const url = protocol.url(roomId, chatType, me.token);
      logger.info(
        `chat: connecting to ${protocol.url(roomId, chatType, "***")}`,
      );
      const ws = new WebSocket(url);
      socket.current = ws;

      ws.onopen = () => {
        if (gen !== generation) return;
        logger.info("chat: connected");
        setStatus("online");
        setError(null);
      };

      ws.onmessage = (e) => {
        if (gen !== generation) return;
        let data: ServerEvent;
        try {
          data = JSON.parse(e.data);
        } catch (err) {
          logger.warn(
            `chat: server sent invalid JSON: ${String(e.data).slice(0, 300)}`,
            String(err),
          );
          return;
        }
        logger.info(`chat: received ${data.type ?? "error"}`, data);

        switch (data.type) {
          case "message-history": {
            attempt = 0;
            const history = data.messages;
            setMessages((prev) => merge(prev, history));
            break;
          }
          case "message": {
            const msg = data;
            setMessages((prev) => merge(prev, [msg]));
            const sender = me.kind === "guest" ? msg.guest_id : msg.uid;
            if (
              String(sender) === me.id &&
              msg.message.trim() === pending.current?.text
            ) {
              pending.current.finish(true);
            }
            break;
          }
          case "message-cooldown":
            setCooldownUntil(Date.now() + data.retryAfter);
            pending.current?.finish(false);
            break;
          case "total-clients":
            setOnline(data.total);
            break;
          default:
            if (data.error) {
              setError(data.error);
              pending.current?.finish(false);
            }
        }
      };

      ws.onerror = (e) => {
        logger.warn(
          "chat: socket error. Is the server running and HOST correct?",
          (e as { message?: string }).message,
        );
      };

      ws.onclose = (e) => {
        logger.warn(
          `chat: closed. code=${e.code} reason=${e.reason || "(none)"}`,
        );
        if (disposed || gen !== generation) return;
        pending.current?.finish(false);
        // 1008 = rejected by the server (auth, room, type). Retrying won't help.
        if (e.code === 1008) {
          denied = true;
          if (e.reason) setError(e.reason);
          return setStatus("denied");
        }
        setStatus("offline");
        timer = setTimeout(connect, Math.min(1000 * 2 ** attempt++, 15000));
      };
    };

    connect();

    const sub = AppState.addEventListener("change", (state) => {
      const rs = socket.current?.readyState;
      if (
        state === "active" &&
        rs !== WebSocket.OPEN &&
        rs !== WebSocket.CONNECTING
      ) {
        connect();
      }
    });

    return () => {
      disposed = true;
      generation++;
      clearTimeout(timer);
      sub.remove();
      pending.current?.finish(false);
      socket.current?.close();
      socket.current = null;
    };
  }, [roomId, chatType]);

  // Resolves true only once the server broadcasts the message back.
  const send = useCallback(
    (text: string) =>
      new Promise<boolean>((resolve) => {
        const body = text.trim();
        const ws = socket.current;
        if (!body || pending.current || ws?.readyState !== WebSocket.OPEN) {
          logger.warn("chat: send blocked", {
            empty: !body,
            waitingForPrevious: !!pending.current,
            readyState: ws?.readyState,
          });
          return resolve(false);
        }
        const timeout = setTimeout(() => {
          logger.warn(
            "chat: no echo after 10s. Check validateMessage.js and the server console",
          );
          setError("Message wasn't confirmed by the server.");
          pending.current?.finish(false);
        }, 10000);
        pending.current = {
          text: body,
          finish: (ok) => {
            clearTimeout(timeout);
            pending.current = null;
            if (ok) {
              setError(null);
              setCooldownUntil(Date.now() + 5000);
            }
            resolve(ok);
          },
        };
        setError(null);
        const payload = protocol.send(roomId, chatType, body);
        logger.info("chat: sending", payload);
        ws.send(JSON.stringify(payload));
      }),
    [roomId, chatType],
  );

  return { messages, status, session, online, error, cooldownUntil, send };
}
