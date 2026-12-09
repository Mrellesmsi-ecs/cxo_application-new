import React, { memo } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { AgendaItemDto } from "../../../services/api";
import { ACCENT, BOLD, MEDIUM } from "../../../constants/theme";
import { dayLabel, timeRange } from "../../../utils/agendaFormat";
import { Meta, Pill } from "../../../components/ui/ui";

type Props = {
  item: AgendaItemDto;
  last: boolean;
  showVenue?: boolean;
  showDate?: boolean;
  onPress: (id: string) => void;
};

export const AgendaRow = memo(function AgendaRow({
  item,
  last,
  showVenue = true,
  showDate = false,
  onPress,
}: Props) {
  const date = showDate ? dayLabel(item.date) : "";

  return (
    <View className="flex-row px-4">
      <View className="w-[68px] items-end pr-3 pt-3">
        <Text style={BOLD} className="text-xs text-white">
          {item.startLabel}
        </Text>
        {item.endLabel ? (
          <Text style={MEDIUM} className="text-[11px] text-white/50">
            {item.endLabel}
          </Text>
        ) : null}
      </View>

      <View className="items-center">
        <View className="mt-4 h-3 w-3 rounded-full border-2 border-[#B974FF] bg-[#0D0A14]" />
        {!last ? <View className="w-px flex-1 bg-white/15" /> : null}
      </View>

      <Pressable
        onPress={() => onPress(item.id)}
        accessibilityRole="button"
        accessibilityLabel={`${item.title}, ${timeRange(item)}. Open details`}
        className={`ml-3 flex-1 rounded-2xl border border-white/10 bg-[#1A1524] p-3 active:opacity-80 ${
          last ? "" : "mb-3"
        }`}
      >
        {item.type ? (
          <Pill label={item.type} className="mb-1.5 bg-[#3B1A6B]" />
        ) : null}
        <Text style={BOLD} className="text-sm leading-5 text-white">
          {item.title}
        </Text>
        {date ? <Meta icon="calendar-outline" label={date} /> : null}
        {showVenue && item.location ? (
          <Meta icon="location-outline" label={item.location} />
        ) : null}
        {item.speakers?.length ? (
          <Meta icon="mic-outline" label={item.speakers.join(", ")} />
        ) : null}
        <View className="mt-2 flex-row items-center self-end">
          <Text style={MEDIUM} className="mr-1 text-[11px] text-[#B974FF]">
            Details
          </Text>
          <Ionicons name="chevron-forward" size={12} color={ACCENT} />
        </View>
      </Pressable>
    </View>
  );
});
