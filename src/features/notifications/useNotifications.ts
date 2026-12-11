import { useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type Category = "sessions" | "updates" | "networking";
let store = {
  read: [] as string[],
  deleted: [] as string[],
  muted: [] as Category[],
  tipSeen: false,
  created: [] as AppNotification[], // notifications made by the app (newest first)
};
export type AppNotification = {
  id: string;
  title: string;
  message: string;
  date: string;
  category: Category;
};

// SAMPLE DATA
const NOTIFICATIONS: AppNotification[] = [
  {
    id: "n1",
    category: "updates",
    title: "Welcome to the conference",
    message: "Browse the agenda and save the sessions you want to attend.",
    date: "Nov 29, 2026",
  },
  {
    id: "n2",
    category: "sessions",
    title: "Opening Keynote",
    message: "The opening keynote will be held in the Main Hall.",
    date: "Nov 28, 2026",
  },
  {
    id: "n3",
    category: "networking",
    title: "Networking Night",
    message: "Join the other delegates at the Beachfront.",
    date: "Nov 27, 2026",
  },
];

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

AsyncStorage.getItem(STORAGE_KEY)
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
  const all = [...state.created, ...NOTIFICATIONS];
  const items = all.filter(
    (n) => !state.deleted.includes(n.id) && !state.muted.includes(n.category),
  );
  const history = all.filter((n) => state.deleted.includes(n.id));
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
