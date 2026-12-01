import React, { useEffect, useRef } from "react";
import { Animated, Easing, Image, Linking, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Images } from "../../assets/images";
import { SESSIONS, formatStart } from "../../storage/Session";
import { NOTIFICATIONS, markRead, useNotifications } from "../../constants/notifications";

const ACCENT = "#B974FF";
const MEDIUM = { fontFamily: "Poppins_500Medium" };
const BOLD = { fontFamily: "Poppins_700Bold" };

export type PageName = "Notifications" | "Agenda" | "Speakers" | "Sponsors" | "Venue";

// SAMPLE DATA: replace with your real sponsors
const SPONSORS = [
  { name: "Sample Sponsor A", tier: "Platinum" },
  { name: "Sample Sponsor B", tier: "Gold" },
  { name: "Sample Sponsor C", tier: "Silver" },
];

const VENUE = "Shangri-La Boracay";

type CardProps = {
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  image?: React.ComponentProps<typeof Image>["source"];
  title: string;
  subtitle: string;
  meta?: string;
  highlight?: boolean;
  onPress?: () => void;
};

function Card({ icon, image, title, subtitle, meta, highlight, onPress }: CardProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      className={`flex-row items-center rounded-2xl border p-3 active:opacity-70 ${
        highlight ? "border-[#B974FF] bg-[#241640]" : "border-white/10 bg-[#1A1524]"
      }`}
    >
      {image ? (
        <Image source={image} style={{ width: 48, height: 48, borderRadius: 24 }} />
      ) : (
        <View className="h-12 w-12 items-center justify-center rounded-xl bg-[#3B1A6B]">
          <Ionicons name={icon ?? "ellipse"} size={22} color={ACCENT} />
        </View>
      )}
      <View className="ml-3 flex-1">
        <Text style={BOLD} className="text-sm text-white">
          {title}
        </Text>
        <Text style={MEDIUM} className="text-xs text-white/60">
          {subtitle}
        </Text>
        {meta ? (
          <Text style={MEDIUM} className="mt-1 text-xs text-[#B974FF]">
            {meta}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

function PageContent({ page }: { page: PageName }) {
  const { read, unread } = useNotifications();

  switch (page) {
    case "Notifications":
      return (
        <>
          {unread > 0 ? (
            <Pressable onPress={() => markRead(NOTIFICATIONS.map((n) => n.id))} hitSlop={8} className="self-end">
              <Text style={MEDIUM} className="text-sm text-[#B974FF]">
                Mark all as read
              </Text>
            </Pressable>
          ) : null}
          {NOTIFICATIONS.map((item) => (
            <Card
              key={item.id}
              icon="notifications-outline"
              title={item.title}
              subtitle={item.message}
              meta={item.time}
              highlight={!read.includes(item.id)}
              onPress={() => markRead([item.id])}
            />
          ))}
        </>
      );
    case "Agenda":
      return (
        <>
          {SESSIONS.map((s) => (
            <Card key={s.id} icon={s.icon} title={s.title} subtitle={s.subtitle} meta={`${formatStart(s)} · ${s.place}`} />
          ))}
        </>
      );
    case "Speakers":
      return (
        <>
          {Object.entries(Images).map(([name, image]) => (
            <Card key={name} image={image} title={name} subtitle="Speaker" />
          ))}
        </>
      );
    case "Sponsors":
      return (
        <>
          {SPONSORS.map((s) => (
            <Card key={s.name} icon="ribbon-outline" title={s.name} subtitle={`${s.tier} sponsor`} />
          ))}
        </>
      );
    case "Venue":
      return (
        <Card
          icon="location-outline"
          title={VENUE}
          subtitle="October 20-23, 2027"
          meta="Open in maps"
          onPress={() =>
            Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(VENUE)}`).catch(
              (e) => console.warn("Could not open maps", e),
            )
          }
        />
      );
  }
}

// Full-screen page that slides in from the right
export default function DrawerPage({ page, onBack }: { page: PageName; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const x = useRef(new Animated.Value(width)).current;

  useEffect(() => {
    Animated.timing(x, { toValue: 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [x]);

  const back = () =>
    Animated.timing(x, { toValue: width, duration: 200, useNativeDriver: true }).start(({ finished }) => {
      if (finished) onBack();
    });

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, { backgroundColor: "#0D0A14", paddingTop: insets.top, transform: [{ translateX: x }] }]}
    >
      <View className="h-14 flex-row items-center px-4">
        <Pressable
          onPress={back}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Back"
          className="h-10 w-10 items-center justify-center rounded-full bg-[#1A1524]"
        >
          <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
        </Pressable>
        <Text accessibilityRole="header" style={BOLD} className="ml-3 text-lg text-white">
          {page}
        </Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, gap: 12 }}>
        <PageContent page={page} />
      </ScrollView>
    </Animated.View>
  );
}
