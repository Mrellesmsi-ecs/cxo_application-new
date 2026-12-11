import type { AgendaBuilderItem } from "@/services/api";
import type { Row } from "../constants/notifications_types";
import { slotKey } from "./slots";

type FilterOptions = {
  items: AgendaBuilderItem[];
  selected: Set<string>;
  activeDay: number;
  savedOnly: boolean;
  term: string; // already lowercased
};

export function filterItems({
  items,
  selected,
  activeDay,
  savedOnly,
  term,
}: FilterOptions) {
  return items
    .filter((i) => {
      if (savedOnly ? !selected.has(i.id) : i.day !== activeDay) return false;
      if (!term) return true;
      return (
        i.title.toLowerCase().includes(term) ||
        !!i.location?.toLowerCase().includes(term) ||
        !!i.type?.toLowerCase().includes(term)
      );
    })
    .sort((a, b) => a.day - b.day || a.startMinutes - b.startMinutes);
}

type BuildOptions = {
  visibleItems: AgendaBuilderItem[];
  allItems: AgendaBuilderItem[];
  selected: Set<string>;
  soleIds: Set<string>;
  savedOnly: boolean;
};

/** Flattens sessions into list rows so renderItem stays a cheap lookup. */
export function buildRows({
  visibleItems,
  allItems,
  selected,
  soleIds,
  savedOnly,
}: BuildOptions): Row[] {
  const takenSlots = new Set<string>();
  for (const i of allItems) {
    if (selected.has(i.id)) takenSlots.add(slotKey(i.day, i.startMinutes));
  }

  const rows: Row[] = [];
  let lastDay = -1;
  let lastSlot = "";
  let divider: Extract<Row, { kind: "divider" }> | null = null;

  for (const item of visibleItems) {
    if (savedOnly && item.day !== lastDay) {
      rows.push({ kind: "day", id: `day-${item.day}`, day: item.day });
      lastDay = item.day;
      lastSlot = "";
    }

    const key = slotKey(item.day, item.startMinutes);
    if (key !== lastSlot) {
      divider = {
        kind: "divider",
        id: `divider-${key}`,
        label: item.startLabel,
        hasSelection: false,
      };
      rows.push(divider);
      lastSlot = key;
    }

    const isSelected = selected.has(item.id);
    if (isSelected && divider) divider.hasSelection = true;

    rows.push({
      kind: "item",
      id: item.id,
      item,
      selected: isSelected,
      conflict: !isSelected && takenSlots.has(key),
      locked: soleIds.has(item.id),
    });
  }
  return rows;
}
