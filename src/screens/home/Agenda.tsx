import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import AgendaSkeleton from "../../components/ui/AgendaSkeleton";
import AsyncBoundary from "../../components/common/AsyncBoundary";
import FadeInView from "../../components/common/FadeInView";
import FilterChips, { ChipItem } from "../../components/common/FilterChips";
import { AgendaRow } from "../home/agenda/AgendaRow";
import { AgendaSheetHost } from "../home/agenda/AgendaSheetHost";
import { useAuth } from "../../hooks/useAuth";
import { useAsync } from "../../hooks/useAsync";
import { useAgendaSheet } from "../../hooks/useAgendaSheet";
import { useSpeakerLookup } from "../../hooks/useSpeakerLookup";
import { getAgendas } from "../../services/api/";
import { EVENT_ID } from "../../config/config";
import { ACCENT, BOLD, MEDIUM } from "../../constants/theme";
import { EASE_OUT } from "../../constants/motion";
import { dayLabel, plural } from "../../utils/agendaFormat";
import { buildSpeakerLookup } from "../../hooks/useSpeakerLookup";
const ALL = "__all__";
const COLLAPSED_COUNT = 5;

function DayTabs({
  days,
  selected,
  onSelect,
}: {
  days: { day: number; date: string }[];
  selected: number;
  onSelect: (day: number) => void;
}) {
  return (
    <View className="flex-row gap-2 px-4" accessibilityRole="tablist">
      {days.map(({ day, date }) => {
        const active = day === selected;
        return (
          <Pressable
            key={day}
            onPress={() => onSelect(day)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            className={`flex-1 items-center rounded-2xl border py-2.5 ${
              active
                ? "border-[#B974FF] bg-[#3B1A6B]"
                : "border-white/10 bg-[#1A1524]"
            }`}
          >
            <Text
              style={BOLD}
              className={`text-sm ${active ? "text-white" : "text-white/70"}`}
            >
              Day {day}
            </Text>
            {date ? (
              <Text style={MEDIUM} className="text-[11px] text-white/50">
                {dayLabel(date)}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

function Reveal({
  delay,
  children,
}: {
  delay: number;
  children: React.ReactNode;
}) {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(value, {
      toValue: 1,
      duration: 280,
      delay,
      easing: EASE_OUT,
      useNativeDriver: true,
    }).start();
  }, [value, delay]);

  return (
    <Animated.View
      style={{
        opacity: value,
        transform: [
          {
            translateY: value.interpolate({
              inputRange: [0, 1],
              outputRange: [16, 0],
            }),
          },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

function ToggleButton({
  expanded,
  hiddenCount,
  onPress,
}: {
  expanded: boolean;
  hiddenCount: number;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="mt-3 flex-row items-center self-center rounded-full border border-white/10 bg-[#1A1524] px-4 py-2 active:opacity-70"
    >
      <Text style={BOLD} className="mr-1 text-xs text-[#B974FF]">
        {expanded ? "See less" : `See more (${hiddenCount})`}
      </Text>
      <Ionicons
        name={expanded ? "chevron-up" : "chevron-down"}
        size={14}
        color={ACCENT}
      />
    </Pressable>
  );
}

export default function Agenda() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useAsync(
    () => getAgendas(EVENT_ID, user?.token),
    [user?.token],
  );

  const speakers = useSpeakerLookup();
  const sheet = useAgendaSheet();

  const [pickedDay, setPickedDay] = useState<number | null>(null);
  const [pickedVenue, setPickedVenue] = useState<string>(ALL);
  const [showAll, setShowAll] = useState(false);

  const items = useMemo(() => data ?? [], [data]);

  const days = useMemo(() => {
    const seen = new Map<number, string>();
    items.forEach((i) => !seen.has(i.day) && seen.set(i.day, i.date));
    return [...seen].map(([day, date]) => ({ day, date }));
  }, [items]);

  const day = pickedDay ?? days[0]?.day ?? 1;
  const dayItems = useMemo(
    () => items.filter((i) => i.day === day),
    [items, day],
  );

  const venueChips = useMemo<ChipItem[]>(() => {
    const counts = new Map<string, number>();
    dayItems.forEach((i) => {
      const venue = i.location?.trim();
      if (venue) counts.set(venue, (counts.get(venue) ?? 0) + 1);
    });
    return [
      { key: ALL, label: "All venues", count: dayItems.length },
      ...[...counts].map(([venue, count]) => ({
        key: venue,
        label: venue,
        count,
      })),
    ];
  }, [dayItems]);

  const venue = venueChips.some((c) => c.key === pickedVenue)
    ? pickedVenue
    : ALL;
  const filtered =
    venue === ALL
      ? dayItems
      : dayItems.filter((i) => i.location?.trim() === venue);
  const visible = showAll ? filtered : filtered.slice(0, COLLAPSED_COUNT);
  const hiddenCount = Math.max(0, filtered.length - COLLAPSED_COUNT);

  useEffect(() => {
    if (filtered.length <= COLLAPSED_COUNT) setShowAll(false);
  }, [filtered.length]);

  const selectDay = (next: number) => {
    setPickedDay(next);
    setPickedVenue(ALL);
    setShowAll(false);
  };
  const selectVenue = (next: string) => {
    setPickedVenue(next);
    setShowAll(false);
  };

  return (
    <View>
      <View className="mb-3 mt-6 px-5">
        <Text style={BOLD} className="text-lg text-white">
          Agenda
        </Text>
      </View>

      {loading && items.length === 0 ? (
        <AgendaSkeleton />
      ) : (
        <AsyncBoundary
          loading={loading}
          error={error}
          isEmpty={items.length === 0}
          emptyText="The agenda isn't available yet."
          onRetry={reload}
        >
          <DayTabs days={days} selected={day} onSelect={selectDay} />

          {venueChips.length > 2 ? (
            <View className="mt-3">
              <FilterChips
                chips={venueChips}
                selected={venue}
                onSelect={selectVenue}
              />
            </View>
          ) : null}

          <Text style={MEDIUM} className="mb-3 mt-4 px-5 text-xs text-white/50">
            {plural(filtered.length)}
            {venue !== ALL ? ` · ${venue}` : ""}
          </Text>

          <FadeInView key={`${day}-${venue}-${items.length}`}>
            {visible.map((item, index) => {
              const row = (
                <AgendaRow
                  key={item.id}
                  item={item}
                  last={index === visible.length - 1}
                  showVenue={venue === ALL}
                  onPress={sheet.openAgenda}
                />
              );
              return index < COLLAPSED_COUNT ? (
                row
              ) : (
                <Reveal
                  key={item.id}
                  delay={Math.min((index - COLLAPSED_COUNT) * 40, 400)}
                >
                  {row}
                </Reveal>
              );
            })}
          </FadeInView>

          {hiddenCount > 0 ? (
            <ToggleButton
              expanded={showAll}
              hiddenCount={hiddenCount}
              onPress={() => setShowAll((v) => !v)}
            />
          ) : null}
        </AsyncBoundary>
      )}
      <AgendaSheetHost controller={sheet} items={items} speakers={speakers} />
    </View>
  );
}
