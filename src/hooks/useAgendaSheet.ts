import { useCallback, useMemo, useState } from "react";

type AgendaId = string;

export type SheetState =
  | { kind: "agenda"; id: AgendaId }
  | { kind: "group"; title: string; subtitle?: string; ids: AgendaId[] };

/** Owns "which sheet is open". Screens only call openAgenda / openGroup. */
export function useAgendaSheet() {
  const [state, setState] = useState<SheetState | null>(null);

  const openAgenda = useCallback(
    (id: AgendaId) => setState({ kind: "agenda", id }),
    [],
  );

  const openGroup = useCallback(
    (title: string, sessions: { id: AgendaId }[], subtitle?: string) =>
      setState({
        kind: "group",
        title,
        subtitle,
        ids: sessions.map((s) => s.id),
      }),
    [],
  );

  const close = useCallback(() => setState(null), []);

  return useMemo(
    () => ({ state, openAgenda, openGroup, close }),
    [state, openAgenda, openGroup, close],
  );
}

export type AgendaSheetController = ReturnType<typeof useAgendaSheet>;
