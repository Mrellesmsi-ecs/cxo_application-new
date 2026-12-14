import React, { memo } from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { AttendanceRecord } from "@/services/api";
import { ACCENT, BOLD, MEDIUM } from "@/constants/theme";
import {
  IconName,
  SEMI,
  STATUS_META,
  toBucket,
  tint,
} from "../../constants/history/history";
import { AttendanceCard } from "../../components/ui/AttendanceCard";

const StatusBadge = memo(function StatusBadge({
  status,
}: {
  status: AttendanceRecord["status"];
}) {
  const { label, color, icon } = STATUS_META[toBucket(status)];
  return (
    <View
      className="flex-row items-center rounded-full border px-2.5 py-1"
      style={{
        borderColor: tint(color, 0.35),
        backgroundColor: tint(color, 0.12),
      }}
    >
      <Ionicons name={icon} size={12} color={color} />
      <Text style={[BOLD, { color }]} className="ml-1 text-[10px] uppercase">
        {label}
      </Text>
    </View>
  );
});

const MetaLine = ({ icon, text }: { icon: IconName; text?: string }) =>
  text ? (
    <View className="mr-3 flex-row items-center">
      <Ionicons name={icon} size={12} color={ACCENT} />
      <Text
        style={MEDIUM}
        numberOfLines={1}
        className="ml-1 text-[11px] text-white/60"
      >
        {text}
      </Text>
    </View>
  ) : null;

const TimeStat = ({
  label,
  value,
  color,
}: {
  label: string;
  value?: string;
  color: string;
}) => (
  <View className="flex-1">
    <Text
      style={MEDIUM}
      className="text-[10px] uppercase tracking-wider text-white/40"
    >
      {label}
    </Text>
    <Text
      style={[SEMI, { color: value ? color : "rgba(255,255,255,0.25)" }]}
      className="mt-0.5 text-sm"
    >
      {value || "—"}
    </Text>
  </View>
);

export const RecordCard = memo(function RecordCard({
  record,
}: {
  record: AttendanceRecord;
}) {
  return (
    <AttendanceCard className="mb-3">
      <View className="p-4">
        <View className="flex-row items-start justify-between">
          <Text
            style={MEDIUM}
            numberOfLines={1}
            className="mr-3 flex-1 text-[10px] uppercase tracking-wider text-[#B974FF]"
          >
            {record.brand || "General session"}
          </Text>
          <StatusBadge status={record.status} />
        </View>

        <Text
          style={SEMI}
          numberOfLines={3}
          className="mt-2 text-[15px] leading-5 text-white"
        >
          {record.title}
        </Text>

        <View className="mt-2 flex-row flex-wrap">
          <MetaLine icon="calendar-outline" text={record.date} />
          <MetaLine icon="location-outline" text={record.venue} />
        </View>
      </View>

      <View className="flex-row border-t border-white/5 bg-white/[0.02] px-4 py-3">
        <TimeStat
          label="Time in"
          value={record.timeIn}
          color={STATUS_META.attended.color}
        />
        <View className="mx-3 w-px bg-white/5" />
        <TimeStat
          label="Time out"
          value={record.timeOut}
          color={STATUS_META.partial.color}
        />
      </View>
    </AttendanceCard>
  );
});
