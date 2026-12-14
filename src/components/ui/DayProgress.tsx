import React, { memo } from "react";
import { Text, View } from "react-native";
import { BOLD, MEDIUM } from "@/constants/theme";
import { STATUS_META } from "../../constants/history/history";
import {
  DayStats,
  dayLabel,
  percent,
} from "../../constants/history/history_utils";
import { AttendanceCard } from "./AttendanceCard";
import { ProgressBar } from "./AttendanceProgresBar";

const caption = ({ attended, total }: DayStats) => {
  if (attended === 0) return "No attendance yet";
  const left = total - attended;
  return left > 0
    ? `${left} ${left === 1 ? "session" : "sessions"} not fully attended`
    : "All sessions attended";
};

const DayRow = memo(function DayRow({ stats }: { stats: DayStats }) {
  const done = stats.total > 0 && stats.attended >= stats.total;
  return (
    <View>
      <View className="mb-2 flex-row items-center justify-between">
        <Text style={BOLD} className="text-sm text-white">
          {dayLabel(stats.day)}
        </Text>
        <Text style={BOLD} className="text-sm text-[#B974FF]">
          {stats.attended}/{stats.total}
        </Text>
      </View>
      <ProgressBar
        value={percent(stats.attended, stats.total)}
        color={done ? STATUS_META.attended.color : undefined}
      />
      <Text style={MEDIUM} className="mt-1.5 text-[11px] text-white/40">
        {caption(stats)}
      </Text>
    </View>
  );
});

export const DayProgress = memo(function DayProgress({
  days,
}: {
  days: DayStats[];
}) {
  if (days.length === 0) return null;
  return (
    <AttendanceCard className="mt-4 gap-4 p-4">
      <Text style={BOLD} className="text-sm text-white">
        Daily progress
      </Text>
      {days.map((d) => (
        <DayRow key={d.day} stats={d} />
      ))}
    </AttendanceCard>
  );
});
