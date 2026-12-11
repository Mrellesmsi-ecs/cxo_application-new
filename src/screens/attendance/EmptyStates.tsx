import React, { memo } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ACCENT, BOLD, MEDIUM } from "@/constants/theme";
import type { IconName } from "../../constants/notifications_types";

const EmptyState = memo(function EmptyState({
  icon,
  title,
  subtitle,
}: {
  icon: IconName;
  title: string;
  subtitle: string;
}) {
  return (
    <View className="mx-5 items-center rounded-3xl border border-white/5 bg-[#1A1524] px-6 py-10">
      <View className="h-16 w-16 items-center justify-center rounded-full bg-[#241640]">
        <Ionicons name={icon} size={28} color={ACCENT} />
      </View>
      <Text style={BOLD} className="mt-4 text-base text-white">
        {title}
      </Text>
      <Text
        style={MEDIUM}
        className="mt-1.5 text-center text-xs leading-5 text-white/50"
      >
        {subtitle}
      </Text>
    </View>
  );
});

const ErrorState = memo(function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <View className="mx-5 items-center rounded-2xl border border-red-500/20 bg-red-500/10 p-6">
      <Ionicons name="cloud-offline-outline" size={32} color="#F87171" />
      <Text style={BOLD} className="mt-3 text-sm text-white">
        Connection Error
      </Text>
      <Text style={MEDIUM} className="mt-1 text-center text-xs text-white/60">
        {message}
      </Text>
      <Pressable
        onPress={onRetry}
        className="mt-4 rounded-full bg-[#F87171] px-5 py-2"
      >
        <Text style={BOLD} className="text-xs text-[#1A0B2E]">
          Try Again
        </Text>
      </Pressable>
    </View>
  );
});

type Props = {
  error: string | null;
  onRetry: () => void;
  isSearching: boolean;
  searchTerm: string;
  savedOnly: boolean;
};

/** Picks the right empty state for the list. */
export const AgendaEmpty = memo(function AgendaEmpty({
  error,
  onRetry,
  isSearching,
  searchTerm,
  savedOnly,
}: Props) {
  if (error) return <ErrorState message={error} onRetry={onRetry} />;

  if (isSearching) {
    return (
      <EmptyState
        icon="search-outline"
        title="No Results Found"
        subtitle={`We couldn't find any sessions matching "${searchTerm}".`}
      />
    );
  }
  if (savedOnly) {
    return (
      <EmptyState
        icon="bookmark-outline"
        title="No Saved Sessions"
        subtitle="Tap the heart on any session to add it to your agenda."
      />
    );
  }
  return (
    <EmptyState
      icon="calendar-clear-outline"
      title="No Sessions"
      subtitle="There are no sessions scheduled for this day."
    />
  );
});
