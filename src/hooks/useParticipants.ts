// hooks/useParticipants.ts
import { useEffect, useState, useSyncExternalStore } from "react";
import { CHAT_WS_URL, getSession } from "../config/chat";

export type Participant = {
  id: string;
  kind: "user" | "guest";
  name: string;
  company: string;
  online: boolean;
};

export type RoomRef = { id: string; name: string };

/* ------------------------- one sheet for the whole app ------------------------- */

let target: RoomRef | null = null;
const listeners = new Set<() => void>();
const emit = (next: RoomRef | null) => {
  target = next;
  listeners.forEach((l) => l());
};

export const openParticipants = (room: RoomRef) => emit(room);
export const closeParticipants = () => emit(null);
export const useParticipantsTarget = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => target,
  );

/* ------------------------------ loading and cache ------------------------------ */

const TTL_MS = 60_000;
const TIMEOUT_MS = 8000;
const CONCURRENCY = 2;

const cache = new Map<string, { at: number; list: Participant[] }>();
const inFlight = new Map<string, Promise<Participant[]>>();
const waiting: Array<() => void> = [];
let active = 0;

// Many cards ask at once. Only a couple of sockets run at a time.
const acquire = () =>
  new Promise<void>((resolve) => {
    const start = () => {
      active++;
      resolve();
    };
    if (active < CONCURRENCY) start();
    else waiting.push(start);
  });
const release = () => {
  active--;
  waiting.shift()?.();
};

async function fetchOnce(roomId: string): Promise<Participant[]> {
  const session = await getSession("private");
  if (!session) throw new Error("Please log in to see participants.");

  return new Promise((resolve, reject) => {
    const ws = new WebSocket(
      `${CHAT_WS_URL}/?type=participants&channel=${encodeURIComponent(roomId)}&token=${encodeURIComponent(session.token)}`,
    );
    const timer = setTimeout(() => {
      reject(new Error("Taking too long. Try again."));
      ws.close();
    }, TIMEOUT_MS);

    ws.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.type !== "participants") return;
        clearTimeout(timer);
        resolve(data.participants);
      } catch {
        /* ignore malformed frames */
      }
    };
    // After a successful resolve, this reject is a no-op.
    ws.onclose = (e) => {
      clearTimeout(timer);
      reject(new Error(e.code === 1008 && e.reason ? e.reason : "Couldn't load participants."));
    };
  });
}

export function loadParticipants(roomId: string, fresh = false): Promise<Participant[]> {
  const hit = cache.get(roomId);
  if (!fresh && hit && Date.now() - hit.at < TTL_MS) return Promise.resolve(hit.list);

  let request = inFlight.get(roomId);
  if (!request) {
    request = (async () => {
      await acquire();
      try {
        const list = await fetchOnce(roomId);
        cache.set(roomId, { at: Date.now(), list });
        return list;
      } finally {
        release();
        inFlight.delete(roomId);
      }
    })();
    inFlight.set(roomId, request);
  }
  return request;
}

type State =
  | { status: "loading" | "error"; participants: Participant[]; message?: string }
  | { status: "ready"; participants: Participant[] };

/** `fresh` skips the cache. Cards use the cache, the full sheet doesn't. */
export function useParticipants(roomId: string | null, fresh = false): State {
  const [state, setState] = useState<State>({ status: "loading", participants: [] });

  useEffect(() => {
    if (!roomId) return;
    let live = true;
    const hit = cache.get(roomId);
    setState(hit ? { status: "ready", participants: hit.list } : { status: "loading", participants: [] });

    loadParticipants(roomId, fresh).then(
      (list) => live && setState({ status: "ready", participants: list }),
      (err: Error) => live && setState({ status: "error", participants: [], message: err.message }),
    );
    return () => {
      live = false;
    };
  }, [roomId, fresh]);

  return state;
}
