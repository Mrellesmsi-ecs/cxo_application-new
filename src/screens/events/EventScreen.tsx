import React, { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Layout from "../../components/layout/Layout";
import FadeInView from "../../components/common/FadeInView";

const ACCENT = "#B974FF";
const MEDIUM = { fontFamily: "Poppins_500Medium" };
const BOLD = { fontFamily: "Poppins_700Bold" };
const STORAGE_KEY = "events.favourites.v1";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

type EventItem = {
  id: string;
  short: string; // label on the small tile
  title: string;
  tagline: string;
  day: string;
  time: string;
  place: string;
  about: string;
  icon: IconName;
  colors: readonly [string, string];
};

// SAMPLE DATA: replace with your real events
const EVENTS: EventItem[] = [
  {
    id: "keynote", short: "Keynote", title: "Opening Keynote", tagline: "Start of the summit",
    day: "Oct 20", time: "9:00 AM", place: "Main Hall", icon: "mic",
    about: "The opening talk that sets the theme for the conference.",
    colors: ["#9333EA", "#3B1A6B"],
  },
  {
    id: "ai-panel", short: "AI Panel", title: "AI Leadership Panel", tagline: "Leaders on AI at work",
    day: "Oct 21", time: "1:00 PM", place: "Ballroom", icon: "hardware-chip",
    about: "A panel discussion on putting AI to work across the enterprise.",
    colors: ["#B974FF", "#4C1D95"],
  },
  {
    id: "expo", short: "Expo", title: "Partner Expo", tagline: "Meet our exhibitors",
    day: "Oct 21", time: "10:00 AM", place: "Exhibit Hall", icon: "storefront",
    about: "Visit exhibitor booths and see product demonstrations.",
    colors: ["#6A0DFF", "#1E1250"],
  },
  {
    id: "networking", short: "Mixer", title: "Networking Night", tagline: "Connect by the beach",
    day: "Oct 22", time: "6:00 PM", place: "Beachfront", icon: "sparkles",
    about: "An informal evening to meet fellow delegates and partners.",
    colors: ["#D946EF", "#4A1259"],
  },
  {
    id: "closing", short: "Closing", title: "Closing Ceremony", tagline: "Wrap up and awards",
    day: "Oct 23", time: "4:00 PM", place: "Main Hall", icon: "trophy",
    about: "Closing remarks and recognition to end the conference.",
    colors: ["#7C3AED", "#2A0F55"],
  },
];

const DAYS = ["All", "Oct 20", "Oct 21", "Oct 22", "Oct 23"];

// Two-tone heading, like "Top creators" in the reference
function Header({ bold, light, onSeeAll }: { bold: string; light: string; onSeeAll?: () => void }) {
  return (
    <View className="mb-3 mt-6 flex-row items-center justify-between px-4">
      <Text className="text-lg">
        <Text style={BOLD} className="text-white">
          {bold}{" "}
        </Text>
        <Text style={MEDIUM} className="text-white/50">
          {light}
        </Text>
      </Text>
      {onSeeAll ? (
        <Pressable onPress={onSeeAll} hitSlop={10} accessibilityRole="button">
          <Text style={MEDIUM} className="text-sm text-[#B974FF]">
            See all
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function Carousel({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}
    >
      {children}
    </ScrollView>
  );
}

function ShortTile({ event, onPress }: { event: EventItem; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={event.title}
      style={{ width: 100, height: 116 }}
      className="overflow-hidden rounded-3xl active:opacity-80"
    >
      <LinearGradient colors={event.colors} style={{ flex: 1 }}>
        <View className="flex-1 items-center justify-center">
          <Ionicons name={event.icon} size={44} color="#FFFFFF" />
        </View>
        <View className="mb-2 ml-2 self-start rounded-full bg-white px-2.5 py-0.5">
          <Text style={BOLD} numberOfLines={1} className="text-[11px] text-[#1A0B2E]">
            {event.short}
          </Text>
        </View>
      </LinearGradient>
    </Pressable>
  );
}

function Banner({ event, width, onPress }: { event: EventItem; width: number; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={{ width, height: 144 }}
      className="overflow-hidden rounded-3xl active:opacity-80"
    >
      <LinearGradient colors={event.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }}>
        {/* Large icon in place of the cut-out photo */}
        <View style={{ position: "absolute", right: -8, bottom: -12, opacity: 0.3 }}>
          <Ionicons name={event.icon} size={130} color="#FFFFFF" />
        </View>
        <View className="flex-1 justify-center px-5">
          <Text style={[BOLD, { width: "75%" }]} numberOfLines={2} className="text-xl uppercase text-white">
            {event.title}
          </Text>
          <Text style={MEDIUM} numberOfLines={1} className="mt-1 text-xs text-white/70">
            {event.tagline} · <Text style={BOLD} className="text-white">{event.day}</Text>
          </Text>
        </View>
      </LinearGradient>
    </Pressable>
  );
}

function EventRow({ event, onPress }: { event: EventItem; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="flex-row items-center rounded-2xl border border-white/10 bg-[#1A1524] p-3 active:opacity-70"
    >
      <View className="h-12 w-12 items-center justify-center rounded-xl bg-[#3B1A6B]">
        <Ionicons name={event.icon} size={22} color={ACCENT} />
      </View>
      <View className="mx-3 flex-1">
        <Text style={BOLD} numberOfLines={1} className="text-sm text-white">
          {event.title}
        </Text>
        <Text style={MEDIUM} numberOfLines={1} className="text-xs text-white/60">
          {event.day} · {event.time} · {event.place}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={ACCENT} />
    </Pressable>
  );
}

type SheetContent = { type: "all" } | { type: "event"; id: string };

export default function EventsScreen() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [day, setDay] = useState("All");
  const [sheet, setSheet] = useState<SheetContent | null>(null);
  const [favourites, setFavourites] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => raw && setFavourites(JSON.parse(raw)))
      .catch((e) => console.warn("Could not load favourites", e))
      .finally(() => setHydrated(true));
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(favourites)).catch((e) =>
      console.warn("Could not save favourites", e),
    );
  }, [hydrated, favourites]);

  const toggleFavourite = (id: string) =>
    setFavourites((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  const bannerWidth = Math.min(width * 0.78, 340);
  const visible = day === "All" ? EVENTS : EVENTS.filter((e) => e.day === day);
  // Split into two rows that swipe separately
  const rows = [visible.filter((_, i) => i % 2 === 0), visible.filter((_, i) => i % 2 === 1)];
  const favouriteEvents = EVENTS.filter((e) => favourites.includes(e.id));
  const selected = sheet?.type === "event" ? EVENTS.find((e) => e.id === sheet.id) : undefined;
  const open = (id: string) => setSheet({ type: "event", id });

  return (
    <Layout
      scroll
      edges={["top", "left", "right"]}
      padded={false}
      className="bg-[#0D0A14]"
      statusBarStyle="light"
      skeletonTone="dark"
      loading={!hydrated}
      // Room for the floating tab bar
      contentClassName="pb-32"
    >
      <FadeInView>
        <Header bold="Event" light="shorts" />
        <Carousel>
          {EVENTS.map((event) => (
            <ShortTile key={event.id} event={event} onPress={() => open(event.id)} />
          ))}
        </Carousel>
      </FadeInView>

      <FadeInView delay={100}>
        <Header bold="Top" light="events" onSeeAll={() => setSheet({ type: "all" })} />
        <View className="mb-3">
          <Carousel>
            {DAYS.map((item) => (
              <Pressable
                key={item}
                onPress={() => setDay(item)}
                accessibilityRole="button"
                accessibilityState={{ selected: item === day }}
                className={`h-9 justify-center rounded-2xl border px-4 ${
                  item === day ? "border-[#B974FF] bg-[#3B1A6B]" : "border-white/10 bg-[#1A1524]"
                }`}
              >
                <Text style={MEDIUM} className="text-xs text-white">
                  {item}
                </Text>
              </Pressable>
            ))}
          </Carousel>
        </View>
        <View style={{ gap: 10 }}>
          {rows.map((row, index) =>
            row.length ? (
              <Carousel key={`${day}-${index}`}>
                {row.map((event) => (
                  <Banner key={event.id} event={event} width={bannerWidth} onPress={() => open(event.id)} />
                ))}
              </Carousel>
            ) : null,20
          )}
        </View>
      </FadeInView>

      <Header bold="Your" light="favourites" />
      <View className="gap-3 px-4">
        {favouriteEvents.length === 0 ? (
          <View className="rounded-2xl border border-white/10 bg-[#1A1524] p-4">
            <Text style={MEDIUM} className="text-center text-xs text-white/60">
              Open an event and tap the heart to add it here.
            </Text>
          </View>
        ) : (
          favouriteEvents.map((event) => (
            <EventRow key={event.id} event={event} onPress={() => open(event.id)} />
          ))
        )}
      </View>

      {/* Slide-up panel: one event, or the full list */}
      <Modal
        transparent
        statusBarTranslucent
        visible={sheet !== null}
        animationType="slide"
        onRequestClose={() => setSheet(null)}
      >
        <View style={{ flex: 1, justifyContent: "flex-end" }}>
          <Pressable
            onPress={() => setSheet(null)}
            accessibilityLabel="Close"
            style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
          />
          <View
            style={{ maxHeight: height * 0.75, marginHorizontal: 12, marginBottom: insets.bottom + 12 }}
            className="overflow-hidden rounded-3xl border border-white/15 bg-[#1A1524]"
          >
            <View className="flex-row items-center justify-between px-4 py-3">
              {selected ? (
                <Pressable
                  onPress={() => toggleFavourite(selected.id)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={favourites.includes(selected.id) ? "Remove favourite" : "Add favourite"}
                >
                  <Ionicons
                    name={favourites.includes(selected.id) ? "heart" : "heart-outline"}
                    size={24}
                    color={ACCENT}
                  />
                </Pressable>
              ) : (
                <View style={{ width: 24 }} />
              )}
              <Text style={BOLD} className="text-base text-white">
                {selected ? "Event" : "All events"}
              </Text>
              <Pressable onPress={() => setSheet(null)} hitSlop={10} accessibilityLabel="Close">
                <Ionicons name="close" size={24} color="#FFFFFF" />
              </Pressable>
            </View>

            <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 16, paddingTop: 0, gap: 10 }}>
              {selected ? (
                <>
                  <Text style={BOLD} className="text-2xl text-white">
                    {selected.title}
                  </Text>
                  <Text style={MEDIUM} className="text-sm text-[#B974FF]">
                    {selected.day} · {selected.time} · {selected.place}
                  </Text>
                  <Text style={MEDIUM} className="text-sm leading-6 text-white/70">
                    {selected.about}
                  </Text>
                </>
              ) : (
                EVENTS.map((event) => (
                  <EventRow key={event.id} event={event} onPress={() => open(event.id)} />
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </Layout>
  );
}