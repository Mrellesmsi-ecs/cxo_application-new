import React, { memo, useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  ListRenderItem,
  Pressable,
  RefreshControl,
  Text,
  View,
} from "react-native";

import { useEffect } from "react";
import { syncAttendanceNotifications } from "../../features/notifications/useNotifications";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAttendance } from "../../hooks/useAttendance";
import type { AttendanceRecord, AttendanceStatus } from "../../services/api";
import { ACCENT, BOLD, MEDIUM } from "../../constants/theme";

const SEMI = { fontFamily: "Poppins_600SemiBold" };

const STATUS_STYLE: Record<
  AttendanceStatus,
  { chip: string; text: string; label: string }
> = {
  attended: {
    chip: "border-emerald-400/20 bg-emerald-400/10",
    text: "#34D399",
    label: "Attended",
  },
  partial: {
    chip: "border-amber-400/20 bg-amber-400/10",
    text: "#FBBF24",
    label: "Partial",
  },
  missed: {
    chip: "border-red-400/20 bg-red-400/10",
    text: "#F87171",
    label: "Missed",
  },
  absent: {
    chip: "border-red-400/20 bg-red-400/10",
    text: "#F87171",
    label: "Absent",
  },
};

const StatTile = memo(function StatTile({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <View
      accessibilityLabel={`${label}: ${value}`}
      className="flex-1 items-center rounded-2xl border border-white/10 bg-[#1A1524] py-3"
    >
      <Text style={BOLD} className="text-xl text-[#B974FF]">
        {value}
      </Text>
      <Text
        style={MEDIUM}
        className="mt-0.5 text-[10px] uppercase tracking-wider text-white/50"
      >
        {label}
      </Text>
    </View>
  );
});

const StatusBadge = memo(function StatusBadge({
  status,
}: {
  status: AttendanceStatus;
}) {
  const s = STATUS_STYLE[status] || STATUS_STYLE.missed;
  return (
    <View className={`rounded-full border px-2.5 py-0.5 ${s.chip}`}>
      <Text style={[BOLD, { color: s.text }]} className="text-[10px] uppercase">
        {s.label}
      </Text>
    </View>
  );
});

