import React, { memo } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ACCENT, BOLD, MEDIUM } from "@/constants/theme";
import { STATUS_META, StatusFilter } from "../../constants/history/history";
import { AttendanceCard } from "../../components/ui/AttendanceCard";

type Props = {
  loading: boolean;
  error: string | null;
  filter: StatusFilter;
  onRetry: () => void;
};

export const ListState = memo(function ListState({
  loading,
  error,
  filter,
  onRetry,
}: Props) {
  if (loading) {
    return (
      <View className="items-center py-12">
        <ActivityIndicator color={ACCENT} size="large" />
      </View>
    );
  }

  if (error) {
    return (
      <AttendanceCard className="items-center border-red-500/20 bg-red-500/10 p-6">
        <Ionicons name="cloud-offline-outline" size={32} color="#F87171" />
        <Text style={MEDIUM} className="mt-3 text-center text-xs text-white/60">
          {error}
        </Text>
        <Pressable
          onPress={onRetry}
          className="mt-4 rounded-full bg-[#F87171] px-5 py-2"
        >
          <Text style={BOLD} className="text-xs text-[#1A0B2E]">
            Try Again
          </Text>
        </Pressable>
      </AttendanceCard>
    );
  }

  const filtered = filter !== "all";
  return (
    <AttendanceCard className="items-center p-8">
      <Ionicons
        name="clipboard-outline"
        size={32}
        color="rgba(255,255,255,0.2)"
      />
      <Text style={BOLD} className="mt-3 text-sm text-white">
        {filtered
          ? `No ${STATUS_META[filter].label.toLowerCase()} sessions`
          : "No attendance yet"}
      </Text>
      <Text style={MEDIUM} className="mt-1 text-center text-xs text-white/40">
        {filtered
          ? "Try another filter."
          : "Scan a session QR code to time in. Pull down to refresh."}
      </Text>
    </AttendanceCard>
  );
});
