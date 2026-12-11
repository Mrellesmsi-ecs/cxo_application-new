import { useCallback, useEffect, useMemo, useState } from "react";
import { Keyboard } from "react-native";
import { useDebouncedSearch } from "@/hooks/useDebounced";
import { animateLayout } from "../utils/layout";
import { buildRows, filterItems } from "../utils/rows";
import { useAgendaData } from "./useAgendaData";
import { useAgendaSelection } from "./useAgendaSelection";
import { useSaveAgenda } from "./useSaveAgenda";

/** Composes data, selection, filters and saving into one screen-level API. */
export function useAgendaBuilder(onSaved?: (count: number) => void) {
  const data = useAgendaData();
  const { selected, dirty, soleIds, missingSlots, toggle, commit } = useAgendaSelection(
    data.items,
    data.saved,
  );
  const saver = useSaveAgenda(data.token);
  const { query, setQuery, debouncedQuery, term, isActive } = useDebouncedSearch();

  const [activeDay, setActiveDay] = useState(1);
  const [savedOnly, setSavedOnly] = useState(false);

  const days = useMemo(
    () => [...new Set(data.items.map((i) => i.day))].sort((a, b) => a - b),
    [data.items],
  );

  // Keep the active day valid when data arrives or changes
  useEffect(() => {
    if (days.length > 0 && !days.includes(activeDay)) setActiveDay(days[0]);
  }, [days, activeDay]);

  const rows = useMemo(() => {
    const visibleItems = filterItems({ items: data.items, selected, activeDay, savedOnly, term });
    return buildRows({ visibleItems, allItems: data.items, selected, soleIds, savedOnly });
  }, [data.items, selected, activeDay, savedOnly, term, soleIds]);

  const toggleItem = useCallback(
    (id: string) => {
      if (savedOnly) animateLayout(); // collapse the row smoothly in the saved view
      saver.reset();
      toggle(id);
    },
    [savedOnly, saver.reset, toggle],
  );

  const toggleSavedOnly = useCallback(() => {
    Keyboard.dismiss();
    animateLayout();
    setSavedOnly((prev) => !prev);
  }, []);

  const jumpToMissing = useCallback(() => {
    const first = missingSlots[0];
    if (!first) return;
    Keyboard.dismiss();
    setQuery("");
    setSavedOnly(false);
    setActiveDay(first.day);
  }, [missingSlots, setQuery]);

  // Every slot needs a pick before saving
  const canSave =
    !!data.token && dirty && !saver.saving && selected.size > 0 && missingSlots.length === 0;

  const save = useCallback(async () => {
    if (!canSave) return;
    Keyboard.dismiss();
    const ids = [...selected];
    if (await saver.save(ids)) {
      commit();
      data.markSaved(ids);
      onSaved?.(ids.length);
    }
  }, [canSave, selected, saver.save, commit, data.markSaved, onSaved]);

  return {
    rows,
    selectedCount: selected.size,
    days,
    activeDay,
    setActiveDay,
    savedOnly,
    toggleSavedOnly,
    toggleItem,
    search: { query, setQuery, debouncedQuery, isSearching: isActive },
    status: { loading: data.loading, error: data.error, reload: data.reload },
    save: {
      canSave,
      dirty,
      saving: saver.saving,
      success: saver.success,
      error: saver.error,
      missingCount: missingSlots.length,
      onSave: save,
      onJump: jumpToMissing,
    },
  };
}