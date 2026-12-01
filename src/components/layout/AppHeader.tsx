// Header, side menu, notifications and conference pages, all in one file.
// Save as src/components/layout/AppHeader.tsx
import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Linking,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useNavigation, useNavigationState } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "../../hooks/useAuth";
import { Images } from "../../assets/images";
import { SESSIONS, formatStart } from "../../storage/Session";

const ACCENT = "#B974FF";
const DANGER = "#F87171";
const MEDIUM = { fontFamily: "Poppins_500Medium" };
const BOLD = { fontFamily: "Poppins_700Bold" };

/* ---------- Notifications ---------- */

type AppNotification = { id: string; title: string; message: string; time: string };

// SAMPLE DATA: replace with notifications from your backend
const NOTIFICATIONS: AppNotification[] = [
  { id: "n1", title: "Welcome to the conference", message: "Browse the agenda and save your sessions.", time: "Sample" },
  { id: "n2", title: "Opening Keynote", message: "The opening keynote is in the Main Hall.", time: "Sample" },
  { id: "n3", title: "Networking Night", message: "Join other delegates at the Beachfront.", time: "Sample" },
];

const STORAGE_KEY = "notifications.read.v1";
let readIds: string[] = [];
const listeners = new Set<() => void>();

function update(next: string[]) {
  readIds = next;
  listeners.forEach((listener) => listener());
}

AsyncStorage.getItem(STORAGE_KEY)
  .then((raw) => raw && update(Array.from(new Set([...readIds, ...JSON.parse(raw)]))))
  .catch((e) => console.warn("Could not load notifications", e));

function markRead(ids: string[]) {
  update(Array.from(new Set([...readIds, ...ids])));
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(readIds)).catch((e) =>
    console.warn("Could not save notifications", e),
  );
}

function useNotifications() {
  const read = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => readIds,
  );
  const unread = NOTIFICATIONS.filter((n) => !read.includes(n.id)).length;
  return { read, unread };
}

/* ---------- Conference pages ---------- */

