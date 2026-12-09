import React from "react";
import type { AgendaItemDto } from "../../../services/api/";
import { plural } from "../../../utils/agendaFormat";
import { AgendaRow } from "./AgendaRow";
import { ListSheet } from "../../../components/ui/ListSheet";

type Props = {
  title: string;
  subtitle?: string;
  sessions: AgendaItemDto[];
  onSelect: (id: string) => void;
  onClose: () => void;
};

export function SessionsSheet({
  title,
  subtitle,
  sessions,
  onSelect,
  onClose,
}: Props) {
  return (
    <ListSheet
      title={title}
      subtitle={subtitle ?? plural(sessions.length)}
      data={sessions}
      keyExtractor={(s) => s.id}
      emptyText="No sessions yet."
      onClose={onClose}
      renderItem={(item, { last }) => (
        <AgendaRow item={item} last={last} showDate onPress={onSelect} />
      )}
    />
  );
}
