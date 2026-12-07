import React, { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncBoundary from "../../components/common/AsyncBoundary";
import FadeInView from "../../components/common/FadeInView";
import FilterChips, { ChipItem } from "../../components/common/FilterChips";
import { useAuth } from "../../hooks/useAuth";
import { useAsync } from "../../hooks/useAsync";
import {
  AgendaItemDto,
  SpeakerDto,
  getAgendas,
  getSpeakers,
} from "../../services/api";
import { EVENT_ID } from "../../config/config";
import { ACCENT, BOLD, MEDIUM } from "../../constants/theme";

/* ---------------------------------- helpers --------------------------------- */

const ALL = "__all__";
const COLLAPSED_COUNT = 5; // sessions shown before "See more"
// Smooth in and out curves shared by the sheet and its content
const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);
const EASE_IN = Easing.bezier(0.4, 0, 1, 1);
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

type IconName = React.ComponentProps<typeof Ionicons>["name"];
type SpeakerLookup = Map<string, SpeakerDto>;

// "2027-10-20" -> "Oct 20"
const dayLabel = (date?: string) => {
  const m = date?.match(/^\d{4}-(\d{2})-(\d{2})/);
  return m ? `${MONTHS[Number(m[1]) - 1]} ${Number(m[2])}` : "";
};

const plural = (n: number) => `${n} session${n === 1 ? "" : "s"}`;
const timeRange = (item: AgendaItemDto) =>
  item.endLabel ? `${item.startLabel} - ${item.endLabel}` : item.startLabel;
const nameKey = (name: string) =>
  name.trim().replace(/\s+/g, " ").toLowerCase();

// "Jimmy Go" -> "JG"
function getInitials(name: string) {
  const words = name
    .trim()
    .split(/[\s_-]+/)
    .filter(Boolean);
  return (
    (words[0]?.[0] ?? "") + (words.length > 1 ? words[words.length - 1][0] : "")
  ).toUpperCase();
}

// Speakers from the API, found by name (ignoring case and extra spaces)
function useSpeakerLookup(): SpeakerLookup {
  const { user } = useAuth();
  const { data } = useAsync(
    () => getSpeakers(EVENT_ID, user?.token),
    [user?.token],
  );
  return useMemo(
    () => new Map((data ?? []).map((s) => [nameKey(s.name), s])),
    [data],
  );
}

/* ------------------------------ small building blocks ------------------------------ */

function Pill({
  label,
  className = "",
}: {
  label: string;
  className?: string;
}) {
  return (
    <View className={`self-start rounded-full px-2.5 py-0.5 ${className}`}>
      <Text style={MEDIUM} className="text-[10px] uppercase text-[#B974FF]">
        {label}
      </Text>
    </View>
  );
}

function IconBadge({ icon, size = 32 }: { icon: IconName; size?: number }) {
  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2 }}
      className="items-center justify-center bg-[#3B1A6B]"
    >
      <Ionicons name={icon} size={size / 2} color={ACCENT} />
    </View>
  );
}

function Avatar({
  name,
  image,
  size = 56,
}: {
  name: string;
  image?: SpeakerDto["image"];
  size?: number;
}) {
  return image ? (
    <Image
      source={image}
      resizeMode="cover"
      style={{ width: size, height: size, borderRadius: size / 2 }}
    />
  ) : (
    <View
      style={{ width: size, height: size, borderRadius: size / 2 }}
      className="items-center justify-center bg-[#3B1A6B]"
    >
      <Text style={BOLD} className="text-lg text-[#B974FF]">
        {getInitials(name)}
      </Text>
    </View>
  );
}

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

