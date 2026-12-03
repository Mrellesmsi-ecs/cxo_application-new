import React, { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import AsyncBoundary from "../../components/common/AsyncBoundary";
import FadeInView from "../../components/common/FadeInView";
import FilterChips, { ChipItem } from "../../components/common/FilterChips";
import { useAuth } from "../../hooks/useAuth";
import { useAsync } from "../../hooks/useAsync";
import { AgendaItemDto, getAgendas } from "../../services/api";
import { EVENT_ID } from "../../config/config";
import { ACCENT, BOLD, MEDIUM } from "../../constants/theme";

const ALL = "__all__";
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

// "2027-10-20" -> "Oct 20"
const dayLabel = (date?: string) => {
  const m = date?.match(/^\d{4}-(\d{2})-(\d{2})/);
  return m ? `${MONTHS[Number(m[1]) - 1]} ${Number(m[2])}` : "";
};

const plural = (n: number) => `${n} session${n === 1 ? "" : "s"}`;

type IconName = React.ComponentProps<typeof Ionicons>["name"];

function Meta({ icon, label }: { icon: IconName; label: string }) {
  return (
    <View className="mt-1.5 flex-row items-center">
      <Ionicons name={icon} size={13} color={ACCENT} />
      <Text
        style={MEDIUM}
        numberOfLines={1}
        className="ml-2 flex-1 text-xs text-white/70"
      >
        {label}
      </Text>
    </View>
  );
}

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

type RowProps = { item: AgendaItemDto; last: boolean; showVenue: boolean };

function AgendaRow({ item, last, showVenue }: RowProps) {
  const [open, setOpen] = useState(false);
  const expandable = !!item.description;

  return (
    <View className="flex-row px-4">
      {/* Time */}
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

      {/* Timeline rail */}
      <View className="items-center">
        <View className="mt-4 h-3 w-3 rounded-full border-2 border-[#B974FF] bg-[#0D0A14]" />
        {!last ? <View className="w-px flex-1 bg-white/15" /> : null}
      </View>

      {/* Card */}
      <Pressable
        onPress={() => expandable && setOpen((v) => !v)}
        disabled={!expandable}
        accessibilityRole={expandable ? "button" : undefined}
        accessibilityState={{ expanded: open }}
        className={`ml-3 flex-1 rounded-2xl border border-white/10 bg-[#1A1524] p-3 active:opacity-80 ${
          last ? "" : "mb-3"
        }`}
      >
        {item.type ? (
          <View className="mb-1.5 self-start rounded-full bg-[#3B1A6B] px-2.5 py-0.5">
            <Text
              style={MEDIUM}
              className="text-[10px] uppercase text-[#B974FF]"
            >
              {item.type}
            </Text>
          </View>
        ) : null}

        <Text style={BOLD} className="text-sm leading-5 text-white">
          {item.title}
        </Text>

        {/* Redundant when the list is already filtered to this venue */}
        {showVenue && item.location ? (
          <Meta icon="location-outline" label={item.location} />
        ) : null}
        {item.speakers.length ? (
          <Meta icon="mic-outline" label={item.speakers.join(", ")} />
        ) : null}

        {open ? (
          <Text style={MEDIUM} className="mt-2 text-xs leading-5 text-white/70">
            {item.description}
          </Text>
        ) : null}

        {expandable ? (
          <View className="mt-2 flex-row items-center self-end">
            <Text style={MEDIUM} className="mr-1 text-[11px] text-[#B974FF]">
              {open ? "Less" : "Details"}
            </Text>
            <Ionicons
              name={open ? "chevron-up" : "chevron-down"}
              size={12}
              color={ACCENT}
            />
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}

export default function Agenda() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useAsync(
    () => getAgendas(EVENT_ID, user?.token),
    [user?.token],
  );
  const [pickedDay, setPickedDay] = useState<number | null>(null);
  const [pickedVenue, setPickedVenue] = useState<string>(ALL);

  const items = data ?? [];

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

  // Venues for the selected day, in order of first appearance, with counts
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

  // Falls back to "All" if the chosen venue has no sessions on this day
  const venue = venueChips.some((c) => c.key === pickedVenue)
    ? pickedVenue
    : ALL;
  const filtered =
    venue === ALL
      ? dayItems
      : dayItems.filter((i) => i.location?.trim() === venue);

  const selectDay = (next: number) => {
    setPickedDay(next);
    setPickedVenue(ALL);
  };

  return (
    <View>
      <View className="mb-3 mt-6 px-5">
        <Text style={BOLD} className="text-lg text-white">
          Agenda
        </Text>
      </View>

      <AsyncBoundary
        loading={loading}
        error={error}
        isEmpty={items.length === 0}
        emptyText="The agenda isn't available yet."
        onRetry={reload}
      >
        <DayTabs days={days} selected={day} onSelect={selectDay} />

        {/* Only worth showing when the day has more than one venue */}
        {venueChips.length > 2 ? (
          <View className="mt-3">
            <FilterChips
              chips={venueChips}
              selected={venue}
              onSelect={setPickedVenue}
            />
          </View>
        ) : null}

        <Text style={MEDIUM} className="mb-3 mt-4 px-5 text-xs text-white/50">
          {plural(filtered.length)}
          {venue !== ALL ? ` · ${venue}` : ""}
        </Text>

        {/* key re-runs the fade whenever day or venue changes */}
        <FadeInView key={`${day}-${venue}`}>
          {filtered.map((item, index) => (
            <AgendaRow
              key={item.id}
              item={item}
              last={index === filtered.length - 1}
              showVenue={venue === ALL}
            />
          ))}
        </FadeInView>
      </AsyncBoundary>
    </View>
  );
}
