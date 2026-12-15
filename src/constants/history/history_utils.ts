import type { AgendaBuilderItem, AttendanceRecord } from "@/services/api";
import {
  FILTER_ORDER,
  StatusFilter,
  toBucket,
} from "../../constants/history/history";

export const UNKNOWN_DAY = 0;

export type HistoryRecord = AttendanceRecord & { day: number };
export type DayStats = { day: number; total: number; attended: number };
export type DaySection = { day: number; title: string; data: HistoryRecord[] };

const normalize = (text: string) => text.trim().toLowerCase();

export const dayLabel = (day: number) =>
  day === UNKNOWN_DAY ? "Other sessions" : `Day ${day}`;

/** Sessions per day, and a title -> day lookup for tagging attendance rows. */
export function indexAgenda(items: AgendaBuilderItem[]) {
  const dayById = new Map<string, number>();
  const dayByTitle = new Map<string, number>();
  const totals = new Map<number, number>();

  for (const item of items) {
    dayById.set(String(item.id), item.day);
    dayByTitle.set(normalize(item.title), item.day);
    totals.set(item.day, (totals.get(item.day) ?? 0) + 1);
  }
  return { dayById, dayByTitle, totals };
}

export const withDay = (
  records: AttendanceRecord[],
  { dayById, dayByTitle }: ReturnType<typeof indexAgenda>,
): HistoryRecord[] =>
  records.map((r) => ({
    ...r,
    day:
      dayById.get(r.agendaId ?? "") ??
      dayByTitle.get(normalize(r.title)) ??
      UNKNOWN_DAY,
  }));

export function countByStatus(
  records: HistoryRecord[],
): Record<StatusFilter, number> {
  const counts = Object.fromEntries(FILTER_ORDER.map((f) => [f, 0])) as Record<
    StatusFilter,
    number
  >;
  for (const r of records) {
    counts.all += 1;
    counts[toBucket(r.status)] += 1;
  }
  return counts;
}

export function buildDayStats(
  totals: Map<number, number>,
  records: HistoryRecord[],
): DayStats[] {
  const days = new Set<number>([
    ...totals.keys(),
    ...records.map((r) => r.day),
  ]);
  days.delete(UNKNOWN_DAY);
  return [...days]
    .sort((a, b) => a - b)
    .map((day) => ({
      day,
      total: totals.get(day) ?? 0,
      attended: records.filter((r) => r.day === day && r.status === "attended")
        .length,
    }));
}

export const percent = (done: number, total: number) =>
  total > 0 ? Math.min(100, Math.floor((done / total) * 100)) : 0;

export function groupByDay(records: HistoryRecord[]): DaySection[] {
  const byDay = new Map<number, HistoryRecord[]>();
  for (const r of records) byDay.set(r.day, [...(byDay.get(r.day) ?? []), r]);
  return [...byDay.entries()]
    .sort(([a], [b]) => (a || Infinity) - (b || Infinity)) // unknown day goes last
    .map(([day, data]) => ({ day, title: dayLabel(day), data }));
}
