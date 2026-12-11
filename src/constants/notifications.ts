/* // Shared by every header, so the badge stays in sync across tabs
import { useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type AppNotification = { id: string; title: string; message: string; time: string };

// SAMPLE DATA: replace with notifications from your backend
export const NOTIFICATIONS: AppNotification[] = [
  { id: "n1", title: "Welcome to the conference", message: "Browse the agenda and save your sessions.", time: "Sample" },
  { id: "n2", title: "Opening Keynote", message: "The opening keynote is in the Main Hall.", time: "Sample" },
  { id: "n3", title: "Networking Night", message: "Join other delegates at the Beachfront.", time: "Sample" },
];

const STORAGE_KEY = "notifications.read.v1";
let readIds: string[] = [];
const listeners = new Set<() => void>();

function update(next: string[]) {
  readIds = next;
  listeners.forEach((listener) => listener());
}

AsyncStorage.getItem(STORAGE_KEY)
  .then((raw) => raw && update(Array.from(new Set([...readIds, ...JSON.parse(raw)]))))
  .catch((e) => console.warn("Could not load notifications", e));

export function markRead(ids: string[]) {
  update(Array.from(new Set([...readIds, ...ids])));
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(readIds)).catch((e) =>
    console.warn("Could not save notifications", e),
  );
}

export function useNotifications() {
  const read = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => readIds,
  );
  const unread = NOTIFICATIONS.filter((n) => !read.includes(n.id)).length;
  return { read, unread };
}
 */

export const SEMI = { fontFamily: "Poppins_600SemiBold" };

export const SUCCESS_SOUND = {
  uri: "https://actions.google.com/sounds/v1/cartoon/pop.ogg",
};

export const SKELETON_COUNT = 4;
export const NOTIFICATION_DELAY_MS = 900; // lets the "Saved" animation play first
