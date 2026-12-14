import type { ComponentProps } from "react";
import type { Ionicons } from "@expo/vector-icons";
import { ACCENT } from "@/constants/theme";
import type { AttendanceStatus } from "@/services/api";

export const SEMI = { fontFamily: "Poppins_600SemiBold" };

export type IconName = ComponentProps<typeof Ionicons>["name"];
export type StatusBucket = "attended" | "partial" | "missed";
export type StatusFilter = "all" | StatusBucket;

/** "absent" and "missed" are shown as one bucket. */
export const toBucket = (status?: AttendanceStatus): StatusBucket =>
  status === "attended"
    ? "attended"
    : status === "partial"
      ? "partial"
      : "missed";

/** One place that defines how every status looks (chips, badges, counts). */
export const STATUS_META: Record<
  StatusFilter,
  { label: string; color: string; icon: IconName }
> = {
  all: { label: "All", color: ACCENT, icon: "albums-outline" },
  attended: {
    label: "Attended",
    color: "#34D399",
    icon: "checkmark-circle-outline",
  },
  partial: { label: "Partial", color: "#FBBF24", icon: "time-outline" },
  missed: { label: "Missed", color: "#F87171", icon: "close-circle-outline" },
};

export const FILTER_ORDER: StatusFilter[] = [
  "all",
  "attended",
  "partial",
  "missed",
];

/** Appends an alpha channel to a #RRGGBB color (e.g. tint(c, 0.12)). */
export const tint = (hex: string, alpha: number) =>
  `${hex}${Math.round(alpha * 255)
    .toString(16)
    .padStart(2, "0")}`;
