import React, { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  ListRenderItem,
  Pressable,
  RefreshControl,
  SectionList,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAttendance } from "../../hooks/useAttendance";
import { useAuth } from "../../hooks/useAuth";
import {
  getBoothAttendances,
  type AttendanceRecord,
  type AttendanceStatus,
  type BoothAttendanceRecord,
} from "../../services/api";
import { ACCENT, BOLD, MEDIUM } from "../../constants/theme";
import { EVENT_ID } from "../../constants/theme";

/* ==========================================================================
   CONSTANTS & HELPERS
   ========================================================================== */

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

type TabType = "sessions" | "exhibits";

/* ==========================================================================
   UI COMPONENTS
   ========================================================================== */

const TabSwitcher = memo(function TabSwitcher({
  activeTab,
  onChange,
}: {
  activeTab: TabType;
  onChange: (tab: TabType) => void;
}) {
  return (
    <View className="mx-5 mb-4 flex-row rounded-full bg-[#1A1524] p-1">
      <Pressable
        onPress={() => onChange("sessions")}
        className={`flex-1 items-center justify-center rounded-full py-2.5 ${
          activeTab === "sessions" ? "bg-[#B974FF]" : ""
        }`}
      >
        <Text
          style={activeTab === "sessions" ? BOLD : SEMI}
          className={`text-[13px] ${
            activeTab === "sessions" ? "text-[#1A0B2E]" : "text-white/60"
          }`}
        >
          Sessions
        </Text>
      </Pressable>
      <Pressable
        onPress={() => onChange("exhibits")}
        className={`flex-1 items-center justify-center rounded-full py-2.5 ${
          activeTab === "exhibits" ? "bg-[#B974FF]" : ""
        }`}
      >
        <Text
          style={activeTab === "exhibits" ? BOLD : SEMI}
          className={`text-[13px] ${
            activeTab === "exhibits" ? "text-[#1A0B2E]" : "text-white/60"
          }`}
        >
          Exhibits
        </Text>
      </Pressable>
    </View>
  );
});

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
      <Text style={BOLD} className="text-[10px] uppercase" color={s.text}>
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

