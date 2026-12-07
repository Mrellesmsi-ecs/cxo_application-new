import React, { useEffect, useRef, useState } from "react";

import Agenda from "./Agenda";

import {
  LayoutChangeEvent,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import {
  useFonts,
  Poppins_500Medium,
  Poppins_700Bold,
} from "@expo-google-fonts/poppins";
import Layout from "../../components/layout/Layout";
import FadeInView from "../../components/common/FadeInView";
import { Conference } from "./Conference";
import Sponsors from "./Sponsors";
import Speakers from "./Speakers";
import SortableList from "../../components/common/SortableList";
import SessionSheet, {
  SheetContent,
  StatusBadge,
} from "../../storage/SessionSheet";
import {
  SESSIONS,
  formatStart,
  getStatus,
  useNow,
} from "../../storage/Session";
import { useAuth } from "../../hooks/useAuth";
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";
import PullToRefresh from "../../components/layout/PullTabRefresh";

const ACCENT = "#B974FF";
const MEDIUM = { fontFamily: "Poppins_500Medium" };
const BOLD = { fontFamily: "Poppins_700Bold" };

type IconName = React.ComponentProps<typeof Ionicons>["name"];

type Category = "Agenda" | "Speakers" | "Sponsors" | "Venue" | "Tickets";

const CATEGORIES: { label: Category; icon: IconName }[] = [
  { label: "Agenda", icon: "calendar-outline" },
  { label: "Speakers", icon: "mic-outline" },
  { label: "Sponsors", icon: "ribbon-outline" },
  { label: "Venue", icon: "location-outline" },
  { label: "Tickets", icon: "ticket-outline" },
];

// Saved on the phone, separate from the login session
const STORAGE_KEY = "home.sessions.v1";
const ALL_IDS = SESSIONS.map((s) => s.id);
const CARD_HEIGHT = 244;
const ROW_HEIGHT = 92;
const REFRESH_SKELETON_MS = 1200; // how long the skeleton shows after a pull

const byIds = (ids: string[]) =>
  ids.flatMap((id) => SESSIONS.filter((s) => s.id === id));

function SectionHeader({
  title,
  action,
  onPress,
}: {
  title: string;
  action?: string;
  onPress?: () => void;
}) {
  return (
    <View className="mb-3 mt-6 flex-row items-center justify-between px-5">
      <Text style={BOLD} className="text-lg text-white">
        {title}
      </Text>
      {action ? (
        <Pressable
          onPress={onPress}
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
  );
}

function InfoRow({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View className="mt-1 flex-row items-center">
      <Ionicons name={icon} size={14} color={ACCENT} />
      <Text
        style={MEDIUM}
        numberOfLines={1}
        className="ml-2 flex-1 text-xs text-white/70"
      >
        {text}
      </Text>
    </View>
  );
}

function Heart({ saved, onPress }: { saved: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={saved ? "Remove from saved" : "Save session"}
    >
      <Ionicons
        name={saved ? "heart" : "heart-outline"}
        size={22}
        color={saved ? ACCENT : "#FFFFFF"}
      />
    </Pressable>
  );
}

export default function HomeScreen() {
  // ---- ALL hooks first, no returns above this block ----
  const { width } = useWindowDimensions();
  const { user } = useAuth();
  const [fontsLoaded] = useFonts({ Poppins_500Medium, Poppins_700Bold });
  const [minTimePassed, setMinTimePassed] = useState(false);
  const [category, setCategory] = useState<Category>("Agenda");
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [featuredIds, setFeaturedIds] = useState<string[]>(ALL_IDS);
  const [hydrated, setHydrated] = useState(false);
  const [sheet, setSheet] = useState<SheetContent | null>(null);
  const now = useNow();
  const scrollRef = useRef<Animated.ScrollView>(null);
  // PullToRefresh needs to know when the page is at the very top
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  // Changing this key re-mounts the sections below, so they fetch fresh data
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Vertical position of each section inside the page, filled in by onLayout
  const sectionY = useRef<Partial<Record<Category, number>>>({});

  // Load saved sessions and card order once
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const data = JSON.parse(raw);
        setSavedIds(data.saved ?? []);
        const order: string[] = (data.featured ?? []).filter((id: string) =>
          ALL_IDS.includes(id),
        );
        // Sessions added since the last visit go at the end
        setFeaturedIds([
          ...order,
          ...ALL_IDS.filter((id) => !order.includes(id)),
        ]);
      })
      .catch((error) => console.warn("Could not load saved sessions", error))
      .finally(() => setHydrated(true));
  }, []);

  // Store every change, but only after loading so nothing gets overwritten
  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ saved: savedIds, featured: featuredIds }),
    ).catch((error) => console.warn("Could not save sessions", error));
  }, [hydrated, savedIds, featuredIds]);

  useEffect(() => {
    const timer = setTimeout(() => setMinTimePassed(true), 2000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(
    () => () => {
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
    },
    [],
  );
  // -------------------------------------------------------

  const isLoading = !fontsLoaded || !minTimePassed || !hydrated || refreshing;
  const cardWidth = Math.min(width * 0.58, 260);
  const savedSessions = byIds(savedIds);
  const featuredSessions = byIds(featuredIds);

  const trackSection = (key: Category) => (e: LayoutChangeEvent) => {
    sectionY.current[key] = e.nativeEvent.layout.y;
  };

  // Show the same skeleton as the first load, then bring the sections back fresh
  const refresh = () => {
    setRefreshing(true);
    setRefreshKey((k) => k + 1);
    if (refreshTimer.current) clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(
      () => setRefreshing(false),
      REFRESH_SKELETON_MS,
    );
  };

  const goTo = (key: Category) => {
    setCategory(key);
    scrollRef.current?.scrollTo({
      y: Math.max((sectionY.current[key] ?? 0) - 8, 0),
      animated: true,
    });
  };

  const toggleSaved = (id: string) =>
    setSavedIds((ids) =>
      ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id],
    );

  return (
    <Layout
      edges={["top", "left", "right"]}
      padded={false}
      loading={isLoading}
      skeletonTone="dark"
      className="bg-[#0D0A14]"
      statusBarStyle="light"
    >
      <PullToRefresh scrollY={scrollY} enabled={!isLoading} onRefresh={refresh}>
        <Animated.ScrollView
          ref={scrollRef}
          onScroll={onScroll}
          scrollEventThrottle={16}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View className="flex-row items-center px-5 pb-4 pt-2">
            <View className="h-12 w-12 items-center justify-center rounded-full bg-[#B974FF]">
              <Ionicons name="person" size={24} color="#1A0B2E" />
            </View>
            <View className="ml-3 flex-1">
              <Text style={BOLD} className="text-lg text-white">
                Hello, there
              </Text>
              <Text style={MEDIUM} className="text-xs text-white/60">
                Welcome to the conference
              </Text>
            </View>
          </View>
          {/* Hero banner (the Tickets button scrolls back here, to Register Now) */}
          <View onLayout={trackSection("Tickets")}>
            <FadeInView>
              <View className="mx-4 overflow-hidden rounded-3xl">
                <LinearGradient
                  colors={["#2A0F55", "#6A0DFF"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  <View className="p-5">
                    {/* Large faded icon in place of artwork */}
                    <View className="absolute -right-6 top-4 opacity-20">
                      <Ionicons
                        name="hardware-chip-outline"
                        size={170}
                        color="#FFFFFF"
                      />
                    </View>

                    <Text
                      style={BOLD}
                      className="text-3xl leading-10 text-white"
                    >
                      {"Powering the\nAI-Driven\nEnterprise"}
                    </Text>
                    <View className="mt-3">
                      <Text style={MEDIUM} className="text-sm text-white/80">
                        October 20-23, 2027
                      </Text>
                      <Text style={MEDIUM} className="text-sm text-white/80">
                        Shangri-La Boracay
                      </Text>
                    </View>

                    <Pressable
                      accessibilityRole="button"
                      className="mt-4 flex-row items-center self-start rounded-full bg-[#B974FF] px-5 py-2.5"
                    >
                      <Text
                        style={BOLD}
                        className="mr-2 text-sm text-[#1A0B2E]"
                      >
                        Register Now
                      </Text>
                      <Ionicons
                        name="arrow-forward"
                        size={16}
                        color="#1A0B2E"
                      />
                    </Pressable>
                  </View>
                </LinearGradient>
              </View>
            </FadeInView>
          </View>
          {/* Categories */}
          <FadeInView delay={100}>
            <View className="mt-4 flex-row justify-between px-4">
              {CATEGORIES.map((item) => {
                const active = item.label === category;
                return (
                  <Pressable
                    key={item.label}
                    onPress={() => goTo(item.label)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={{ width: (width - 32 - 32) / 5 }}
                    className={`items-center rounded-2xl border py-3 ${
                      active
                        ? "border-[#B974FF] bg-[#3B1A6B]"
                        : "border-white/10 bg-[#1A1524]"
                    }`}
                  >
                    <Ionicons
                      name={item.icon}
                      size={22}
                      color={active ? "#FFFFFF" : ACCENT}
                    />
                    <Text
                      style={MEDIUM}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      className="mt-1 px-1 text-[11px] text-white"
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </FadeInView>
          {/* Featured sessions: press and hold a card to move it */}
          <FadeInView delay={200}>
            <SectionHeader
              title="Featured Sessions"
              action="See All"
              onPress={() => setSheet({ type: "list", list: "all" })}
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{
                paddingHorizontal: 16,
                paddingVertical: 6,
              }}
            >
              <SortableList
                horizontal
                data={featuredSessions}
                itemWidth={cardWidth}
                itemHeight={CARD_HEIGHT}
                onReorder={setFeaturedIds}
                renderItem={(session) => (
                  <View className="flex-1 overflow-hidden rounded-2xl border border-white/10 bg-[#1A1524]">
                    <LinearGradient colors={["#4C1D95", "#1A1524"]}>
                      <View className="h-24 items-center justify-center">
                        <Ionicons
                          name={session.icon}
                          size={44}
                          color={ACCENT}
                        />
                        <View className="absolute left-3 top-3">
                          <StatusBadge status={getStatus(session, now)} />
                        </View>
                        <View className="absolute right-3 top-3">
                          <Heart
                            saved={savedIds.includes(session.id)}
                            onPress={() => toggleSaved(session.id)}
                          />
                        </View>
                      </View>
                    </LinearGradient>
                    <View className="p-3">
                      <Text
                        style={BOLD}
                        numberOfLines={1}
                        className="text-sm text-white"
                      >
                        {session.title}
                      </Text>
                      <InfoRow
                        icon="calendar-outline"
                        text={formatStart(session)}
                      />
                      <InfoRow icon="location-outline" text={session.place} />
                      <Pressable
                        onPress={() =>
                          setSheet({ type: "detail", id: session.id })
                        }
                        accessibilityRole="button"
                        className="mt-3 flex-row items-center justify-center rounded-full bg-[#B974FF] py-2"
                      >
                        <Text
                          style={BOLD}
                          className="mr-2 text-xs text-[#1A0B2E]"
                        >
                          View Session
                        </Text>
                        <Ionicons
                          name="arrow-forward"
                          size={14}
                          color="#1A0B2E"
                        />
                      </Pressable>
                    </View>
                  </View>
                )}
              />
            </ScrollView>
          </FadeInView>
          {/* Saved sessions: press and hold a row to move it */}
          <SectionHeader
            title="Your Saved Sessions"
            action="View All"
            onPress={() => setSheet({ type: "list", list: "saved" })}
          />
          <View className="px-4">
            {savedSessions.length === 0 ? (
              <View className="rounded-2xl border border-white/10 bg-[#1A1524] p-4">
                <Text
                  style={MEDIUM}
                  className="text-center text-xs text-white/60"
                >
                  Tap the heart on a session to save it here.
                </Text>
              </View>
            ) : (
              <SortableList
                data={savedSessions}
                itemHeight={ROW_HEIGHT}
                onReorder={setSavedIds}
                renderItem={(session) => (
                  <Pressable
                    onPress={() => setSheet({ type: "detail", id: session.id })}
                    className="flex-1 flex-row items-center rounded-2xl border border-white/10 bg-[#1A1524] p-3"
                  >
                    <View className="h-16 w-16 items-center justify-center rounded-xl bg-[#3B1A6B]">
                      <Ionicons name={session.icon} size={28} color={ACCENT} />
                    </View>
                    <View className="mx-3 flex-1">
                      <Text
                        style={BOLD}
                        numberOfLines={1}
                        className="text-sm text-white"
                      >
                        {session.title}
                      </Text>
                      <InfoRow
                        icon="calendar-outline"
                        text={formatStart(session)}
                      />
                      <InfoRow icon="location-outline" text={session.place} />
                    </View>
                    <Heart saved onPress={() => toggleSaved(session.id)} />
                  </Pressable>
                )}
              />
            )}
          </View>
          <React.Fragment key={refreshKey}>
            <View onLayout={trackSection("Speakers")}>
              <FadeInView delay={200}>
                <Speakers />
              </FadeInView>
            </View>

            <View onLayout={trackSection("Agenda")}>
              <FadeInView delay={200}>
                <Agenda />
              </FadeInView>
            </View>

            <View onLayout={trackSection("Sponsors")}>
              <Sponsors eventId="cxo-2026" token={user?.token} />
            </View>

            <View onLayout={trackSection("Venue")}>
              <Conference />
            </View>
          </React.Fragment>
        </Animated.ScrollView>
      </PullToRefresh>

      <SessionSheet
        content={sheet}
        sessions={featuredSessions}
        savedIds={savedIds}
        now={now}
        onToggleSaved={toggleSaved}
        onChange={setSheet}
      />
    </Layout>
  );
}
