import React, { useEffect, useRef, useState } from "react";

import Agenda from "./Agenda";

import {
  LayoutChangeEvent,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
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
import { useAuth } from "../../hooks/useAuth";
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";
import PullToRefresh from "../../components/layout/PullTabRefresh";
import { FeaturedLikedRooms } from "../message/LikedRooms";
import { navigationRef } from "../../navigation/navigationRef";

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

const REFRESH_SKELETON_MS = 1200; // how long the skeleton shows after a pull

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

export default function HomeScreen() {
  // ---- ALL hooks first, no returns above this block ----
  const { width } = useWindowDimensions();
  const { user } = useAuth();
  const [fontsLoaded] = useFonts({ Poppins_500Medium, Poppins_700Bold });
  const [minTimePassed, setMinTimePassed] = useState(false);
  const [category, setCategory] = useState<Category>("Agenda");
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

  const isLoading = !fontsLoaded || !minTimePassed || refreshing;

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
          {/* Liked chat rooms: press and hold a card to move it */}
          <FadeInView delay={200}>
            <SectionHeader
              title="Featured Sessions"
              action="See All"
              onPress={() => navigationRef.navigate("LikedSessions")}
            />
            <FeaturedLikedRooms />
          </FadeInView>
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
    </Layout>
  );
}
