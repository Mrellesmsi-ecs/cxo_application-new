import { EVENT_UTC_OFFSET_HOURS } from "./config";
import { text } from "./parse";

export type LocalTime = { date: string; h: number; min: number };

const DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/;
const UTC_SUFFIX = /(Z|[+-]00:?00)$/;

const toIsoDate = (date: Date) => date.toISOString().slice(0, 10);

/** Reads a server timestamp in event-local time; UTC values are shifted. */
export function parseLocalTime(value: string): LocalTime | null {
  const match = value.match(DATE_TIME);
  if (!match) return null;
  const [y, mo, d, h, min] = match.slice(1).map(Number);

  if (!UTC_SUFFIX.test(value)) {
    return { date: value.slice(0, 10), h, min };
  }

  const shifted = new Date(
    Date.UTC(y, mo - 1, d, h + EVENT_UTC_OFFSET_HOURS, min),
  );
  return {
    date: toIsoDate(shifted),
    h: shifted.getUTCHours(),
    min: shifted.getUTCMinutes(),
  };
}

export const formatTime = ({ h, min }: LocalTime): string =>
  `${h % 12 || 12}:${String(min).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;

export const minutesOfDay = (time: LocalTime | null): number =>
  time ? time.h * 60 + time.min : 0;

/** "2026-12-07 14:05:00" -> "2:05 PM" */
export const clockLabel = (value: unknown): string | undefined => {
  const time = parseLocalTime(text(value));
  return time ? formatTime(time) : undefined;
};

/** Numbers days by unique date, then sorts by day and start time. */
export function groupByDay<
  T extends { date: string; day: number; startMinutes: number },
>(items: T[]): T[] {
  const dates = [...new Set(items.map((i) => i.date).filter(Boolean))].sort();
  return items
    .map((i) => ({ ...i, day: dates.indexOf(i.date) + 1 || 1 }))
    .sort((a, b) => a.day - b.day || a.startMinutes - b.startMinutes);
}
