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

export type Reader = {
  id: string;
  kind: "user" | "guest";
  name: string;
  at: number;
};

type TypingEvent =
  | { type: "seen"; readers: Reader[] }
  | { type: "typing-enabled" }
  | { type: "typing"; id: string; isTyping: boolean };

type SendResult = { ok: boolean; retry?: boolean };
type Pending = { text: string; finish: (ok: boolean, retry?: boolean) => void };

export type OutgoingMessage = {
  localId: string;
  text: string;
  state: "sending" | "failed";
};

export function useChatRoom(roomId: string, chatType: ChatType) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<ChatStatus>("connecting");
  const [session, setSession] = useState<Session | null>(null);
  const [online, setOnline] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const socket = useRef<WebSocket | null>(null);
  const pending = useRef<Pending | null>(null);
  const [someoneTyping, setSomeoneTyping] = useState(false);
  const typers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const canType = useRef(false);
  const typingSentAt = useRef(0);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const [readers, setReaders] = useState<Reader[]>([]);
  const [canSee, setCanSee] = useState(false);
  const seenSent = useRef(0);

  const clearTypers = useCallback(() => {
    typers.current.forEach(clearTimeout);
    typers.current.clear();
    clearTimeout(idleTimer.current);
    canType.current = false;
    typingSentAt.current = 0;
    seenSent.current = 0;
    setCanSee(false);
    setSomeoneTyping(false);
  }, []);

  const newest = messages.length ? time(messages[messages.length - 1]) : 0;

  const markSeen = useCallback(() => {
    const ws = socket.current;
    if (!canSee || ws?.readyState !== WebSocket.OPEN) return;
    if (!newest || newest <= seenSent.current) return;
    seenSent.current = newest;
    ws.send(JSON.stringify({ type: "seen", at: newest }));
  }, [canSee, newest]);

  const setTyping = useCallback((isTyping: boolean) => {
    clearTimeout(idleTimer.current);
    const ws = socket.current;
    if (!canType.current || ws?.readyState !== WebSocket.OPEN) return;

    if (isTyping) {
      idleTimer.current = setTimeout(() => setTyping(false), 2500);
      if (Date.now() - typingSentAt.current < 2000) return;
      typingSentAt.current = Date.now();
    } else {
      if (!typingSentAt.current) return;
      typingSentAt.current = 0;
    }
    ws.send(JSON.stringify({ type: "typing", isTyping }));
  }, []);

  useEffect(() => {
    let disposed = false;
    let attempt = 0;
    let generation = 0;
    let denied = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setMessages([]);
    setReaders([]);
    setError(null);

    const connect = async () => {
      if (denied) return;
      const gen = ++generation;
      clearTimeout(timer);
      pending.current?.finish(false);
      clearTypers();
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
        let data: ServerEvent | TypingEvent;
        try {
          data = JSON.parse(e.data);
        } catch (err) {
          logger.warn(
            `chat: server sent invalid JSON: ${String(e.data).slice(0, 300)}`,
            String(err),
          );
          return;
        }
        if (data.type === "typing-enabled") {
          canType.current = true;
          return;
        }
        if (data.type === "seen") {
          setReaders(data.readers);
          setCanSee(true);
          return;
        }
        if (data.type === "typing") {
          const { id } = data;
          const map = typers.current;
          clearTimeout(map.get(id));
          if (data.isTyping) {
            map.set(
              id,
              setTimeout(() => {
                map.delete(id);
                setSomeoneTyping(map.size > 0);
              }, 6500),
            );
          } else {
            map.delete(id);
          }
          setSomeoneTyping(map.size > 0);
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
            pending.current?.finish(false, true);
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
        clearTypers();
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
      clearTypers();
      socket.current?.close();
      socket.current = null;
    };
  }, [roomId, chatType, clearTypers]);

  // Resolves true only once the server broadcasts the message back.
  const send = useCallback(
    (text: string) =>
      new Promise<SendResult>((resolve) => {
        const body = text.trim();
        const ws = socket.current;
        if (!body || pending.current || ws?.readyState !== WebSocket.OPEN) {
          logger.warn("chat: send blocked", {
            empty: !body,
            waitingForPrevious: !!pending.current,
            readyState: ws?.readyState,
          });
          return resolve({ ok: false });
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
          finish: (ok, retry) => {
            clearTimeout(timeout);
            pending.current = null;
            if (ok) {
              setError(null);
              setCooldownUntil(Date.now() + 5000);
            }
            resolve({ ok, retry });
          },
        };
        setTyping(false);
        setError(null);
        const payload = protocol.send(roomId, chatType, body);
        logger.info("chat: sending", payload);
        ws.send(JSON.stringify(payload));
      }),
    [roomId, chatType, setTyping],
  );

  // Outbox: messages appear immediately and are sent one by one,
  // waiting out the server's cooldown when needed.
  const [outbox, setOutbox] = useState<OutgoingMessage[]>([]);
  const [attemptTick, setAttemptTick] = useState(0);
  const inFlight = useRef(false);
  const nextId = useRef(0);

  useEffect(() => setOutbox([]), [roomId, chatType]);

  useEffect(() => {
    const next = outbox.find((m) => m.state === "sending");
    if (!next || inFlight.current || status !== "online") return;

    const delay = Math.max(0, cooldownUntil - Date.now() + 150);
    const timer = setTimeout(async () => {
      inFlight.current = true;
      const result = await send(next.text);
      inFlight.current = false;

      if (result.ok) {
        setOutbox((q) => q.filter((m) => m.localId !== next.localId));
      } else if (!result.retry) {
        setOutbox((q) =>
          q.map((m) =>
            m.localId === next.localId ? { ...m, state: "failed" } : m,
          ),
        );
      }
      setAttemptTick((n) => n + 1);
    }, delay);

    return () => clearTimeout(timer);
  }, [outbox, status, cooldownUntil, attemptTick, send]);

  const sendMessage = useCallback((text: string) => {
    const body = text.trim();
    if (!body) return;
    const localId = `local-${++nextId.current}`;
    setOutbox((q) => [...q, { localId, text: body, state: "sending" }]);
  }, []);

  const retryMessage = useCallback((localId: string) => {
    setOutbox((q) =>
      q.map((m) => (m.localId === localId ? { ...m, state: "sending" } : m)),
    );
  }, []);

  return {
    messages,
    status,
    session,
    online,
    error,
    outbox,
    sendMessage,
    retryMessage,
    someoneTyping,
    setTyping,
    readers,
    markSeen,
  };
}
