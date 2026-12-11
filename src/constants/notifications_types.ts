import type { ComponentProps } from "react";
import type { Ionicons } from "@expo/vector-icons";
import type { AgendaBuilderItem } from "@/services/api";

export type IconName = ComponentProps<typeof Ionicons>["name"];

export type Row =
  | { kind: "skeleton"; id: string }
  | { kind: "day"; id: string; day: number }
  | { kind: "divider"; id: string; label: string; hasSelection: boolean }
  | {
      kind: "item";
      id: string;
      item: AgendaBuilderItem;
      selected: boolean;
      conflict: boolean; // another session in this slot is already picked
      locked: boolean; // only session in its slot: auto-selected, can't be removed
    };

export type MissingSlot = { key: string; day: number; startMinutes: number };
