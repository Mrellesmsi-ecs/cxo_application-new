import { useCallback, useEffect, useRef, useState } from "react";
import {
  AgendaBuilderItem,
  getAgendaBuilderItems,
  getSelectedAgendas,
} from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { EVENT_ID } from "@/constants/theme";

type Snapshot = { items: AgendaBuilderItem[]; saved: string[] };

// Last good result per user: reopening the screen is instant, then refreshes quietly
const cache = new Map<string, Snapshot>();

// NEW: requests still in progress, shared by every component using the hook
const inFlight = new Map<string, Promise<Snapshot>>();

// NEW
function fetchSnapshot(key: string, token?: string): Promise<Snapshot> {
  let request = inFlight.get(key);

  if (!request) {
    request = Promise.all([
      getAgendaBuilderItems(EVENT_ID, token),
      token
        ? getSelectedAgendas(EVENT_ID, token).catch(
            () => cache.get(key)?.saved ?? [], // keep the last known picks
          )
        : Promise.resolve<string[]>([]),
    ])
      .then(([items, saved]) => ({ items, saved }))
      .finally(() => inFlight.delete(key));
    inFlight.set(key, request);
  }
  return request;
}

export function useAgendaData() {
  const { user, loading: authLoading } = useAuth();
  const token = user?.token;
  const cacheKey = `${EVENT_ID}:${token ?? "guest"}`;

  const [items, setItems] = useState<AgendaBuilderItem[]>([]);
  const [saved, setSaved] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Ignore responses from older requests (e.g. token changed mid-flight)
  const requestId = useRef(0);

  const load = useCallback(async () => {
    if (authLoading) return;
    const id = ++requestId.current;

    const cached = cache.get(cacheKey);
    if (cached) {
      setItems(cached.items);
      setSaved(cached.saved);
      setLoading(false); // show cached content right away
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      // CHANGED: replaces the old Promise.all
      const { items: list, saved: savedIds } = await fetchSnapshot(
        cacheKey,
        token,
      );
      if (id !== requestId.current) return;

      // TEMPORARY: remove once the empty list is explained
      console.log(
        "AGENDA items:",
        list.length,
        "saved:",
        savedIds.length,
        list[0],
      );

      // Saved picks but no sessions means a bad response, not an empty event
      if (list.length === 0 && savedIds.length > 0) {
        throw new Error("The server returned no sessions. Please try again.");
      }

      cache.set(cacheKey, { items: list, saved: savedIds });
      setItems(list);
      setSaved(savedIds);
    } catch (e) {
      if (id !== requestId.current) return;
      // Keep showing cached data if a background refresh fails
      if (!cached) {
        setItems([]);
        setError(e instanceof Error ? e.message : "Could not load the agenda.");
      }
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [token, authLoading, cacheKey]);

  useEffect(() => {
    load();
  }, [load]);

  /** Call after a successful save so the cache and server state stay in sync. */
  const markSaved = useCallback(
    (ids: string[]) => {
      setSaved(ids);
      cache.set(cacheKey, { items, saved: ids });
    },
    [cacheKey, items],
  );

  return {
    token,
    items,
    saved,
    loading: loading || authLoading,
    error,
    reload: load,
    markSaved,
  };
}
