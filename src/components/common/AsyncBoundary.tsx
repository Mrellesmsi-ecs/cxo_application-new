import React from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { ACCENT, BOLD, MEDIUM } from "../../constants/theme";

type Props = {
  loading: boolean;
  error: string | null;
  isEmpty: boolean;
  emptyText: string;
  onRetry: () => void;
  children: React.ReactNode;
};

export default function AsyncBoundary({
  loading,
  error,
  isEmpty,
  emptyText,
  onRetry,
  children,
}: Props) {
  if (loading) {
    return (
      <View className="h-[200px] items-center justify-center">
        <ActivityIndicator color={ACCENT} />
      </View>
    );
  }

  if (error || isEmpty) {
    return (
      <View className="items-center px-4 py-8">
        <Text style={MEDIUM} className="text-center text-sm text-white/60">
          {error ?? emptyText}
        </Text>
        <Pressable
          onPress={onRetry}
          accessibilityRole="button"
          className="mt-3 rounded-full border border-white/15 px-4 py-2 active:opacity-70"
        >
          <Text style={BOLD} className="text-xs text-white">
            Try again
          </Text>
        </Pressable>
      </View>
    );
  }

  return <>{children}</>;
}