function Section({
  title,
  action,
  onAction,
  children,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
  children: React.ReactNode;
}) {
  return (
    <View className="mt-6">
      <View className="mb-2 flex-row items-center justify-between">
        <Text style={BOLD} className="text-base text-white">
          {title}
        </Text>
        {action ? (
          <Pressable
            onPress={onAction}
            hitSlop={10}
            className="flex-row items-center"
          >
            <Text style={MEDIUM} className="mr-1 text-sm text-[#B974FF]">
              {action}
            </Text>
            <Ionicons name="chevron-forward" size={14} color={ACCENT} />
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

// Used for "See more / See less"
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

// Round icon button
function RoundButton({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-[#1A1524] active:opacity-70"
    >
      <Ionicons name={icon} size={22} color="#FFFFFF" />
    </Pressable>
  );
}

/* ---------------------------------- list ---------------------------------- */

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

// Rows revealed by "See more" fade and rise in one after another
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

type RowProps = {
  item: AgendaItemDto;
  last: boolean;
  showVenue: boolean;
  onPress: (id: string) => void;
};

// memo: rows already on screen are not re-rendered when more are revealed
const AgendaRow = memo(function AgendaRow({
  item,
  last,
  showVenue,
  onPress,
}: RowProps) {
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

      {/* Timeline rail */}
      <View className="items-center">
        <View className="mt-4 h-3 w-3 rounded-full border-2 border-[#B974FF] bg-[#0D0A14]" />
        {!last ? <View className="w-px flex-1 bg-white/15" /> : null}
      </View>

      <Pressable
        onPress={() => onPress(item.id)}
        accessibilityRole="button"
        accessibilityLabel={`${item.title}, ${timeRange(item)}. Open details`}
        className={`ml-3 flex-1 rounded-2xl border border-white/10 bg-[#1A1524] p-3 active:opacity-80 ${last ? "" : "mb-3"}`}
      >
        {item.type ? (
          <Pill label={item.type} className="mb-1.5 bg-[#3B1A6B]" />
        ) : null}
        <Text style={BOLD} className="text-sm leading-5 text-white">
          {item.title}
        </Text>
        {showVenue && item.location ? (
          <Meta icon="location-outline" label={item.location} />
        ) : null}
        {item.speakers.length ? (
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

/* --------------------------------- details --------------------------------- */

function InfoTile({
  icon,
  label,
  value,
}: {
  icon: IconName;
  label: string;
  value: string;
}) {
  return (
    <View className="flex-1 rounded-2xl border border-white/10 bg-[#1A1524] p-3">
      <IconBadge icon={icon} />
      <Text style={MEDIUM} className="mt-2 text-[11px] text-white/50">
        {label}
      </Text>
      <Text
        style={BOLD}
        numberOfLines={2}
        className="text-xs leading-4 text-white"
      >
        {value}
      </Text>
    </View>
  );
}

function SpeakerCard({
  name,
  speaker,
}: {
  name: string;
  speaker?: SpeakerDto;
}) {
  const [expanded, setExpanded] = useState(false);
  const bio = speaker?.bio;

  return (
    <View className="rounded-2xl border border-white/10 bg-[#1A1524] p-3">
      <View className="flex-row items-center">
        <Avatar name={name} image={speaker?.image} />
        <View className="ml-3 flex-1">
          <Text style={BOLD} numberOfLines={1} className="text-base text-white">
            {name}
          </Text>
          <Text
            style={MEDIUM}
            numberOfLines={2}
            className="text-xs text-[#B974FF]"
          >
            {speaker?.title ?? "Speaker"}
          </Text>
        </View>
      </View>

      {bio ? (
        <View className="mt-3 border-t border-white/10 pt-3">
          <Text
            style={MEDIUM}
            numberOfLines={expanded ? undefined : 3}
            className="text-xs leading-5 text-white/70"
          >
            {bio}
          </Text>
          {bio.length > 130 ? (
            <Pressable
              onPress={() => setExpanded((v) => !v)}
              hitSlop={8}
              className="self-start"
            >
              <Text
                style={MEDIUM}
                className="mt-1 text-xs text-white underline"
              >
                {expanded ? "Show less" : "Read more"}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function TopicCard({
  item,
  onPress,
}: {
  item: AgendaItemDto;
  onPress: () => void;
}) {
  const { width } = useWindowDimensions();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={item.title}
      style={{ width: Math.min(width * 0.68, 300) }}
      className="rounded-3xl border border-white/10 bg-[#1A1524] p-2 active:opacity-80"
    >
      <LinearGradient
        colors={["#4C1D95", "#1A1524"]}
        style={{ height: 110, borderRadius: 16, padding: 12 }}
      >
        {item.type ? <Pill label={item.type} className="bg-white/15" /> : null}
        <View className="absolute bottom-3 right-3 opacity-30">
          <Ionicons name="calendar-outline" size={44} color={ACCENT} />
        </View>
      </LinearGradient>
      <View className="flex-row items-center px-2 pb-1 pt-3">
        <View className="mr-2 flex-1">
          <Text
            style={BOLD}
            numberOfLines={2}
            className="text-sm leading-5 text-white"
          >
            {item.title}
          </Text>
          <Meta icon="time-outline" label={timeRange(item)} />
          {item.location ? (
            <Meta icon="location-outline" label={item.location} />
          ) : null}
        </View>
        <View className="h-10 w-10 items-center justify-center rounded-full bg-[#B974FF]">
          <Ionicons name="arrow-forward" size={18} color="#1A0B2E" />
        </View>
      </View>
    </Pressable>
  );
}

type DetailProps = {
  item: AgendaItemDto;
  speakers: SpeakerLookup;
  others: AgendaItemDto[];
  onSelect: (id: string) => void;
  onSeeAll: () => void;
  onClose: () => void;
};

function AgendaDetail({
  item,
  speakers,
  others,
  onSelect,
  onSeeAll,
  onClose,
}: DetailProps) {
  const insets = useSafeAreaInsets();
  const overview = item.description?.trim();
  const hasSpeakers = item.speakers.length > 0;

  // Content fades and rises a little each time the session changes
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    enter.setValue(0);
    Animated.timing(enter, {
      toValue: 1,
      duration: 280,
      easing: EASE_OUT,
      useNativeDriver: true,
    }).start();
  }, [item.id, enter]);

  return (
    <View className="flex-1 bg-[#0D0A14]">
      <Animated.View
        style={{
          flex: 1,
          opacity: enter,
          transform: [
            {
              translateY: enter.interpolate({
                inputRange: [0, 1],
                outputRange: [12, 0],
              }),
            },
          ],
        }}
      >
        {/* Keyed so each session opens scrolled to the top */}
        <ScrollView
          key={item.id}
          showsVerticalScrollIndicator={false}
          bounces={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        >
          <LinearGradient
            colors={["#4C1D95", "#2A0F55", "#0D0A14"]}
            style={{
              paddingTop: insets.top + 64,
              paddingBottom: 48,
              paddingHorizontal: 20,
            }}
          >
            <View className="absolute -right-8 top-16 opacity-10">
              <Ionicons name="calendar" size={200} color="#FFFFFF" />
            </View>
            {item.type ? (
              <Pill label={item.type} className="mb-3 bg-white/15" />
            ) : null}
            <Text
              accessibilityRole="header"
              style={BOLD}
              className="text-2xl leading-8 text-white"
            >
              {item.title}
            </Text>
          </LinearGradient>

          <View className="-mt-6 rounded-t-[32px] bg-[#0D0A14] px-5 pt-3">
            <View className="h-1 w-12 self-center rounded-full bg-white/25" />

            <View className="mt-5 flex-row gap-3">
              <InfoTile
                icon="time-outline"
                label="Time"
                value={timeRange(item)}
              />
              <InfoTile
                icon="calendar-outline"
                label="Date"
                value={dayLabel(item.date) || `Day ${item.day}`}
              />
              {item.location ? (
                <InfoTile
                  icon="location-outline"
                  label="Venue"
                  value={item.location}
                />
              ) : null}
            </View>

            {/* Sections only appear when there is something to show */}
            {overview ? (
              <Section title="Topic Overview">
                <Text
                  style={MEDIUM}
                  className="text-sm leading-6 text-white/70"
                >
                  {overview}
                </Text>
              </Section>
            ) : null}

            {hasSpeakers ? (
              <Section
                title={item.speakers.length > 1 ? "Speakers" : "Speaker"}
              >
                <View className="gap-3">
                  {item.speakers.map((name) => (
                    <SpeakerCard
                      key={name}
                      name={name}
                      speaker={speakers.get(nameKey(name))}
                    />
                  ))}
                </View>
              </Section>
            ) : null}

            {!overview && !hasSpeakers ? (
              <View className="mt-6 flex-row items-center rounded-2xl border border-white/10 bg-[#1A1524] p-4">
                <IconBadge icon="information-circle-outline" />
                <Text
                  style={MEDIUM}
                  className="ml-3 flex-1 text-sm text-white/70"
                >
                  Speakers and the topic overview will be announced soon.
                </Text>
              </View>
            ) : null}

            {others.length > 0 ? (
              <Section
                title="Other Topics"
                action="See All"
                onAction={onSeeAll}
              >
                {/* Bleeds to the screen edges while keeping the page padding */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={{ marginHorizontal: -20 }}
                  contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}
                >
                  {others.map((other) => (
                    <TopicCard
                      key={other.id}
                      item={other}
                      onPress={() => onSelect(other.id)}
                    />
                  ))}
                </ScrollView>
              </Section>
            ) : null}
          </View>
        </ScrollView>
      </Animated.View>

      <View style={{ position: "absolute", top: insets.top + 8, left: 16 }}>
        <RoundButton icon="chevron-down" label="Close" onPress={onClose} />
      </View>
    </View>
  );
}

// Slides up over the page, like the speaker screen
function AgendaSheet({
  item,
  ...detail
}: { item: AgendaItemDto | null } & Omit<DetailProps, "item">) {
  const { height } = useWindowDimensions();
  const progress = useRef(new Animated.Value(0)).current;
  // Keep showing the last item while the sheet slides away
  const [shown, setShown] = useState<AgendaItemDto | null>(null);

  useEffect(() => {
    if (!item) return;
    setShown(item);
    Animated.timing(progress, {
      toValue: 1,
      duration: 360,
      easing: EASE_OUT,
      useNativeDriver: true,
    }).start();
  }, [item, progress]);

  const close = () =>
    Animated.timing(progress, {
      toValue: 0,
      duration: 260,
      easing: EASE_IN,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        setShown(null);
        detail.onClose();
      }
    });

  if (!shown) return null;

  return (
    <Modal
      transparent
      visible
      statusBarTranslucent
      animationType="none"
      onRequestClose={close}
    >
      {/* The page behind dims as the sheet rises */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          backgroundColor: "#000",
          opacity: progress.interpolate({
            inputRange: [0, 1],
            outputRange: [0, 0.6],
          }),
        }}
      />
      <Animated.View
        style={{
          flex: 1,
          transform: [
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [height, 0],
              }),
            },
          ],
        }}
      >
        <AgendaDetail {...detail} item={shown} onClose={close} />
      </Animated.View>
    </Modal>
  );
}

/* ---------------------------------- screen ---------------------------------- */

export default function Agenda() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useAsync(
    () => getAgendas(EVENT_ID, user?.token),
    [user?.token],
  );
  const speakers = useSpeakerLookup();
  const [pickedDay, setPickedDay] = useState<number | null>(null);
  const [pickedVenue, setPickedVenue] = useState<string>(ALL);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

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

  const selectedItem = filtered.find((i) => i.id === selectedId) ?? null;
  const visible = showAll ? filtered : filtered.slice(0, COLLAPSED_COUNT);
  const hiddenCount = filtered.length - COLLAPSED_COUNT;

  // Changing the day or venue starts collapsed again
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
              onSelect={selectVenue}
            />
          </View>
        ) : null}

        <Text style={MEDIUM} className="mb-3 mt-4 px-5 text-xs text-white/50">
          {plural(filtered.length)}
          {venue !== ALL ? ` · ${venue}` : ""}
        </Text>

        {/* key re-runs the fade whenever day or venue changes */}
        <FadeInView key={`${day}-${venue}`}>
          {visible.map((item, index) => {
            const row = (
              <AgendaRow 
                key={item.id}
                item={item}
                last={index === visible.length - 1}
                showVenue={venue === ALL}
                onPress={setSelectedId}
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

      <AgendaSheet
        item={selectedItem}
        speakers={speakers}
        others={filtered.filter((i) => i.id !== selectedId)}
        onSelect={setSelectedId}
        onSeeAll={() => setSelectedId(null)}
        onClose={() => setSelectedId(null)}
      />
    </View>
  );
}
