import React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { ACCENT, BOLD, MEDIUM } from "../../constants/theme";

export type ChipItem = { key: string; label: string; count?: number };

type Props = {
  chips: ChipItem[];
  selected: string; // chip key
  onSelect: (key: string) => void;
};

export default function FilterChips({ chips, selected, onSelect }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
      accessibilityRole="tablist"
    >
      {chips.map(({ key, label, count }) => {
        const active = key === selected;
        return (
          <Pressable
            key={key}
            onPress={() => onSelect(key)}
            hitSlop={6}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={
              count !== undefined ? `${label}, ${count} sessions` : label
            }
            className={`flex-row items-center rounded-full border px-4 py-2 active:opacity-80 ${
              active
                ? "border-[#B974FF] bg-[#B974FF]"
                : "border-white/10 bg-[#1A1524]"
            }`}
          >
            <Text
              style={active ? BOLD : MEDIUM}
              className={`text-xs ${active ? "text-[#1A0B2E]" : "text-white/80"}`}
            >
              {label}
            </Text>
            {count !== undefined ? (
              <View
                className={`ml-2 min-w-[20px] items-center rounded-full px-1.5 py-0.5 ${
                  active ? "bg-[#1A0B2E]/15" : "bg-white/10"
                }`}
              >
                <Text
                  style={BOLD}
                  className="text-[10px]"
                  // active chip is filled with the accent, so use the dark text color there
                  {...{ style: [BOLD, { color: active ? "#1A0B2E" : ACCENT }] }}
                >
                  {count}
                </Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
