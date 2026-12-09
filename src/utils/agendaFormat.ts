import type { AgendaItemDto } from "../services/api/";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export const dayLabel = (date?: string) => {
  const m = date?.match(/^\d{4}-(\d{2})-(\d{2})/);
  return m ? `${MONTHS[Number(m[1]) - 1]} ${Number(m[2])}` : "";
};

export const plural = (n: number) => `${n} session${n === 1 ? "" : "s"}`;

export const timeRange = (
  item: Pick<AgendaItemDto, "startLabel" | "endLabel">,
) =>
  item.endLabel ? `${item.startLabel} - ${item.endLabel}` : item.startLabel;

export const nameKey = (name?: string) =>
  (name ?? "").trim().replace(/\s+/g, " ").toLowerCase();

export function getInitials(name: string) {
  const words = name
    .trim()
    .split(/[\s_-]+/)
    .filter(Boolean);
  return (
    (words[0]?.[0] ?? "") + (words.length > 1 ? words[words.length - 1][0] : "")
  ).toUpperCase();
}
