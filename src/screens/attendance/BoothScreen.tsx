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
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "../../hooks/useAuth";
import { useAsync } from "../../hooks/useAsync";
import {
  getBoothPassport,
  type BoothAttendanceRecord,
} from "../../services/api";
import { EVENT_ID } from "../../constants/theme";
import { ACCENT, BOLD, MEDIUM } from "../../constants/theme";

const SEMI = { fontFamily: "Poppins_600SemiBold" };

type Filter = "all" | "visited" | "not-visited";

/* -------------------------------------------------------------------------- */
/*                                    Row                                     */
/* -------------------------------------------------------------------------- */

const BoothRow = memo(function BoothRow({
  item,
}: {
  item: BoothAttendanceRecord;
}) {
  const visited = item.status === "visited";
  return (
    <View className="mb-2 flex-row items-center rounded-2xl border border-white/10 bg-[#1A1524] px-4 py-3">
      <View className="flex-1 pr-3">
        <Text style={BOLD} numberOfLines={1} className="text-sm text-white">
          {item.brandName}
        </Text>
        {!!item.boothName && (
          <View className="mt-0.5 flex-row items-center">
            <Ionicons name="location-outline" size={12} color={ACCENT} />
            <Text
              style={MEDIUM}
              className="ml-1 text-[10px] text-white/50"
              numberOfLines={1}
            >
              {item.boothName}
            </Text>
          </View>
        )}
        {visited && !!item.pmName && (
          <View className="mt-0.5 flex-row items-center">
            <Ionicons name="person-outline" size={12} color={ACCENT} />
            <Text
              style={MEDIUM}
              className="ml-1 text-[10px] text-white/50"
              numberOfLines={1}
            >
              {item.pmName}
            </Text>
          </View>
        )}
      </View>

      <View className="items-end">
        <View
          className={`rounded-full border px-2.5 py-0.5 ${
            visited
              ? "border-emerald-400/20 bg-emerald-400/10"
              : "border-white/10 bg-white/5"
          }`}
        >
          <Text
            style={BOLD}
            className={`text-[10px] uppercase ${
              visited ? "text-emerald-400" : "text-white/40"
            }`}
          >
            {visited ? "Visited" : "Not visited"}
          </Text>
        </View>
        <Text
          style={SEMI}
          className={`mt-1 text-[11px] ${
            visited ? "text-[#B974FF]" : "text-white/30"
          }`}
        >
          {visited ? (item.scannedAt ?? "—") : "—"}
        </Text>
      </View>
    </View>
  );
});

/* -------------------------------------------------------------------------- */
/*                                  Filter Bar                                */
/* -------------------------------------------------------------------------- */

const FilterChip = memo(function FilterChip({
  label,
  count,
  active,
  onPress,
}: {
  label: string;
  count: number;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      className={`flex-1 items-center rounded-full py-2 ${
        active ? "bg-[#B974FF]" : "bg-[#1A1524]"
      }`}
    >
      <Text
        style={BOLD}
        className={`text-[12px] ${active ? "text-[#1A0B2E]" : "text-white/60"}`}
      >
        {label}
        <Text style={SEMI} className="text-[10px]">
          {`  ${count}`}
        </Text>
      </Text>
    </Pressable>
  );
});

/* -------------------------------------------------------------------------- */
/*                                   Screen                                   */
/* -------------------------------------------------------------------------- */

