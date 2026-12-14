// screens/AttendanceScreen.tsx
import React, { useCallback, useState } from "react";
import {
  Pressable,
  RefreshControl,
  SectionList,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ACCENT, BOLD, MEDIUM } from "@/constants/theme";

import { useAttendanceHistory } from "../../constants/history/useAttendanceHistory";
import type {
  DaySection,
  HistoryRecord,
} from "@/constants/history/history_utils";
import { DayHeader } from "@/components/ui/AttendanceDayheader";
import { DayProgressChart } from "@/components/ui/DayProgressChart";
import { FilterChips } from "../../components/ui/FilterChips";
import { OverallCard } from "../../components/ui/OverAllCard";
import { RecordCard } from "../../components/ui/AttendanceRecordCard";
import { AttendanceSkeleton } from "@/components/ui/AttendanceSkeleton";

const keyExtractor = (record: HistoryRecord) => record.id;

export function AttendanceScreen({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const h = useAttendanceHistory();
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const header = (
    <View style={{ paddingBottom: 8 }}>
      {!bannerDismissed && (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            borderRadius: 12,
            borderWidth: 1,
            borderColor: "rgba(56,189,248,0.2)",
            backgroundColor: "rgba(56,189,248,0.1)",
            paddingHorizontal: 12,
            paddingVertical: 10,
            marginBottom: 16,
          }}
        >
          <Ionicons
            name="information-circle-outline"
            size={16}
            color="#38BDF8"
          />
          <Text
            style={MEDIUM}
            className="ml-2 flex-1 text-[11px] leading-4 text-white/70"
          >
            Your attendance is based on time spent in each session.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss info"
            hitSlop={12}
            onPress={() => setBannerDismissed(true)}
          >
            <Ionicons name="close" size={16} color="rgba(255,255,255,0.5)" />
          </Pressable>
        </View>
      )}

      <OverallCard
        percent={h.overall.percent}
        attended={h.overall.attended}
        total={h.overall.total}
      />
      <View style={{ marginTop: 16 }}>
        <DayProgressChart days={h.dayStats} />
      </View>
      <View style={{ marginTop: 16 }}>
        <FilterChips
          value={h.filter}
          counts={h.counts}
          onChange={h.setFilter}
        />
      </View>
    </View>
  );

  const renderItem = useCallback(
    ({ item }: { item: HistoryRecord }) => <RecordCard record={item} />,
    [],
  );
  const renderSectionHeader = useCallback(
    ({ section }: { section: DaySection }) => (
      <DayHeader
        day={section.day}
        title={section.title}
        count={section.data.length}
      />
    ),
    [],
  );

  const isInitialLoad = h.loading && h.sections.length === 0;
  const isEmpty = !h.loading && !h.error && h.sections.length === 0;

  return (
    <View className="flex-1 bg-[#0D0A14]">
      {/* Header bar */}
      <View
        style={{
          paddingTop: insets.top,
          paddingHorizontal: 20,
          paddingBottom: 8,
        }}
      >
        <View className="h-14 flex-row items-center">
          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Back"
            className="h-10 w-10 items-center justify-center rounded-full bg-[#1A1524]"
          >
            <Ionicons name="chevron-back" size={22} color="#FFF" />
          </Pressable>
          <View className="ml-3">
            <Text style={BOLD} className="text-lg text-white">
              Attendance
            </Text>
            <Text style={MEDIUM} className="text-[11px] text-white/50">
              {h.overall.total} sessions · {h.overall.attended} attended
            </Text>
          </View>
        </View>
      </View>

      {isInitialLoad ? (
        <AttendanceSkeleton />
      ) : (
        <SectionList
          sections={h.sections}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          renderSectionHeader={renderSectionHeader}
          stickySectionHeadersEnabled
          ListHeaderComponent={header}
          ListEmptyComponent={
            <View
              style={{
                alignItems: "center",
                paddingVertical: 40,
                paddingHorizontal: 24,
              }}
            >
              <View
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 32,
                  backgroundColor: "#1A1524",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 16,
                }}
              >
                <Ionicons
                  name={h.error ? "alert-circle-outline" : "calendar-outline"}
                  size={28}
                  color={h.error ? "#F87171" : ACCENT}
                />
              </View>
              <Text style={BOLD} className="text-base text-white">
                {h.error ? "Couldn't load attendance" : "No attendance yet"}
              </Text>
              <Text
                style={MEDIUM}
                className="mt-2 text-center text-[12px] leading-5 text-white/60"
              >
                {h.error
                  ? "Check your connection and try again."
                  : "Scan a session QR code to check in. Your records will appear here."}
              </Text>
              {(h.error || isEmpty) && (
                <Pressable
                  onPress={h.refresh}
                  accessibilityRole="button"
                  accessibilityLabel="Retry loading attendance"
                  className="mt-6 flex-row items-center rounded-full bg-[#B974FF] px-5 py-2.5"
                >
                  <Ionicons name="refresh" size={16} color="#1A0B2E" />
                  <Text
                    style={BOLD}
                    className="ml-2 text-[13px] text-[#1A0B2E]"
                  >
                    {h.error ? "Try again" : "Refresh"}
                  </Text>
                </Pressable>
              )}
            </View>
          }
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 8,
            paddingBottom: insets.bottom + 40,
          }}
          refreshControl={
            <RefreshControl
              refreshing={h.refreshing}
              onRefresh={h.refresh}
              tintColor={ACCENT}
              colors={[ACCENT]}
            />
          }
          initialNumToRender={6}
          windowSize={7}
        />
      )}
    </View>
  );
}
