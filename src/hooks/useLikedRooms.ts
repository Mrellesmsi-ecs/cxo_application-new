// hooks/useLikedRooms.ts
import { useEffect, useMemo, useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type LikedRoomInfo = {
  id: string;
  name: string;
  brand: string;
  venue: string;
  timeLabel: string;
  dateLabel?: string;
  description?: string;
};

export type Going = "yes" | "no" | "maybe";

export type LikedRoom = LikedRoomInfo & {
  /** DB timestamp of the last message the user has read. null until first sync. */
  since: number | null;
  /** DB timestamp of the newest message in the room. */
  latest: number;
  unread: number;
  /** Position chosen by the user. */
  order?: number;
  going?: Going;
};

type State = Record<string, LikedRoom>;

const STORAGE_KEY = "cxo_liked_rooms";
const listeners = new Set<() => void>();
let state: State = {};
let activeRoomId: string | null = null;

function commit(next: State) {
  state = next;
  listeners.forEach((listener) => listener());
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
}

export const likedRoomsReady = AsyncStorage.getItem(STORAGE_KEY)
  .then((raw) => {
    if (!raw) return;
    state = { ...JSON.parse(raw), ...state };
    listeners.forEach((listener) => listener());
  })
  .catch(() => {});

export const subscribeLikedRooms = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const getLikedRooms = () => state;

const pickInfo = ({
  id, name, brand, venue, timeLabel, dateLabel, description,
}: LikedRoomInfo): LikedRoomInfo => ({
  id, name, brand, venue, timeLabel,
  dateLabel: dateLabel || undefined,
  description: description || undefined,
});

export async function toggleLike(info: LikedRoomInfo) {
  // Writing before the saved likes finish loading would overwrite them.
  await likedRoomsReady;
  if (state[info.id]) {
    const { [info.id]: _removed, ...rest } = state;
    commit(rest);
    return;
  }
  commit({
    ...state,
    [info.id]: { ...pickInfo(info), since: null, latest: 0, unread: 0, order: Date.now() },
  });
}

/** Fills in details that were added after a room was liked (date, description). */
export async function syncLikedInfo(rooms: LikedRoomInfo[]) {
  await likedRoomsReady;
  let next = state;
  for (const room of rooms) {
    const liked = state[room.id];
    if (!liked) continue;
    const info = pickInfo(room);
    if ((Object.keys(info) as (keyof LikedRoomInfo)[]).some((k) => liked[k] !== info[k])) {
      next = { ...next, [room.id]: { ...liked, ...info } };
    }
  }
  if (next !== state) commit(next);
}

export function setGoing(id: string, going: Going | undefined) {
  const room = state[id];
  if (room) commit({ ...state, [id]: { ...room, going } });
}

export function reorderLikedRooms(ids: string[]) {
  const next = { ...state };
  ids.forEach((id, order) => {
    if (next[id]) next[id] = { ...next[id], order };
  });
  commit(next);
}

/** Applies what the server reported. Returns the room before and after. */
export function applyRoomSummary(id: string, summary: { count: number; latest: number }) {
  const before = state[id];
  if (!before) return null;

  const read = before.since === null || id === activeRoomId;
  const after: LikedRoom = {
    ...before,
    latest: summary.latest,
    since: read ? summary.latest : before.since,
    unread: read ? 0 : summary.count,
  };

  if (after.latest !== before.latest || after.since !== before.since || after.unread !== before.unread) {
    commit({ ...state, [id]: after });
  }
  return { before, after };
}

/** Call from the chat screen: while it's open, the room counts as read. */
export function useMarkRoomActive(id: string) {
  useEffect(() => {
    activeRoomId = id;
    const room = state[id];
    if (room?.unread) {
      commit({ ...state, [id]: { ...room, since: room.latest, unread: 0 } });
    }
    return () => {
      activeRoomId = null;
    };
  }, [id]);
}

export function useLikedRooms() {
  const snapshot = useSyncExternalStore(subscribeLikedRooms, getLikedRooms);
  return useMemo(
    () => Object.values(snapshot).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [snapshot],
  );
}

export function useLikedRoom(id: string) {
  return useSyncExternalStore(subscribeLikedRooms, () => state[id]);
}

export function useIsLiked(id: string) {
  return useSyncExternalStore(subscribeLikedRooms, () => id in state);
}
