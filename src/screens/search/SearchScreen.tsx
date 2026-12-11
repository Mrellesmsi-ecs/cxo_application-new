import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Layout from "../../components/layout/Layout";
import FilterChips, { ChipItem } from "../../components/common/FilterChips";
import { useDebouncedSearch } from "../../hooks/useDebounced";
import { useSearchData, type SpeakerDto } from "../../services/api";
import { AgendaSheetHost } from "../../screens/home/agenda/AgendaSheetHost";
import { ListSheet } from "../../components/ui/ListSheet";
import { ListRow } from "../../components/ui/ListRow";
import { Avatar, IconBadge, type IconName } from "../../components/ui/ui";
import { useAgendaSheet } from "../../hooks/useAgendaSheet";
import { buildSpeakerLookup } from "../../hooks/useSpeakerLookup";
import { dayLabel, nameKey, plural } from "../../utils/agendaFormat";

/* --------------------------------- config --------------------------------- */

const SIDE = 16;
const GAP = 12;
const COLUMNS = 3;
const PREVIEW = 6;
const ALL = "all" as const;

type SectionKey = "agendas" | "venues" | "topics" | "speakers";
type Filter = SectionKey | typeof ALL;

const SECTION_KEYS: SectionKey[] = ["agendas", "venues", "topics", "speakers"];

const SECTIONS: Record<
  SectionKey,
  { title: string; icon: IconName; colors: readonly [string, string] }
> = {
  agendas: {
    title: "Agendas",
    icon: "calendar",
    colors: ["#7C3AED", "#172554"],
  },
  venues: { title: "Venues", icon: "location", colors: ["#F472B6", "#500724"] },
  topics: { title: "Topics", icon: "pricetag", colors: ["#2DD4BF", "#042F2E"] },
  speakers: {
    title: "Speakers",
    icon: "person",
    colors: ["#38BDF8", "#082F49"],
  },
};

/** One shape for every result type, so cards and lists render from the same data. */
type Entry = {
  id: string;
  title: string;
  subtitle?: string;
  image?: SpeakerDto["image"];
  onSelect: () => void;
};

type Props = { token?: string };

/* --------------------------------- screen --------------------------------- */

