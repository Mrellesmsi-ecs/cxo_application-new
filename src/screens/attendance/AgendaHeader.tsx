import React, { memo } from "react";
import { Text, View } from "react-native";
import { BOLD, MEDIUM } from "@/constants/theme";
import { BackToBuilder } from "./BackToBuilder";
import { DayTabs } from "./DayTabs";
import { SearchBar } from "./AgendaBuilderSearchbar";

type Props = {
  savedOnly: boolean;
  selectedCount: number;
  showControls: boolean; // false while the skeleton is showing
  days: number[];
  activeDay: number;
  onChangeDay: (day: number) => void;
  query: string;
  onChangeQuery: (text: string) => void;
  onToggleSaved: () => void;
};

export const AgendaHeader = memo(function AgendaHeader({
  savedOnly,
  selectedCount,
  showControls,
  days,
  activeDay,
  onChangeDay,
  query,
  onChangeQuery,
  onToggleSaved,
}: Props) {
  return (
    <>
      {savedOnly && showControls && <BackToBuilder onPress={onToggleSaved} />}

      <View className="mb-4 flex-row items-end justify-between px-5">
        <View className="flex-1 pr-3">
          <Text style={BOLD} className="text-2xl tracking-tight text-white">
            {savedOnly ? "Your Saved Agenda" : "Build Your Agenda"}
          </Text>
          <Text style={MEDIUM} className="mt-1 text-[13px] text-white/50">
            {savedOnly
              ? "Everything you've picked, across all days."
              : "Select sessions to personalize your schedule."}
          </Text>
        </View>
        <View className="items-end rounded-2xl border border-[#B974FF]/20 bg-[#B974FF]/10 px-3 py-2">
          <Text style={BOLD} className="text-base text-[#B974FF]">
            {selectedCount}
          </Text>
          <Text
            style={MEDIUM}
            className="text-[9px] uppercase tracking-wider text-[#B974FF]/70"
          >
            selected
          </Text>
        </View>
      </View>

      {showControls && (
        <>
          {!savedOnly && (
            <DayTabs days={days} activeDay={activeDay} onChange={onChangeDay} />
          )}
          <SearchBar
            value={query}
            onChangeText={onChangeQuery}
            savedOnly={savedOnly}
            savedCount={selectedCount}
            onToggleSaved={onToggleSaved}
          />
        </>
      )}
    </>
  );
});
