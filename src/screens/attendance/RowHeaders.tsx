import React, { memo } from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ACCENT, BOLD } from "@/constants/theme";

export const DayHeader = memo(function DayHeader({ day }: { day: number }) {
  return (
    <View className="mb-1 mt-3 px-5">
      <Text style={BOLD} className="text-lg text-white">
        Day {day}
      </Text>
    </View>
  );
});

export const TimeDivider = memo(function TimeDivider({
  label,
  hasSelection,
}: {
  label: string;
  hasSelection: boolean;
}) {
  return (
    <View className="mb-4 mt-2 flex-row items-center px-5">
      <View className="h-[1px] flex-1 bg-white/5" />
      <View className="mx-4 flex-row items-center">
        <Text
          style={BOLD}
          className="text-[13px] uppercase tracking-widest text-[#B974FF]"
        >
          {label}
        </Text>
        {hasSelection && (
          <View className="ml-2 rounded-full bg-[#B974FF]/20 p-1">
            <Ionicons name="checkmark" size={12} color={ACCENT} />
          </View>
        )}
      </View>
      <View className="h-[1px] flex-1 bg-white/5" />
    </View>
  );
});
