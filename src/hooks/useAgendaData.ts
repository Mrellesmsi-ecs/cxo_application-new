import { useCallback, useEffect, useState } from "react";
import {
  AgendaBuilderItem,
  getAgendaBuilderItems,
  getSelectedAgendas,
} from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { EVENT_ID } from "@/constants/theme";

type Snapshot = { items: AgendaBuilderItem[]; saved: string[] };

// Last result per user: reopening the screen is instant, then refreshes quietly
const cache = new Map<string, Snapshot>();

export function useAgendaData() {
  const { user, loading: authLoading } = useAuth();
  const token = user?.token;
  const cacheKey = `${EVENT_ID}:${token ?? "guest"}`;

  const [items, setItems] = useState<AgendaBuilderItem[]>([]);
  const [saved, setSaved] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (authLoading) return;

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
      // Both requests run in parallel
      const [list, savedIds] = await Promise.all([
        getAgendaBuilderItems(EVENT_ID, token),
        token
          ? getSelectedAgendas(EVENT_ID, token).catch(() => [] as string[])
          : Promise.resolve([] as string[]),
      ]);
      cache.set(cacheKey, { items: list, saved: list.length ? savedIds : [] });
      setItems(list);
      setSaved(savedIds);
    } catch (e) {
      // Keep showing cached data if a background refresh fails
      if (!cached)
        setError(e instanceof Error ? e.message : "Could not load the agenda.");
    } finally {
      setLoading(false);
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
