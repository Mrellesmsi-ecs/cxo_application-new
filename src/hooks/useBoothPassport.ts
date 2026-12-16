import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  getBoothPassport,
  type BoothAttendanceRecord,
  type BoothVisitStatus,
} from "@/services/api";
import { EVENT_ID } from "@/constants/theme";
import { useAuth } from "@/hooks/useAuth";

export type BoothFilter = "all" | BoothVisitStatus;

export function useBoothPassport() {
  const { user, loading: authLoading } = useAuth();
  const token = user?.token;
  const userId = user?.id;

  const [booths, setBooths] = useState<BoothAttendanceRecord[]>([]);
  const [filter, setFilter] = useState<BoothFilter>("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Ignore responses from older requests (e.g. user changed mid-flight)
  const requestId = useRef(0);

  const load = useCallback(async () => {
    if (authLoading) return;

    const id = ++requestId.current;

    if (!token || !userId) {
      setBooths([]);
      setLoading(false);
      return;
    }

    setError(null);
    try {
      const data = await getBoothPassport(EVENT_ID, userId, token);
      if (id === requestId.current) setBooths(data);
    } catch (e) {
      if (id === requestId.current) {
        setError(e instanceof Error ? e.message : "Could not load booths.");
      }
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [authLoading, token, userId]);

  useEffect(() => {
    void load();
  }, [load]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const counts = useMemo<Record<BoothFilter, number>>(() => {
    const visited = booths.filter((b) => b.status === "visited").length;
    return {
      all: booths.length,
      visited,
      "not-visited": booths.length - visited,
    };
  }, [booths]);

  const visibleBooths = useMemo(
    () =>
      filter === "all" ? booths : booths.filter((b) => b.status === filter),
    [booths, filter],
  );

  return {
    booths: visibleBooths,
    counts,
    filter,
    setFilter,
    loading,
    refreshing,
    refresh,
    error,
  };
}
