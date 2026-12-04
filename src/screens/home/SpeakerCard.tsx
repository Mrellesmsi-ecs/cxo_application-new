import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import type { AgendaItemDto, SpeakerDto } from "../../services/api";

type Selection = { item: AgendaItemDto; speakers: SpeakerDto[] };

type Ctx = {
  selected: Selection | null;
  visible: boolean; // true while sheet should be on screen
  open: (item: AgendaItemDto, speakers: SpeakerDto[]) => void;
  dismiss: () => void; // triggers slide-down; unmounts after
};

const AgendaSheetContext = createContext<Ctx | null>(null);

export function AgendaSheetProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [selected, setSelected] = useState<Selection | null>(null);
  const [visible, setVisible] = useState(false);

  const open = useCallback((item: AgendaItemDto, speakers: SpeakerDto[]) => {
    setSelected({ item, speakers });
    setVisible(true);
  }, []);

  const dismiss = useCallback(() => {
    setVisible(false);
    // delay unmount so the slide-down animation can play
    setTimeout(() => setSelected(null), 240);
  }, []);

  const value = useMemo(
    () => ({ selected, visible, open, dismiss }),
    [selected, visible, open, dismiss],
  );

  return (
    <AgendaSheetContext.Provider value={value}>
      {children}
    </AgendaSheetContext.Provider>
  );
}

export function useAgendaSheet() {
  const ctx = useContext(AgendaSheetContext);
  if (!ctx) {
    throw new Error("useAgendaSheet must be used within AgendaSheetProvider");
  }
  return ctx;
}
