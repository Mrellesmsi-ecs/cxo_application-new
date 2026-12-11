import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AgendaBuilderItem } from "@/services/api";
import type { MissingSlot } from "../types";
import { groupBySlot, slotKey } from "../utils/slots";

/**
 * Owns which sessions are picked.
 * - A slot with a single session is auto-selected and locked.
 * - Picking a session replaces any other pick in the same slot.
 */
export function useAgendaSelection(
  items: AgendaBuilderItem[],
  saved: string[],
) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [dirty, setDirty] = useState(false);
  const edited = useRef(false); // true once the user changes something

  const itemsById = useMemo(
    () => new Map(items.map((i) => [i.id, i])),
    [items],
  );
  const slots = useMemo(() => groupBySlot(items), [items]);

  const soleIds = useMemo(() => {
    const ids = new Set<string>();
    slots.forEach((group) => group.length === 1 && ids.add(group[0].id));
    return ids;
  }, [slots]);

  // Sync from the server, unless the user already started editing
  useEffect(() => {
    if (edited.current) return;
    const next = new Set(saved);
    let added = false;
    soleIds.forEach((id) => {
      if (!next.has(id)) {
        next.add(id);
        added = true;
      }
    });
    setSelected(next);
    setDirty(added); // auto-picked sessions still need saving
  }, [saved, soleIds]);

  // Slots (across all days) that still have no pick
  const missingSlots = useMemo<MissingSlot[]>(() => {
    const out: MissingSlot[] = [];
    slots.forEach((group, key) => {
      if (!group.some((i) => selected.has(i.id))) {
        out.push({
          key,
          day: group[0].day,
          startMinutes: group[0].startMinutes,
        });
      }
    });
    return out.sort((a, b) => a.day - b.day || a.startMinutes - b.startMinutes);
  }, [slots, selected]);

  const toggle = useCallback(
    (id: string) => {
      const target = itemsById.get(id);
      if (!target || soleIds.has(id)) return;

      edited.current = true;
      const targetSlot = slotKey(target.day, target.startMinutes);

      setSelected((prev) => {
        const next = new Set(prev);
        if (next.has(id)) {
          next.delete(id);
          return next;
        }
        prev.forEach((otherId) => {
          const other = itemsById.get(otherId);
          if (other && slotKey(other.day, other.startMinutes) === targetSlot)
            next.delete(otherId);
        });
        next.add(id);
        return next;
      });
      setDirty(true);
    },
    [itemsById, soleIds],
  );

  /** Mark the current selection as saved. */
  const commit = useCallback(() => {
    edited.current = false;
    setDirty(false);
  }, []);

  return { selected, dirty, soleIds, missingSlots, toggle, commit };
}