export default function SearchScreen({ token }: Props) {
  const { width } = useWindowDimensions();
  const { query, setQuery, clear, term, isActive } = useDebouncedSearch({
    delay: 300,
    minLength: 2,
  });
  const { agendas, speakers, venues, topics, loading, error } =
    useSearchData(token);

  const sheet = useAgendaSheet();
  const { openAgenda, openGroup: openSessions } = sheet;
  const speakerLookup = useMemo(() => buildSpeakerLookup(speakers), [speakers]);

  const [filter, setFilter] = useState<Filter>(ALL);
  const [listKey, setListKey] = useState<SectionKey | null>(null);

  const cardWidth = Math.floor(
    (width - SIDE * 2 - GAP * (COLUMNS - 1)) / COLUMNS,
  );
  const cardHeight = Math.round(cardWidth * 1.5);

  /* ---- which sessions belong to a venue / topic / speaker ---- */
  const sessionsOf = useMemo(
    () => ({
      venue: (name: string) =>
        agendas.filter((a) => nameKey(a.location) === nameKey(name)),
      topic: (name: string) =>
        agendas.filter((a) => nameKey(a.type) === nameKey(name)),
      speaker: (name: string) =>
        agendas.filter((a) =>
          (a.speakers ?? []).some((s) => nameKey(s) === nameKey(name)),
        ),
    }),
    [agendas],
  );

  const openGroup = useCallback(
    (kind: keyof typeof sessionsOf, name: string) => {
      const sessions = sessionsOf[kind](name);
      openSessions(name, sessions, plural(sessions.length));
    },
    [sessionsOf, openSessions],
  );

  /* ---- search filtering ---- */
  const filtered = useMemo(() => {
    const match = (s?: string) =>
      !isActive || (s ?? "").toLowerCase().includes(term);

    return {
      agendas: agendas.filter(
        (a) => match(a.title) || match(a.description) || match(a.type),
      ),
      venues: venues.filter((v) => match(v.name)),
      topics: topics.filter((t) => match(t.name)),
      speakers: speakers.filter(
        (s) => match(s.name) || match(s.title) || match(s.bio),
      ),
    };
  }, [agendas, venues, topics, speakers, term, isActive]);

  /* ---- normalise every section into Entry[] ---- */
  const entries = useMemo<Record<SectionKey, Entry[]>>(
    () => ({
      agendas: filtered.agendas.map((a) => ({
        id: a.id,
        title: a.title,
        subtitle: [dayLabel(a.date), a.startLabel].filter(Boolean).join(" · "),
        onSelect: () => openAgenda(a.id),
      })),
      venues: filtered.venues.map((v) => ({
        id: v.id,
        title: v.name,
        subtitle: plural(v.sessionCount),
        onSelect: () => openGroup("venue", v.name),
      })),
      topics: filtered.topics.map((t) => ({
        id: t.id,
        title: t.name,
        subtitle: plural(t.sessionCount),
        onSelect: () => openGroup("topic", t.name),
      })),
      speakers: filtered.speakers.map((s) => ({
        id: String(s.id),
        title: s.name,
        subtitle: s.title,
        image: s.image,
        onSelect: () => openGroup("speaker", s.name),
      })),
    }),
    [filtered, openAgenda, openGroup],
  );

  const visibleKeys = SECTION_KEYS.filter(
    (k) => filter === ALL || filter === k,
  );
  const visibleCount = visibleKeys.reduce((n, k) => n + entries[k].length, 0);
  const totalCount = SECTION_KEYS.reduce((n, k) => n + entries[k].length, 0);
  // A single-category filter shows everything; "All" shows a preview + See all.
  const limit = filter === ALL ? PREVIEW : Infinity;

  const chips = useMemo<ChipItem[]>(
    () => [
      { key: ALL, label: "All", count: totalCount },
      ...SECTION_KEYS.map((k) => ({
        key: k,
        label: SECTIONS[k].title,
        count: entries[k].length,
      })),
    ],
    [entries, totalCount],
  );

  const ready = !loading && !error;

  return (
    <>
      <Layout
        scroll
        edges={["top", "left", "right"]}
        padded={false}
        className="bg-black"
        statusBarStyle="light"
        contentClassName="pb-8"
      >
        <View style={{ paddingHorizontal: SIDE }}>
          <Text className="pt-2 text-4xl font-bold text-white">Search</Text>

          <View className="mt-4 h-12 flex-row items-center rounded-full bg-[#1C1C1E] px-4">
            <Ionicons name="search" size={20} color="#FFFFFF" />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Agendas, speakers, venues, topics"
              placeholderTextColor="#8E8E93"
              returnKeyType="search"
              autoCorrect={false}
              className="mx-3 h-full flex-1 text-white"
              style={{ fontSize: 16 }}
            />
            {query ? (
              <Pressable
                onPress={clear}
                hitSlop={10}
                accessibilityLabel="Clear search"
              >
                <Ionicons name="close-circle" size={20} color="#8E8E93" />
              </Pressable>
            ) : (
              <Ionicons name="mic-outline" size={20} color="#FFFFFF" />
            )}
          </View>

          {ready ? (
            // Bleeds past the screen padding; remove the negative margin if
            // FilterChips turns out to have no padding of its own.
            <View className="mt-3" style={{ marginHorizontal: -SIDE }}>
              <FilterChips
                chips={chips}
                selected={filter}
                onSelect={(key: string) => setFilter(key as Filter)}
              />
            </View>
          ) : null}

          {loading ? (
            <View className="mt-8 items-center">
              <ActivityIndicator color="#FFFFFF" />
              <Text className="mt-2 text-white/60">Loading…</Text>
            </View>
          ) : null}

          {error && !loading ? (
            <Text className="mt-8 text-center text-red-400">{error}</Text>
          ) : null}

          {ready
            ? visibleKeys.map((key) => {
                const { title, icon, colors } = SECTIONS[key];
                const list = entries[key];
                return (
                  <Section
                    key={key}
                    title={title}
                    count={list.length}
                    onSeeAll={
                      list.length > limit ? () => setListKey(key) : undefined
                    }
                  >
                    {list.slice(0, limit).map((entry) => (
                      <Card
                        key={entry.id}
                        width={cardWidth}
                        height={cardHeight}
                        label={entry.title}
                        subtitle={entry.subtitle}
                        icon={icon}
                        colors={colors}
                        onPress={entry.onSelect}
                      />
                    ))}
                  </Section>
                );
              })
            : null}

          {ready && visibleCount === 0 ? (
            <Text className="mt-8 text-center text-white/60">
              {isActive
                ? `No results for “${query.trim()}”`
                : "Nothing to show yet."}
            </Text>
          ) : null}
        </View>
      </Layout>

      {/* "See all" popup: same component for every section */}
      {listKey ? (
        <ListSheet<Entry>
          title={SECTIONS[listKey].title}
          subtitle={`${entries[listKey].length} ${SECTIONS[listKey].title.toLowerCase()}`}
          data={entries[listKey]}
          keyExtractor={(e) => e.id}
          onClose={() => setListKey(null)}
          getSearchText={(e) => `${e.title} ${e.subtitle ?? ""}`}
          searchPlaceholder={`Search ${SECTIONS[listKey].title.toLowerCase()}`}
          renderItem={(entry, { close }) => (
            <ListRow
              title={entry.title}
              subtitle={entry.subtitle}
              leading={
                listKey === "speakers" ? (
                  <Avatar name={entry.title} image={entry.image} size={44} />
                ) : (
                  <IconBadge icon={SECTIONS[listKey].icon} size={44} />
                )
              }
              onPress={() => close(entry.onSelect)}
            />
          )}
        />
      ) : null}

      <AgendaSheetHost
        controller={sheet}
        items={agendas}
        speakers={speakerLookup}
      />
    </>
  );
}

