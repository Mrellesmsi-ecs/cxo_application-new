import type { AgendaBuilderItem } from "@/services/api";

/** A "slot" is one day + start time. Only one session per slot can be picked. */
export const slotKey = (day: number, startMinutes: number) =>
  `${day}-${startMinutes}`;

export function groupBySlot(items: AgendaBuilderItem[]) {
  const map = new Map<string, AgendaBuilderItem[]>();
  for (const item of items) {
    const key = slotKey(item.day, item.startMinutes);
    const group = map.get(key);
    if (group) group.push(item);
    else map.set(key, [item]);
  }
  return map;
}