const SessionRow = memo(function SessionRow({
  record,
}: {
  record: AttendanceRecord;
}) {
  return (
    <View className="mb-3 flex-row overflow-hidden rounded-2xl border border-white/10 bg-[#1A1524]">
      <View className="flex-1 border-r border-white/5 p-4">
        <Text
          style={MEDIUM}
          className="mb-1 text-[10px] uppercase tracking-wider text-[#B974FF]"
          numberOfLines={1}
        >
          {record.brand || "General Session"}
        </Text>
        <Text
          style={SEMI}
          numberOfLines={2}
          className="text-sm leading-5 text-white"
        >
          {record.title}
        </Text>
        <View className="mt-3 flex-row flex-wrap items-center gap-x-3 gap-y-1">
          {!!record.date && (
            <View className="flex-row items-center">
              <Ionicons name="calendar-outline" size={12} color={ACCENT} />
              <Text style={MEDIUM} className="ml-1 text-[10px] text-white/60">
                {record.date}
              </Text>
            </View>
          )}
          {!!record.venue && (
            <View className="flex-row items-center">
              <Ionicons name="location-outline" size={12} color={ACCENT} />
              <Text
                style={MEDIUM}
                className="ml-1 text-[10px] text-white/60"
                numberOfLines={1}
              >
                {record.venue}
              </Text>
            </View>
          )}
        </View>
      </View>
      <View className="w-[120px] justify-center bg-white/[0.02] p-4">
        <View className="mb-2 items-start">
          {record.status ? (
            <StatusBadge status={record.status} />
          ) : (
            <Text style={MEDIUM} className="text-[10px] text-white/40">
              —
            </Text>
          )}
        </View>
        <View className="gap-1">
          <View className="flex-row justify-between">
            <Text style={MEDIUM} className="text-[10px] text-white/50">
              In
            </Text>
            <Text
              style={SEMI}
              className={`text-[11px] ${
                record.timeIn ? "text-emerald-400" : "text-white/30"
              }`}
            >
              {record.timeIn || "—"}
            </Text>
          </View>
          <View className="flex-row justify-between">
            <Text style={MEDIUM} className="text-[10px] text-white/50">
              Out
            </Text>
            <Text
              style={SEMI}
              className={`text-[11px] ${
                record.timeOut ? "text-amber-400" : "text-white/30"
              }`}
            >
              {record.timeOut || "—"}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
});

export function AttendanceScreen({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const {
    summary,
    loading: loadingSessions,
    error: errorSessions,
    reload: reloadSessions,
  } = useAttendance();

  useEffect(() => {
    if (summary) syncAttendanceNotifications(summary.records);
  }, [summary]);

  // DEBUG — remove once the empty-list cause is found
  console.log("ATTENDANCE summary:", summary);

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await reloadSessions();
    } finally {
      setRefreshing(false);
    }
  }, [reloadSessions]);

  const stats = useMemo(
    () =>
      summary
        ? [
            { label: "Entries", value: summary.entries },
            { label: "Attended", value: summary.attended },
            { label: "Partial", value: summary.partial },
            { label: "Missed", value: summary.missed },
          ]
        : [],
    [summary],
  );

  const header = useMemo(
    () => (
      <View className="px-5 pb-2 pt-4">
        {stats.length > 0 && (
          <View className="mb-6 flex-row gap-3">
            {stats.map((stat) => (
              <StatTile key={stat.label} {...stat} />
            ))}
          </View>
        )}
        <View className="mb-3 flex-row items-center justify-between">
          <Text style={BOLD} className="text-base text-white">
            Session History
          </Text>
          <Text style={MEDIUM} className="text-xs text-white/40">
            {summary?.records.length || 0} Sessions
          </Text>
        </View>
      </View>
    ),
    [stats, summary?.records.length],
  );

  const renderSessionItem: ListRenderItem<AttendanceRecord> = useCallback(
    ({ item }) => <SessionRow record={item} />,
    [],
  );

  const empty = useMemo(() => {
    if (loadingSessions) {
      return (
        <View className="items-center py-10">
          <ActivityIndicator color={ACCENT} size="large" />
        </View>
      );
    }
    if (errorSessions) {
      return (
        <View className="mx-5 mt-4 items-center rounded-2xl border border-red-500/20 bg-red-500/10 p-6">
          <Ionicons name="cloud-offline-outline" size={32} color="#F87171" />
          <Text
            style={MEDIUM}
            className="mt-3 text-center text-xs text-white/60"
          >
            {errorSessions}
          </Text>
          <Pressable
            onPress={reloadSessions}
            className="mt-4 rounded-full bg-[#F87171] px-5 py-2"
          >
            <Text style={BOLD} className="text-xs text-[#1A0B2E]">
              Try Again
            </Text>
          </Pressable>
        </View>
      );
    }
    return (
      <View className="mx-5 mt-4 items-center rounded-2xl border border-white/10 bg-[#1A1524] p-8">
        <Ionicons
          name="clipboard-outline"
          size={32}
          color="rgba(255,255,255,0.2)"
        />
        <Text style={MEDIUM} className="mt-3 text-center text-xs text-white/50">
          No session attendance found.
        </Text>
        <Text
          style={MEDIUM}
          className="mt-1 text-center text-[10px] text-white/30"
        >
          Pull down to refresh.
        </Text>
      </View>
    );
  }, [loadingSessions, errorSessions, reloadSessions]);

  return (
    <View className="flex-1 bg-[#0D0A14]">
      <View className="h-14 flex-row items-center px-4">
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Back"
          className="h-10 w-10 items-center justify-center rounded-full bg-[#1A1524]"
        >
          <Ionicons name="chevron-back" size={22} color="#FFF" />
        </Pressable>
        <Text style={BOLD} className="ml-3 text-lg text-white">
          My Attendance
        </Text>
      </View>

      <FlatList
        data={summary?.records ?? []}
        keyExtractor={(record) => record.id}
        renderItem={renderSessionItem}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: insets.bottom + 40,
          paddingHorizontal: 20,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={ACCENT}
          />
        }
      />
    </View>
  );
}
