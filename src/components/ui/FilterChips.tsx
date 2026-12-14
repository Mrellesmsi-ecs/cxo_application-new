import React, { memo } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { BOLD, MEDIUM } from "@/constants/theme";
import {
  FILTER_ORDER,
  STATUS_META,
  StatusFilter,
  tint,
} from "../../constants/history/history";

type Props = {
  value: StatusFilter;
  counts: Record<StatusFilter, number>;
  onChange: (filter: StatusFilter) => void;
};

export const FilterChips = memo(function FilterChips({
  value,
  counts,
  onChange,
}: Props) {
  return (
    <View className="mt-6 flex-row gap-2">
      {FILTER_ORDER.map((id) => {
        const { label, color, icon } = STATUS_META[id];
        const active = id === value;
        return (
          <Pressable
            key={id}
            onPress={() => onChange(id)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`${label}, ${counts[id]}`}
            className="flex-1 items-center rounded-2xl border py-3"
            style={{
              borderColor: active ? color : "rgba(255,255,255,0.1)",
              backgroundColor: active ? tint(color, 0.14) : "#1A1524",
            }}
          >
            <Ionicons
              name={icon}
              size={16}
              color={active ? color : "rgba(255,255,255,0.4)"}
            />
            <Text
              style={[BOLD, { color: active ? color : "#FFF" }]}
              className="mt-1 text-lg"
            >
              {counts[id]}
            </Text>
            <Text style={MEDIUM} className="text-[10px] text-white/50">
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
});