const ExhibitTimelineRow = memo(function ExhibitTimelineRow({
  item,
  index,
  section,
}: {
  item: BoothAttendanceRecord;
  index: number;
  section: { data: BoothAttendanceRecord[] };
}) {
  const isLastInSection = index === section.data.length - 1;

  return (
    <View className="flex-row">
      {/* Timeline Line & Dot */}
      <View className="w-10 items-center">
        <View className="h-3 w-3 rounded-full bg-[#B974FF] border-2 border-[#0D0A14] mt-5 z-10" />
        {!isLastInSection && (
          <View className="w-[2px] flex-1 bg-white/10 my-1" />
        )}
      </View>

      {/* Content Card */}
      <View
        className={`flex-1 rounded-2xl border border-white/5 bg-[#1A1524] p-4 ${
          isLastInSection ? "mb-6" : "mb-3"
        }`}
      >
        <View className="flex-row justify-between items-start mb-1">
          <Text
            style={BOLD}
            className="text-base text-white flex-1 mr-2"
            numberOfLines={1}
          >
            {item.brandName}
          </Text>
          <Text style={SEMI} className="text-[#B974FF] text-xs">
            {item.scannedAt}
          </Text>
        </View>

        {!!item.boothName && (
          <View className="flex-row items-center mt-1">
            <Ionicons name="location-outline" size={13} color={ACCENT} />
            <Text style={MEDIUM} className="text-white/60 text-[11px] ml-1">
              {item.boothName}
            </Text>
          </View>
        )}

        {!!item.pmName && (
          <View className="flex-row items-center mt-1">
            <Ionicons name="person-outline" size={13} color={ACCENT} />
            <Text style={MEDIUM} className="text-white/60 text-[11px] ml-1">
              Scanned by {item.pmName}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
});

/* ==========================================================================
   SCREEN
   ========================================================================== */

export function AttendanceScreen({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  // Session Attendance Hook
  const {
    summary,
    loading: loadingSessions,
    error: errorSessions,
    reload: reloadSessions,
  } = useAttendance();

  // Exhibit State
  const [activeTab, setActiveTab] = useState<TabType>("sessions");
  const [exhibits, setExhibits] = useState<BoothAttendanceRecord[]>([]);
  const [loadingExhibits, setLoadingExhibits] = useState(false);
  const [refreshingExhibits, setRefreshingExhibits] = useState(false);
  const [errorExhibits, setErrorExhibits] = useState<string | null>(null);

  const eventId = (user as any)?.eventId ?? EVENT_ID;
  const userId = user?.id;
  const token = user?.token;

  // Fetch Exhibits when tab is selected
  const loadExhibits = useCallback(
    async (isRefresh = false) => {
      if (!token || !userId) return;
      if (isRefresh) setRefreshingExhibits(true);
      else setLoadingExhibits(true);

      setErrorExhibits(null);
      try {
        const data = await getBoothAttendances(eventId, userId, token);
        setExhibits(data);
      } catch (e: any) {
        setErrorExhibits(e.message || "Failed to load exhibit visits.");
      } finally {
        setLoadingExhibits(false);
        setRefreshingExhibits(false);
      }
    },
    [eventId, userId, token],
  );

  useEffect(() => {
    if (activeTab === "exhibits" && exhibits.length === 0 && !loadingExhibits) {
      loadExhibits();
    }
  }, [activeTab, exhibits.length, loadingExhibits, loadExhibits]);

  // Group exhibits by date
  const exhibitSections = useMemo(() => {
    const grouped = exhibits.reduce(
      (acc, record) => {
        const key = record.date || "Unknown Date";
        if (!acc[key]) acc[key] = [];
        acc[key].push(record);
        return acc;
      },
      {} as Record<string, BoothAttendanceRecord[]>,
    );

    return Object.keys(grouped)
      .sort((a, b) => b.localeCompare(a)) // Descending dates
      .map((date) => {
        let title = "Recent Visits";
        if (date !== "Unknown Date") {
          try {
            const d = new Date(date);
            title = d.toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
            });
          } catch {
            title = date;
          }
        }
        return {
          title,
          data: grouped[date].sort((a, b) =>
            b.scannedAt.localeCompare(a.scannedAt),
          ),
        };
      });
  }, [exhibits]);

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

  // --- SESSIONS: Renderers ---
  const sessionHeader = useMemo(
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

  const emptySessions = useMemo(() => {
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
      </View>
    );
  }, [loadingSessions, errorSessions, reloadSessions]);

  // --- EXHIBITS: Renderers ---
  const renderExhibitSectionHeader = useCallback(
    ({ section }: { section: { title: string } }) => (
      <View className="mb-3 mt-2 ml-10">
        <Text
          style={SEMI}
          className="text-white/40 text-xs uppercase tracking-wider"
        >
          {section.title}
        </Text>
      </View>
    ),
    [],
  );

  const renderExhibitItem = useCallback(
    ({
      item,
      index,
      section,
    }: {
      item: BoothAttendanceRecord;
      index: number;
      section: any;
    }) => <ExhibitTimelineRow item={item} index={index} section={section} />,
    [],
  );

  const emptyExhibits = useMemo(() => {
    if (loadingExhibits) {
      return (
        <View className="items-center justify-center pt-10">
          <ActivityIndicator size="large" color={ACCENT} />
          <Text style={MEDIUM} className="mt-4 text-white/50 text-xs">
            Syncing your passport...
          </Text>
        </View>
      );
    }
    if (errorExhibits) {
      return (
        <View className="mx-5 mt-4 items-center rounded-2xl border border-red-500/20 bg-red-500/10 p-6">
          <Ionicons name="cloud-offline-outline" size={32} color="#F87171" />
          <Text
            style={MEDIUM}
            className="mt-3 text-center text-xs text-white/60"
          >
            {errorExhibits}
          </Text>
          <Pressable
            onPress={() => loadExhibits()}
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
      <View className="items-center justify-center pt-16 px-6">
        <View className="h-20 w-20 items-center justify-center rounded-full bg-[#1A1524] mb-4">
          <Ionicons
            name="map-outline"
            size={40}
            color="rgba(255,255,255,0.2)"
          />
        </View>
        <Text style={BOLD} className="text-lg text-white text-center">
          No Exhibits Visited Yet
        </Text>
        <Text
          style={MEDIUM}
          className="mt-2 text-center text-xs text-white/50 leading-5"
        >
          Visit sponsor booths and ask them to scan your QR code to start
          filling your exhibit passport.
        </Text>
      </View>
    );
  }, [loadingExhibits, errorExhibits, loadExhibits]);

  return (
    <View className="flex-1 bg-[#0D0A14]">
      {/* HEADER */}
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

      {/* TABS */}
      <TabSwitcher activeTab={activeTab} onChange={setActiveTab} />

      {/* CONTENT */}
      {activeTab === "sessions" ? (
        <FlatList
          data={summary?.records ?? []}
          keyExtractor={(record) => record.id}
          renderItem={renderSessionItem}
          ListHeaderComponent={sessionHeader}
          ListEmptyComponent={emptySessions}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingBottom: insets.bottom + 40,
            paddingHorizontal: 20,
          }}
        />
      ) : (
        <SectionList
          sections={exhibitSections}
          keyExtractor={(item) => item.id}
          renderItem={renderExhibitItem}
          renderSectionHeader={renderExhibitSectionHeader}
          contentContainerStyle={{
            paddingBottom: insets.bottom + 40,
            paddingHorizontal: 20,
          }}
          showsVerticalScrollIndicator={false}
          stickySectionHeadersEnabled={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshingExhibits}
              onRefresh={() => loadExhibits(true)}
              tintColor={ACCENT}
            />
          }
          ListEmptyComponent={emptyExhibits}
        />
      )}
    </View>
  );
}