export function BoothScreen({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [filter, setFilter] = useState<Filter>("all");
  const [refreshing, setRefreshing] = useState(false);

  const eventId = (user as any)?.eventId ?? EVENT_ID;
  const userId = user?.id;
  const token = user?.token;

  const { data, loading, error, reload } = useAsync(
    () =>
      userId && token
        ? getBoothPassport(eventId, userId, token)
        : Promise.resolve<BoothAttendanceRecord[]>([]),
    [eventId, userId, token],
  );

  const booths = data ?? [];

  const counts = useMemo(() => {
    const visited = booths.filter((b) => b.status === "visited").length;
    return {
      all: booths.length,
      visited,
      "not-visited": booths.length - visited,
    } as const;
  }, [booths]);

  const filtered = useMemo(() => {
    if (filter === "all") return booths;
    return booths.filter((b) => b.status === filter);
  }, [booths, filter]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await reload();
    } finally {
      setRefreshing(false);
    }
  }, [reload]);

  const renderItem: ListRenderItem<BoothAttendanceRecord> = useCallback(
    ({ item }) => <BoothRow item={item} />,
    [],
  );

  const header = useMemo(
    () => (
      <View className="pb-3 pt-2">
        <Text
          style={MEDIUM}
          className="mb-2 text-[10px] uppercase tracking-wider text-white/40"
        >
          Booth
          <Text className="text-transparent">{" ".repeat(40)}</Text>
        </Text>
      </View>
    ),
    [],
  );

  const empty = useMemo(() => {
    if (loading) {
      return (
        <View className="items-center py-10">
          <ActivityIndicator color={ACCENT} size="large" />
        </View>
      );
    }
    if (error) {
      return (
        <View className="mt-4 items-center rounded-2xl border border-red-500/20 bg-red-500/10 p-6">
          <Ionicons name="cloud-offline-outline" size={32} color="#F87171" />
          <Text
            style={MEDIUM}
            className="mt-3 text-center text-xs text-white/60"
          >
            {error}
          </Text>
          <Pressable
            onPress={reload}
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
      <View className="mt-8 items-center px-6">
        <View className="mb-4 h-20 w-20 items-center justify-center rounded-full bg-[#1A1524]">
          <Ionicons
            name={
              filter === "not-visited"
                ? "checkmark-done-outline"
                : "map-outline"
            }
            size={40}
            color="rgba(255,255,255,0.2)"
          />
        </View>
        <Text style={BOLD} className="text-center text-lg text-white">
          {filter === "visited"
            ? "No booths visited yet"
            : filter === "not-visited"
              ? "All booths visited "
              : "No booths available"}
        </Text>
        <Text
          style={MEDIUM}
          className="mt-2 text-center text-xs leading-5 text-white/50"
        >
          {filter === "visited"
            ? "Visit sponsor booths and ask them to scan your QR code."
            : filter === "not-visited"
              ? "You've collected every booth in this event."
              : "The booth list isn't available yet."}
        </Text>
      </View>
    );
  }, [loading, error, filter, reload]);

  return (
    <View className="flex-1 bg-[#0D0A14]">
      {/* Header */}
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
          Exhibit Passport
        </Text>
      </View>

      {/* Filter chips */}
      <View className="mx-5 mb-3 flex-row gap-2">
        <FilterChip
          label="All"
          count={counts.all}
          active={filter === "all"}
          onPress={() => setFilter("all")}
        />
        <FilterChip
          label="Visited"
          count={counts.visited}
          active={filter === "visited"}
          onPress={() => setFilter("visited")}
        />
        <FilterChip
          label="Not visited"
          count={counts["not-visited"]}
          active={filter === "not-visited"}
          onPress={() => setFilter("not-visited")}
        />
      </View>

      {/* Table header row — matches the row layout */}
      <View className="mx-5 mb-1 flex-row px-1">
        <Text
          style={MEDIUM}
          className="flex-1 text-[10px] uppercase tracking-wider text-white/40"
        >
          Booth
        </Text>
        <Text
          style={MEDIUM}
          className="w-[90px] text-right text-[10px] uppercase tracking-wider text-white/40"
        >
          Status
        </Text>
        <Text
          style={MEDIUM}
          className="w-[60px] text-right text-[10px] uppercase tracking-wider text-white/40"
        >
          Scanned
        </Text>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={{
          paddingBottom: insets.bottom + 40,
          paddingHorizontal: 20,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={ACCENT}
          />
        }
        ListEmptyComponent={empty}
      />
    </View>
  );
}
