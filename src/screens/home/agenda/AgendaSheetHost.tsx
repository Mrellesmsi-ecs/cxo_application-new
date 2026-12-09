import React, { useMemo } from "react";
import type { AgendaItemDto } from "../../../services/api";
import type { AgendaSheetController } from "../../../hooks/useAgendaSheet";
import type { SpeakerLookup } from "../../../hooks/useSpeakerLookup";
import { AgendaDetail } from "./AgendaDetail";
import { BottomSheet } from "./BottomSheet";
import { SessionsSheet } from "./SessionsSheet";

type Props = {
  controller: AgendaSheetController;
  items: AgendaItemDto[];
  speakers: SpeakerLookup;
};

export function AgendaSheetHost({ controller, items, speakers }: Props) {
  const { state, openAgenda, close } = controller;

  const groupSessions = useMemo(() => {
    if (state?.kind !== "group") return [];
    const ids = new Set(state.ids);
    return items.filter((i) => ids.has(i.id));
  }, [state, items]);

  if (!state) return null;

  if (state.kind === "group") {
    return (
      <SessionsSheet
        key="group"
        title={state.title}
        subtitle={state.subtitle}
        sessions={groupSessions}
        onSelect={openAgenda}
        onClose={close}
      />
    );
  }

  const item = items.find((i) => i.id === state.id);
  if (!item) return null;

  return (
    <BottomSheet key="agenda" onClose={close}>
      {(requestClose) => (
        <AgendaDetail
          item={item}
          speakers={speakers}
          others={items.filter((i) => i.id !== item.id)}
          onSelect={openAgenda}
          onSeeAll={requestClose}
          onClose={requestClose}
        />
      )}
    </BottomSheet>
  );
}
