import { useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type Category = "sessions" | "updates" | "networking";
let store = {
  read: [] as string[],
  deleted: [] as string[],
  muted: [] as Category[],
  tipSeen: false,
  attendanceSeen: [] as string[],
  attendanceBaselined: false,
  boothSeen: [] as string[],
  boothBaselined: false,
  created: [] as AppNotification[], // notifications made by the app (newest first)
};
export type AppNotification = {
  id: string;
  title: string;
  message: string;
  date: string;
  category: Category;
  /** Set on chat notifications. Tapping them opens this room. */
  room?: { id: string; name: string; unread: number };
};

// SAMPLE DATA
const NOTIFICATIONS: AppNotification[] = [];

const STORAGE_KEY = "notifications.state.v2";

const listeners = new Set<() => void>();

function setStore(patch: Partial<typeof store>, persist = true) {
  store = { ...store, ...patch };
  listeners.forEach((l) => l());
  if (persist)
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(store)).catch(
      console.warn,
    );
}

const hydration = AsyncStorage.getItem(STORAGE_KEY)
  .then((raw) => raw && setStore(JSON.parse(raw), false))
  .catch(console.warn);

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const markRead = (ids: string[]) =>
  setStore({ read: Array.from(new Set([...store.read, ...ids])) });
export const removeNotification = (id: string) =>
  setStore({ deleted: [...store.deleted.filter((v) => v !== id), id] });
export const restoreNotification = (id: string) =>
  setStore({ deleted: store.deleted.filter((v) => v !== id) });
export const setMuted = (id: Category, muted: boolean) =>
  setStore({
    muted: muted
      ? [...store.muted.filter((v) => v !== id), id]
      : store.muted.filter((v) => v !== id),
  });
export const dismissTip = () => setStore({ tipSeen: true });

export function useNotifications() {
  const state = useSyncExternalStore(subscribe, () => store);
  const items = state.created.filter(
    (n) => !state.deleted.includes(n.id) && !state.muted.includes(n.category),
  );
  const history = state.created.filter((n) => state.deleted.includes(n.id));
  const unread = items.filter((n) => !state.read.includes(n.id)).length;
  return { ...state, items, history, unread };
}
// "Dec 11, 2026 · 11:03 AM"
function formatNow(d: Date) {
  const date = d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const time = d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${date} · ${time}`;
}

export const addNotification = (n: {
  title: string;
  message: string;
  category?: Category;
}) => {
  const now = new Date();
  const item: AppNotification = {
    id: `c-${now.getTime()}`,
    category: n.category ?? "updates",
    title: n.title,
    message: n.message,
    date: formatNow(now), // current date and time
  };
  setStore({ created: [item, ...store.created].slice(0, 50) }); // keep the last 50
};

type RoomState = {
  id: string;
  name: string;
  since: number | null;
  unread: number;
};

/**
 * Keeps one notification per liked room: created when the room is liked,
 * bumped to the top when new messages arrive, marked read once they're seen.
 */
export async function syncRoomNotification(
  before: RoomState,
  after: RoomState,
) {
  await hydration;

  const id = `room-${after.id}`;
  const justLiked = before.since === null;

  if (justLiked || after.unread > before.unread) {
    const count = after.unread > 5 ? "5+" : String(after.unread);
    const item: AppNotification = {
      id,
      category: "sessions",
      title: after.name,
      message: justLiked
        ? "You liked this session. We'll let you know when there are new messages."
        : `${count} new ${after.unread === 1 ? "message" : "messages"}`,
      date: formatNow(new Date()),
      room: { id: after.id, name: after.name, unread: after.unread },
    };
    setStore({
      created: [item, ...store.created.filter((n) => n.id !== id)].slice(0, 50),
      read: store.read.filter((v) => v !== id),
      deleted: store.deleted.filter((v) => v !== id),
    });
  } else if (after.unread === 0 && before.unread > 0) {
    setStore({
      created: store.created.map((n) =>
        n.id === id && n.room
          ? {
              ...n,
              message: "You're all caught up.",
              room: { ...n.room, unread: 0 },
            }
          : n,
      ),
      read: Array.from(new Set([...store.read, id])),
    });
  }
}

type AttendanceLike = {
  id: string;
  title: string;
  timeIn?: string | null;
  timeOut?: string | null;
};

const attendanceKey = (r: AttendanceLike) =>
  `${r.id}|${r.timeIn ?? ""}|${r.timeOut ?? ""}`;

/**
 * Turns new check-ins / check-outs into notifications.
 * - Runs once per event: seen keys are persisted, so reopening the screen never repeats them.
 * - The first sync only records what already exists, so old attendance doesn't flood the list.
 */
export async function syncAttendanceNotifications(records: AttendanceLike[]) {
  await hydration; // wait for saved state, or the baseline check below would be wrong

  const seen = new Set(store.attendanceSeen);
  const fresh = records.filter((r) => !seen.has(attendanceKey(r)));
  if (fresh.length === 0 && store.attendanceBaselined) return;

  let created = store.created;
  if (store.attendanceBaselined) {
    const now = new Date();
    const items: AppNotification[] = fresh
      .filter((r) => r.timeIn || r.timeOut)
      .map((r, i) => ({
        id: `att-${attendanceKey(r)}`,
        category: "sessions",
        title: r.timeOut ? "Checked out" : "Checked in",
        message: r.timeOut
          ? `You timed out of "${r.title}" at ${r.timeOut}.`
          : `You timed in to "${r.title}" at ${r.timeIn}.`,
        date: formatNow(new Date(now.getTime() + i)), // current date and time
      }));
    created = [...items, ...created].slice(0, 50);
  }

  // One write, so the seen list and the new notifications never get out of step
  setStore({
    created,
    attendanceSeen: [...seen, ...fresh.map(attendanceKey)],
    attendanceBaselined: true,
  });
}

type BoothVisitLike = { id: string; booth: string; scannedAt?: string };

/** Turns newly scanned booths into notifications, once per booth. */
export async function syncBoothNotifications(visits: BoothVisitLike[]) {
  await hydration;

  const seen = new Set(store.boothSeen);
  const fresh = visits.filter((v) => !seen.has(v.id));
  if (fresh.length === 0 && store.boothBaselined) return;

  let created = store.created;
  if (store.boothBaselined) {
    const now = new Date();
    const items: AppNotification[] = fresh.map((v, i) => ({
      id: `booth-${v.id}`,
      category: "networking",
      title: "Booth visited",
      message: v.scannedAt
        ? `You were checked in at ${v.booth} at ${v.scannedAt}.`
        : `You were checked in at ${v.booth}.`,
      date: formatNow(new Date(now.getTime() + i)),
    }));
    created = [...items, ...created].slice(0, 50);
  }

  setStore({
    created,
    boothSeen: [...seen, ...fresh.map((v) => v.id)],
    boothBaselined: true,
  });
}
