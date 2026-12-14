import React, { memo } from "react";
import { Text, View } from "react-native";
import { BOLD, MEDIUM } from "@/constants/theme";
import { UNKNOWN_DAY } from "../../constants/history/history_utils";

type Props = { day: number; title: string; count: number };

/** Sticky section header; the solid background hides cards scrolling under it. */
export const DayHeader = memo(function DayHeader({ day, title, count }: Props) {
  return (
    <View className="flex-row items-center bg-[#0D0A14] pb-3 pt-4">
      {day !== UNKNOWN_DAY && (
        <View className="mr-3 h-8 w-8 items-center justify-center rounded-lg border border-[#B974FF]/30 bg-[#241640]">
          <Text style={BOLD} className="text-xs text-[#B974FF]">
            {day}
          </Text>
        </View>
      )}
      <View>
        <Text style={BOLD} className="text-base text-white">
          {title}
        </Text>
        <Text style={MEDIUM} className="text-[11px] text-white/40">
          {count} {count === 1 ? "session" : "sessions"}
        </Text>
      </View>
    </View>
  );
});