type PageName = "Notifications" | "Agenda" | "Speakers" | "Sponsors" | "Venue";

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
function DrawerPage({ page, onBack }: { page: PageName; onBack: () => void }) {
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

/* ---------- Side menu ---------- */

type IconName = React.ComponentProps<typeof Ionicons>["name"];

type MenuItem = { label: string; icon: IconName; route?: string; page?: PageName };

// `route` values must match the tab names in MainTabs
const GROUPS: { title: string; items: MenuItem[] }[] = [
  {
    title: "Menu",
    items: [
      { label: "Home", icon: "home-outline", route: "Home" },
      { label: "Search", icon: "search-outline", route: "Search" },
      { label: "Events", icon: "ticket-outline", route: "Events" },
      { label: "Profile", icon: "person-outline", route: "Profile" },
      { label: "Notifications", icon: "notifications-outline", page: "Notifications" },
    ],
  },
  {
    title: "Conference",
    items: [
      { label: "Agenda", icon: "calendar-outline", page: "Agenda" },
      { label: "Speakers", icon: "mic-outline", page: "Speakers" },
      { label: "Sponsors", icon: "ribbon-outline", page: "Sponsors" },
      { label: "Venue", icon: "location-outline", page: "Venue" },
    ],
  },
];

function getInitials(name?: string) {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (first + last).toUpperCase() || "?";
}

type DrawerProps = {
  visible: boolean;
  onClose: () => void;
  /** Open straight on a page (used by the header bell) instead of the menu. */
  initialPage?: PageName | null;
};

function AppDrawer({ visible, onClose, initialPage = null }: DrawerProps) {
  const { unread } = useNotifications();
  const [page, setPage] = useState<PageName | null>(null);
  const { user, signOut } = useAuth();
  const navigation = useNavigation<any>();
  const currentRoute = useNavigationState((state) => state.routes[state.index]?.name);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const panelWidth = Math.min(width * 0.82, 320);

  const progress = useRef(new Animated.Value(0)).current; // 0 closed, 1 open
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const animate = (toValue: number, onEnd?: () => void) =>
    Animated.timing(progress, {
      toValue,
      duration: toValue ? 280 : 220,
      easing: toValue ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) onEnd?.();
    });

  useEffect(() => {
    if (!visible) return;
    setConfirming(false);
    setBusy(false);
    setError("");
    setPage(initialPage);
    progress.setValue(0);
    if (!initialPage) animate(1);
  }, [visible, initialPage]);

  const leavePage = () => {
    setPage(null);
    // Opened from the bell: there is no menu to go back to
    if (initialPage) onClose();
  };

  // Slide out first, then unmount
  const close = (after?: () => void) =>
    animate(0, () => {
      onClose();
      after?.();
    });

  // The swipe responder is created once, so it reads through a ref
  const swipe = useRef({ width: panelWidth, close });
  swipe.current = { width: panelWidth, close };

  // Swipe left on the panel to close
  const responder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, { dx, dy }) => dx < -10 && Math.abs(dx) > Math.abs(dy),
      onPanResponderMove: (_, { dx }) => {
        progress.setValue(1 + Math.min(dx, 0) / swipe.current.width);
      },
      onPanResponderRelease: (_, { dx, vx }) => {
        if (dx < -swipe.current.width * 0.35 || vx < -0.6) swipe.current.close();
        else animate(1);
      },
      onPanResponderTerminate: () => animate(1),
    }),
  ).current;

  const goTo = (route: string) => close(() => navigation.navigate(route));

  const cancelSignOut = () => {
    if (busy) return;
    setConfirming(false);
    setError("");
  };

  const confirmSignOut = async () => {
    setBusy(true);
    setError("");
    try {
      // On success the whole navigator is replaced by the login screen
      await signOut();
    } catch {
      setError("Couldn't sign out. Please try again.");
      setBusy(false);
    }
  };

  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [-panelWidth, 0] });
  const fill = StyleSheet.absoluteFill;

  return (
    <Modal
      transparent
      statusBarTranslucent
      visible={visible}
      animationType="none"
      onRequestClose={() => {
        if (confirming) cancelSignOut();
        else if (page) leavePage();
        else close();
      }}
    >
      {/* Dimmed page: tap to close */}
      <Animated.View style={[fill, { opacity: progress }]}>
        <Pressable style={[fill, { backgroundColor: "rgba(0,0,0,0.65)" }]} onPress={() => close()} accessibilityLabel="Close menu" />
      </Animated.View>

      <Animated.View
        {...responder.panHandlers}
        accessibilityViewIsModal
        style={{
          width: panelWidth,
          flex: 1,
          backgroundColor: "#0D0A14",
          paddingBottom: Math.max(insets.bottom, 16),
          borderTopRightRadius: 28,
          borderBottomRightRadius: 28,
          borderRightWidth: 1,
          borderColor: "rgba(185,116,255,0.25)",
          overflow: "hidden",
          transform: [{ translateX }],
        }}
      >
        {/* Profile */}
        <LinearGradient colors={["#3B1A6B", "#0D0A14"]} style={{ paddingTop: insets.top + 16 }}>
          <View className="px-5 pb-4">
            <View className="flex-row items-start justify-between">
              <View className="h-16 w-16 items-center justify-center rounded-full border-2 border-[#B974FF] bg-[#1A1524]">
                <Text style={BOLD} className="text-xl text-[#B974FF]">
                  {getInitials(user?.name)}
                </Text>
              </View>
              <Pressable
                onPress={() => close()}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Close menu"
                className="h-9 w-9 items-center justify-center rounded-full bg-white/10"
              >
                <Ionicons name="close" size={20} color="#FFFFFF" />
              </Pressable>
            </View>
            <Text style={BOLD} numberOfLines={1} className="mt-3 text-lg text-white">
              {user?.name ?? "Guest"}
            </Text>
            {user?.email ? (
              <Text style={MEDIUM} numberOfLines={1} className="text-xs text-white/60">
                {user.email}
              </Text>
            ) : null}
          </View>
        </LinearGradient>

        {/* Menu */}
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 12 }}>
          {GROUPS.map((group, groupIndex) => (
            <View key={group.title} className="mt-3">
              <Text style={MEDIUM} className="mb-1 px-3 text-xs text-white/40">
                {group.title}
              </Text>
              {group.items.map((item, itemIndex) => {
                const active = item.route === currentRoute;
                // Each row slides in slightly after the one above it
                const order = groupIndex * GROUPS[0].items.length + itemIndex;
                const start = 0.2 + order * 0.05;
                const range = { inputRange: [0, start, 1], extrapolate: "clamp" as const };

                return (
                  <Animated.View
                    key={item.label}
                    style={{
                      opacity: progress.interpolate({ ...range, outputRange: [0, 0, 1] }),
                      transform: [{ translateX: progress.interpolate({ ...range, outputRange: [-24, -24, 0] }) }],
                    }}
                  >
                    <Pressable
                      onPress={() => (item.page ? setPage(item.page) : goTo(item.route!))}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      className={`h-12 flex-row items-center rounded-2xl px-3 active:bg-white/5 ${
                        active ? "bg-[#241640]" : ""
                      }`}
                    >
                      <View
                        className={`h-9 w-9 items-center justify-center rounded-xl ${
                          active ? "bg-[#B974FF]" : "bg-[#1A1524]"
                        }`}
                      >
                        <Ionicons name={item.icon} size={18} color={active ? "#1A0B2E" : ACCENT} />
                      </View>
                      <Text style={active ? BOLD : MEDIUM} className="ml-3 flex-1 text-sm text-white">
                        {item.label}
                      </Text>
                      {item.page === "Notifications" && unread > 0 ? (
                        <View className="min-w-[22px] items-center rounded-full bg-[#B974FF] px-1.5">
                          <Text style={BOLD} className="text-xs text-[#1A0B2E]">
                            {unread}
                          </Text>
                        </View>
                      ) : item.page ? (
                        <Ionicons name="chevron-forward" size={16} color="#6B7280" />
                      ) : null}
                    </Pressable>
                  </Animated.View>
                );
              })}
            </View>
          ))}
        </ScrollView>

        {/* Log out */}
        <View className="border-t border-white/10 px-4 pt-3">
          <Pressable
            onPress={() => setConfirming(true)}
            accessibilityRole="button"
            className="h-12 flex-row items-center justify-center rounded-2xl bg-red-500/10 active:opacity-70"
          >
            <Ionicons name="log-out-outline" size={20} color={DANGER} />
            <Text style={BOLD} className="ml-2 text-sm text-[#F87171]">
              Log Out
            </Text>
          </Pressable>
        </View>
      </Animated.View>

      {page ? <DrawerPage page={page} onBack={leavePage} /> : null}

      {/* Confirmation. Drawn inside this Modal because stacked modals misbehave on iOS */}
      {confirming ? (
        <View style={fill} className="items-center justify-center px-8">
          <Pressable style={fill} className="bg-black/70" onPress={cancelSignOut} accessibilityLabel="Cancel" />
          <View accessibilityViewIsModal className="w-full max-w-[360px] rounded-3xl border border-white/10 bg-[#1A1524] p-5">
            <Text style={BOLD} className="text-lg text-white">
              Log out?
            </Text>
            <Text style={MEDIUM} className="mt-1 text-sm leading-6 text-white/60">
              You'll need to sign in again to continue.
            </Text>
            {error ? (
              <Text style={MEDIUM} className="mt-2 text-sm text-[#F87171]">
                {error}
              </Text>
            ) : null}
            <View className="mt-5 flex-row gap-3">
              <Pressable
                onPress={cancelSignOut}
                disabled={busy}
                accessibilityRole="button"
                className="h-12 flex-1 items-center justify-center rounded-full border border-white/15 active:opacity-70"
              >
                <Text style={BOLD} className="text-sm text-white">
                  Cancel
                </Text>
              </Pressable>
              <Pressable
                onPress={confirmSignOut}
                disabled={busy}
                accessibilityRole="button"
                className="h-12 flex-1 items-center justify-center rounded-full bg-[#DC2626] active:opacity-70"
              >
                {busy ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={BOLD} className="text-sm text-white">
                    Log Out
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      ) : null}
    </Modal>
  );
}

