import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  SectionList,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { format, parseISO } from "date-fns";

import { useAuth } from "../../hooks/useAuth";
import { getBoothAttendances, BoothAttendanceRecord } from "../../services/api";
import { ACCENT, BOLD, MEDIUM } from "../../constants/theme";
import { EVENT_ID } from "../../constants/theme";

const SEMI = { fontFamily: "Poppins_600SemiBold" };

export function ExhibitAttendanceScreen({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [records, setRecords] = useState<BoothAttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const eventId = (user as any)?.eventId ?? EVENT_ID;
  const userId = user?.id;
  const token = user?.token;

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (!token || !userId) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      setError(null);
      try {
        const data = await getBoothAttendances(eventId, userId, token);
        setRecords(data);
      } catch (e: any) {
        setError(e.message || "Failed to load exhibit visits.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [eventId, userId, token],
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Group records by date for a "Passport" SectionList look
  const sections = useMemo(() => {
    const grouped = records.reduce(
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
            title = format(parseISO(date), "EEEE, MMMM d, yyyy");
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
  }, [records]);

  const renderItem = useCallback(({ item, index, section }: any) => {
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
          className={`flex-1 rounded-2xl border border-white/5 bg-[#1A1524] p-4 ${isLastInSection ? "mb-6" : "mb-3"}`}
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
  }, []);

  const renderSectionHeader = useCallback(
    ({ section }: any) => (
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
          Exhibit Visits
        </Text>
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={ACCENT} />
          <Text style={MEDIUM} className="mt-4 text-white/50 text-xs">
            Syncing your passport...
          </Text>
        </View>
      ) : error ? (
        <View className="flex-1 items-center justify-center px-6">
          <Ionicons name="cloud-offline-outline" size={48} color="#F87171" />
          <Text style={MEDIUM} className="mt-4 text-center text-white/60">
            {error}
          </Text>
          <Pressable
            onPress={() => loadData()}
            className="mt-6 rounded-full bg-[#F87171] px-6 py-2.5"
          >
            <Text style={BOLD} className="text-sm text-[#1A0B2E]">
              Try Again
            </Text>
          </Pressable>
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          renderSectionHeader={renderSectionHeader}
          contentContainerStyle={{
            paddingBottom: insets.bottom + 24,
            paddingHorizontal: 20,
          }}
          showsVerticalScrollIndicator={false}
          stickySectionHeadersEnabled={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadData(true)}
              tintColor={ACCENT}
            />
          }
          ListEmptyComponent={
            <View className="items-center justify-center pt-20 px-6">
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
          }
        />
      )}
    </View>
  );
}
