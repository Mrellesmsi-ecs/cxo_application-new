import React, { memo } from "react";
import { Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BOLD, MEDIUM } from "@/constants/theme";
import { ProgressBar } from "./AttendanceProgresBar";

type Props = { percent: number; attended: number; total: number };

export const OverallCard = memo(function OverallCard({
  percent,
  attended,
  total,
}: Props) {
  return (
    <LinearGradient
      colors={["#3B1A6B", "#1A1524"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{
        borderRadius: 20,
        padding: 20,
        borderWidth: 1,
        borderColor: "rgba(185,116,255,0.25)",
      }}
    >
      <Text
        style={MEDIUM}
        className="text-xs uppercase tracking-wider text-white/60"
      >
        Overall attendance
      </Text>
      <View className="mb-4 mt-1 flex-row items-end">
        <Text style={BOLD} className="text-5xl text-white">
          {percent}
          <Text className="text-2xl text-[#B974FF]">%</Text>
        </Text>
        <Text style={MEDIUM} className="mb-2 ml-3 flex-1 text-xs text-white/60">
          completed
        </Text>
      </View>
      <ProgressBar value={percent} height={10} />
      <Text style={MEDIUM} className="mt-3 text-xs text-white/60">
        {attended} of {total} sessions fully attended
      </Text>
    </LinearGradient>
  );
});
