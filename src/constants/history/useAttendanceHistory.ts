import { useCallback, useMemo, useState } from "react";
import { useAttendance } from "@/hooks/useAttendance";
import { useAgendaData } from "@/hooks/useAgendaData";
import { StatusFilter, toBucket } from "@/constants/history/history";
import {
  buildDayStats,
  countByStatus,
  groupByDay,
  indexAgenda,
  percent,
  withDay,
} from "./history_utils";

/** Everything the Attendance screen needs, already derived. */
export function useAttendanceHistory() {
  const attendance = useAttendance();
  const agenda = useAgendaData();

  const [filter, setFilter] = useState<StatusFilter>("all");
  const [refreshing, setRefreshing] = useState(false);

  const records = useMemo(() => {
    const { dayByTitle } = indexAgenda(agenda.items);
    return withDay(attendance.summary?.records ?? [], dayByTitle);
  }, [agenda.items, attendance.summary]);
  const counts = useMemo(() => countByStatus(records), [records]);

  const dayStats = useMemo(
    () => buildDayStats(indexAgenda(agenda.items).totals, records),
    [agenda.items, records],
  );

  const overall = useMemo(() => {
    const total = dayStats.reduce((sum, d) => sum + d.total, 0);
    const attended = dayStats.reduce((sum, d) => sum + d.attended, 0);
    return { total, attended, percent: percent(attended, total) };
  }, [dayStats]);

  const sections = useMemo(
    () =>
      groupByDay(
        filter === "all"
          ? records
          : records.filter((r) => toBucket(r.status) === filter),
      ),
    [records, filter],
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([attendance.reload(), agenda.reload()]);
    } finally {
      setRefreshing(false);
    }
  }, [attendance.reload, agenda.reload]);

  return {
    sections,
    counts,
    dayStats,
    overall,
    filter,
    setFilter,
    refreshing,
    refresh,
    loading: attendance.loading,
    error: attendance.error,
  };
}
