import React from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

type Props = {
  title: string;
  value: string;
  icon: keyof typeof Ionicons.glyphMap;
  trend?: string;
};

export default function StatCard({ title, value, icon, trend }: Props) {
  return (
    <View className="mb-3 flex-row items-center rounded-3xl bg-white p-4 shadow-sm">
      <View className="h-12 w-12 items-center justify-center rounded-2xl bg-primary-light">
        <Ionicons name={icon} size={24} color="#4F46E5" />
      </View>
      <View className="ml-4 flex-1">
        <Text className="text-sm text-muted">{title}</Text>
        <Text className="text-xl font-bold text-ink">{value}</Text>
      </View>
      {!!trend && <Text className="text-sm font-semibold text-green-600">{trend}</Text>}
    </View>
  );
}