/* ---------- Header ---------- */

const APP_NAME = "CXO"; // change to your app name

export default function AppHeader() {
  const insets = useSafeAreaInsets();
  const { unread } = useNotifications();
  const [open, setOpen] = useState<"menu" | "notifications" | null>(null);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.row}>
        <Pressable
          onPress={() => setOpen("menu")}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Open menu"
        >
          <Ionicons name="menu" size={28} color="#FFFFFF" />
        </Pressable>

        <View style={styles.brand}>
          <Ionicons name="ticket" size={26} color={ACCENT} />
          <Text style={styles.title} numberOfLines={1}>
            {APP_NAME}
          </Text>
        </View>

        <Pressable
          onPress={() => setOpen("notifications")}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={unread ? `Notifications, ${unread} unread` : "Notifications"}
        >
          <Ionicons name="notifications-outline" size={24} color="#FFFFFF" />
          {unread > 0 && <View style={styles.badge} />}
        </Pressable>
      </View>

      <AppDrawer
        visible={open !== null}
        initialPage={open === "notifications" ? "Notifications" : null}
        onClose={() => setOpen(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#0D0A14",
  },
  row: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  brand: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    marginLeft: 18,
  },
  title: {
    marginLeft: 8,
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: 1,
    color: "#FFFFFF",
  },
  badge: {
    position: "absolute",
    top: 0,
    right: 1,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: ACCENT,
  },
});