/* ------------------------------ presentational ------------------------------ */

type SectionProps = {
  title: string;
  count: number;
  onSeeAll?: () => void;
  children: React.ReactNode;
};

function Section({ title, count, onSeeAll, children }: SectionProps) {
  if (count === 0) return null;
  return (
    <View className="mt-6">
      <View className="mb-3 flex-row items-center justify-between">
        <Text className="text-lg font-semibold text-white">
          {title} <Text className="text-white/40">({count})</Text>
        </Text>
        {onSeeAll ? (
          <Pressable
            onPress={onSeeAll}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`See all ${title}`}
            className="flex-row items-center"
          >
            <Text className="mr-0.5 text-sm text-[#B974FF]">See all</Text>
            <Ionicons name="chevron-forward" size={14} color="#B974FF" />
          </Pressable>
        ) : null}
      </View>
      <View className="flex-row flex-wrap" style={{ gap: GAP }}>
        {children}
      </View>
    </View>
  );
}

type CardProps = {
  width: number;
  height: number;
  label: string;
  subtitle?: string;
  icon: IconName;
  colors: readonly [string, string];
  onPress: () => void;
};

function Card({
  width,
  height,
  label,
  subtitle,
  icon,
  colors,
  onPress,
}: CardProps) {
  return (
    <Pressable
      onPress={onPress}
      style={{ width, height }}
      className="overflow-hidden rounded-xl border border-white/15 active:opacity-70"
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${label}, ${subtitle}` : label}
    >
      <LinearGradient colors={colors} style={{ flex: 1 }}>
        <View className="flex-1 items-center justify-center">
          <Ionicons name={icon} size={width * 0.4} color="rgba(0,0,0,0.45)" />
        </View>
        <View className="px-2 pb-2">
          <Text numberOfLines={2} className="text-sm font-bold text-white">
            {label}
          </Text>
          {subtitle ? (
            <Text numberOfLines={1} className="text-[11px] text-white/70">
              {subtitle}
            </Text>
          ) : null}
        </View>
      </LinearGradient>
    </Pressable>
  );
}
