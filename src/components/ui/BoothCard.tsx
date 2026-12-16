import React, { memo, useMemo } from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { BoothAttendanceRecord } from "@/services/api";
import { BOLD, MEDIUM } from "@/constants/theme";

interface BoothCardProps {
  booth: BoothAttendanceRecord;
}

/**
 * Formats a scan timestamp into "11:15 AM".
 * Handles ISO strings, epoch numbers, or pre-formatted strings safely.
 */
function formatScanTime(raw?: string | number | null): string | undefined {
  if (!raw) return undefined;

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    // Backend may already send a formatted string like "11:15 AM"
    return String(raw);
  }

  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(parsed);
}

function BoothCardBase({ booth }: BoothCardProps) {
  const visited = booth.status === "visited";

  const formattedTime = useMemo(
    () => (visited ? formatScanTime(booth.scannedAt) : undefined),
    [visited, booth.scannedAt],
  );

  const details = useMemo(
    () => [booth.boothName, formattedTime].filter(Boolean).join(" · "),
    [booth.boothName, formattedTime],
  );

  return (
    <View
      accessible
      accessibilityLabel={`${booth.brandName}, ${
        visited ? "visited" : "not visited"
      }${details ? `, ${details}` : ""}`}
      className="mb-3 flex-row items-center rounded-2xl bg-[#1A1524] p-4"
    >
      {/* Avatar */}
      <View
        className={`h-12 w-12 items-center justify-center rounded-xl ${
          visited ? "bg-[#B974FF]" : "bg-white/5"
        }`}
      >
        <Text
          style={BOLD}
          className={`text-lg ${visited ? "text-[#1A0B2E]" : "text-white/40"}`}
        >
          {booth.brandName.charAt(0).toUpperCase()}
        </Text>
      </View>

      {/* Brand + Booth · Time */}
      <View className="mx-3 flex-1">
        <Text style={BOLD} numberOfLines={2} className="text-[14px] text-white">
          {booth.brandName}
        </Text>
        <Text
          style={MEDIUM}
          numberOfLines={1}
          className="mt-1 text-[11px] text-white/50"
        >
          {details || "Not visited yet"}
        </Text>
      </View>

      {/* Status Icon */}
      <Ionicons
        name={visited ? "checkmark-circle" : "ellipse-outline"}
        size={24}
        color={visited ? "#4ADE80" : "rgba(255,255,255,0.2)"}
      />
    </View>
  );
}

export const BoothCard = memo(BoothCardBase);
