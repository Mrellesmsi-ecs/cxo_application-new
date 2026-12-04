// Header, side menu, notifications and conference pages, all in one file.
// Save as src/components/layout/AppHeader.tsx
import React, {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useContext,
} from "react";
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
  Switch,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import {
  NavigationContainerRefContext,
  useNavigation,
} from "@react-navigation/native";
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

/* ---------- Notification data ---------- */

type Category = "sessions" | "updates" | "networking";
type AppNotification = {
  id: string;
  title: string;
  message: string;
  date: string;
  category: Category;
};

// SAMPLE DATA: replace with notifications from your backend. Use [] to see the empty state.
const NOTIFICATIONS: AppNotification[] = [
  {
    id: "n1",
    category: "updates",
    title: "Welcome to the conference",
    message: "Browse the agenda and save the sessions you want to attend.",
    date: "Nov 29, 2026",
  },
  {
    id: "n2",
    category: "sessions",
    title: "Opening Keynote",
    message: "The opening keynote will be held in the Main Hall.",
    date: "Nov 28, 2026",
  },
  {
    id: "n3",
    category: "networking",
    title: "Networking Night",
    message: "Join the other delegates at the Beachfront.",
    date: "Nov 27, 2026",
  },
];

const CATEGORIES: { id: Category; label: string; hint: string }[] = [
  { id: "sessions", label: "Session reminders", hint: "Talks and keynotes" },
  { id: "updates", label: "Event updates", hint: "News from the organizers" },
  { id: "networking", label: "Networking", hint: "Meetups and socials" },
];

type NotificationState = {
  read: string[];
  deleted: string[];
  muted: Category[];
  tipSeen: boolean;
};

const STORAGE_KEY = "notifications.state.v2";
let store: NotificationState = {
  read: [],
  deleted: [],
  muted: [],
  tipSeen: false,
};
const listeners = new Set<() => void>();

function setStore(patch: Partial<NotificationState>, persist = true) {
  store = { ...store, ...patch };
  listeners.forEach((listener) => listener());
  if (persist) {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(store)).catch((e) =>
      console.warn("Could not save notifications", e),
    );
  }
}

AsyncStorage.getItem(STORAGE_KEY)
  .then((raw) => raw && setStore(JSON.parse(raw), false))
  .catch((e) => console.warn("Could not load notifications", e));

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const without = <T,>(list: T[], value: T) => list.filter((v) => v !== value);
const markRead = (ids: string[]) =>
  setStore({ read: Array.from(new Set([...store.read, ...ids])) });
const removeNotification = (id: string) =>
  setStore({ deleted: [...without(store.deleted, id), id] });
const restoreNotification = (id: string) =>
  setStore({ deleted: without(store.deleted, id) });
const setMuted = (id: Category, muted: boolean) =>
  setStore({
    muted: muted ? [...without(store.muted, id), id] : without(store.muted, id),
  });

function useNotifications() {
  const state = useSyncExternalStore(subscribe, () => store);
  const items = NOTIFICATIONS.filter(
    (n) => !state.deleted.includes(n.id) && !state.muted.includes(n.category),
  );
  const history = NOTIFICATIONS.filter((n) => state.deleted.includes(n.id));
  const unread = items.filter((n) => !state.read.includes(n.id)).length;
  return { ...state, items, history, unread };
}

/* ---------- Conference pages ---------- */

type PageName =
  | "Notifications"
  | "Agenda"
  | "Speakers"
  | "Sponsors"
  | "Venue"
  | "Attendance"
  | "Agenda Builder"
  | "Exhibit Booth";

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

function Card({
  icon,
  image,
  title,
  subtitle,
  meta,
  highlight,
  onPress,
}: CardProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      className={`flex-row items-center rounded-2xl border p-3 active:opacity-70 ${
        highlight
          ? "border-[#B974FF] bg-[#241640]"
          : "border-white/10 bg-[#1A1524]"
      }`}
    >
      {image ? (
        <Image
          source={image}
          style={{ width: 48, height: 48, borderRadius: 24 }}
        />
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

function PageContent({ page }: { page: Exclude<PageName, "Notifications"> }) {
  switch (page) {
    case "Agenda":
      return (
        <>
          {SESSIONS.map((s) => (
            <Card
              key={s.id}
              icon={s.icon}
              title={s.title}
              subtitle={s.subtitle}
              meta={`${formatStart(s)} · ${s.place}`}
            />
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
            <Card
              key={s.name}
              icon="ribbon-outline"
              title={s.name}
              subtitle={`${s.tier} sponsor`}
            />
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
            Linking.openURL(
              `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(VENUE)}`,
            ).catch((e) => console.warn("Could not open maps", e))
          }
        />
      );
    case "Attendance":
      return (
        <Card
          icon="checkbox-outline"
          title="My Attendance"
          subtitle="Scan your QR code to time in or out."
        />
      );
    case "Agenda Builder":
      return (
        <Card
          icon="construct-outline"
          title="Build Your Agenda"
          subtitle="Pick the sessions you want to attend."
        />
      );
    case "Exhibit Booth":
      return (
        <Card
          icon="storefront-outline"
          title="Exhibit Booth"
          subtitle="Scan booths to collect points and visit sponsors."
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
    Animated.timing(x, {
      toValue: 0,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [x]);

  const back = () =>
    Animated.timing(x, {
      toValue: width,
      duration: 200,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) onBack();
    });

  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: "#0D0A14",
          paddingTop: insets.top,
          transform: [{ translateX: x }],
        },
      ]}
    >
      {page === "Notifications" ? (
        <NotificationsScreen onBack={back} />
      ) : (
        <>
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
            <Text
              accessibilityRole="header"
              style={BOLD}
              className="ml-3 text-lg text-white"
            >
              {page}
            </Text>
          </View>
          <ScrollView
            contentContainerStyle={{
              padding: 16,
              paddingBottom: insets.bottom + 24,
              gap: 12,
            }}
          >
            <PageContent page={page} />
          </ScrollView>
        </>
      )}
    </Animated.View>
  );
}

/* ---------- Notifications screen ---------- */

const DELETE_WIDTH = 80;
// Lets the Android back button step out of Settings or History first
let handlePageBack: (() => boolean) | null = null;

type RowProps = {
  item: AppNotification;
  unread: boolean;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onPress: () => void;
  onDelete: () => void;
};

// Swipe left to reveal the bin; swipe most of the way to delete at once
function NotificationRow(props: RowProps) {
  const { item, unread, isOpen } = props;
  const x = useRef(new Animated.Value(0)).current;
  const start = useRef(0);
  const width = useRef(0);
  const swiped = useRef(false); // a drag must not also count as a tap
  // The responder is created once, so it reads the latest props through a ref
  const latest = useRef(props);
  latest.current = props;

  const slideTo = (toValue: number) =>
    Animated.spring(x, {
      toValue,
      bounciness: 0,
      speed: 18,
      useNativeDriver: true,
    }).start();

  const remove = () =>
    Animated.timing(x, {
      toValue: -width.current,
      duration: 180,
      useNativeDriver: true,
    }).start(() => latest.current.onDelete());

  useEffect(() => {
    if (!isOpen) slideTo(0);
  }, [isOpen]);

  const settle = (position: number, velocity: number) => {
    if (position < -width.current * 0.55) return remove();
    const open =
      velocity < -0.4 || (velocity <= 0.4 && position < -DELETE_WIDTH / 2);
    slideTo(open ? -DELETE_WIDTH : 0);
    latest.current.onOpenChange(open);
  };

  const responder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, { dx, dy }) =>
        Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.5,
      onPanResponderGrant: () => {
        swiped.current = true;
        start.current = latest.current.isOpen ? -DELETE_WIDTH : 0;
      },
      onPanResponderMove: (_, { dx }) =>
        x.setValue(Math.min(0, start.current + dx)),
      onPanResponderRelease: (_, { dx, vx }) =>
        settle(Math.min(0, start.current + dx), vx),
      onPanResponderTerminate: () =>
        slideTo(latest.current.isOpen ? -DELETE_WIDTH : 0),
      // Keep the swipe even if the list wants to scroll
      onPanResponderTerminationRequest: () => false,
    }),
  ).current;

  return (
    <View
      style={n.row}
      onLayout={(e) => (width.current = e.nativeEvent.layout.width)}
    >
      <Animated.View
        style={[
          n.behind,
          {
            opacity: x.interpolate({
              inputRange: [-8, 0],
              outputRange: [1, 0],
              extrapolate: "clamp",
            }),
          },
        ]}
      >
        <Pressable
          onPress={remove}
          style={n.bin}
          accessibilityRole="button"
          accessibilityLabel={`Delete ${item.title}`}
        >
          <Ionicons name="trash-outline" size={24} color="#FFFFFF" />
        </Pressable>
      </Animated.View>

      <Animated.View
        {...responder.panHandlers}
        style={{ transform: [{ translateX: x }] }}
      >
        <Pressable
          onPressIn={() => (swiped.current = false)}
          onPress={() => {
            if (swiped.current) return;
            if (isOpen) props.onOpenChange(false);
            else props.onPress();
          }}
          style={n.card}
          accessibilityRole="button"
          accessibilityLabel={`${unread ? "Unread. " : ""}${item.title}. ${item.message}`}
          accessibilityActions={[{ name: "delete", label: "Delete" }]}
          onAccessibilityAction={(e) =>
            e.nativeEvent.actionName === "delete" && remove()
          }
        >
          <View style={n.avatar}>
            <Text style={n.avatarText}>C.</Text>
          </View>
          <View style={n.body}>
            <View style={n.titleLine}>
              <Text style={n.title} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={n.date}>{item.date}</Text>
              <View style={[n.dot, !unread && n.dotRead]} />
            </View>
            <Text style={n.message}>{item.message}</Text>
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

function HistoryLink({ onPress }: { onPress: () => void }) {
  return (
    <View style={n.footer}>
      <Text style={n.footerText}>Missing notifications?</Text>
      <Pressable onPress={onPress} hitSlop={10} accessibilityRole="link">
        <Text style={n.link}>Go to historical notifications.</Text>
      </Pressable>
    </View>
  );
}

// Original artwork built from icons: an inbox inside two soft rings
function EmptyArt() {
  return (
    <View style={n.ringOuter}>
      <View style={n.ringInner}>
        <Ionicons name="mail-open-outline" size={52} color={ACCENT} />
      </View>
      <View style={n.check}>
        <Ionicons name="checkmark" size={20} color="#1A0B2E" />
      </View>
    </View>
  );
}

function NotificationsScreen({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const { items, history, read, unread, muted, tipSeen } = useNotifications();
  const [view, setView] = useState<"list" | "settings" | "history">("list");
  const [openId, setOpenId] = useState<string | null>(null);
  const [undoId, setUndoId] = useState<string | null>(null);

  useEffect(() => {
    handlePageBack = () => {
      if (view === "list") return false;
      setView("list");
      return true;
    };
    return () => {
      handlePageBack = null;
    };
  }, [view]);

  useEffect(() => {
    if (!undoId) return;
    const timer = setTimeout(() => setUndoId(null), 4000);
    return () => clearTimeout(timer);
  }, [undoId]);

  const openSettings = () => {
    setStore({ tipSeen: true });
    setView("settings");
  };

  const heading =
    view === "list"
      ? "Notifications"
      : view === "settings"
        ? "Settings"
        : "History";

  return (
    <View style={n.screen}>
      <View style={n.header}>
        <Pressable
          onPress={() => (view === "list" ? onBack() : setView("list"))}
          style={n.headerButton}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-undo-outline" size={24} color="#FFFFFF" />
        </Pressable>
        <Text style={n.heading} accessibilityRole="header">
          {heading}
        </Text>
        {view === "list" ? (
          <Pressable
            onPress={openSettings}
            style={n.headerButton}
            accessibilityRole="button"
            accessibilityLabel="Notification settings"
          >
            <Ionicons name="settings-outline" size={24} color="#FFFFFF" />
          </Pressable>
        ) : (
          <View style={n.headerButton} />
        )}
      </View>

      {view === "list" && !tipSeen ? (
        <Pressable
          onPress={() => setStore({ tipSeen: true })}
          style={n.tip}
          accessibilityHint="Dismisses this tip"
        >
          <View style={n.tipArrow} />
          <Text style={n.tipText}>Customize your notifications!</Text>
        </Pressable>
      ) : null}

      <ScrollView
        contentContainerStyle={[
          n.content,
          { paddingBottom: insets.bottom + 96 },
        ]}
      >
        {view === "list" && items.length === 0 ? (
          <View style={n.empty}>
            <EmptyArt />
            <Text style={n.emptyTitle}>No notifications yet</Text>
            <Text style={n.emptyText}>
              Your notifications will appear here once you've received them.
            </Text>
            <HistoryLink onPress={() => setView("history")} />
          </View>
        ) : null}

        {view === "list" && items.length > 0 ? (
          <>
            <View style={n.sectionLine}>
              <Text style={n.section}>Previously</Text>
              {unread > 0 ? (
                <Pressable
                  onPress={() => markRead(items.map((i) => i.id))}
                  hitSlop={10}
                  accessibilityRole="button"
                >
                  <Text style={n.link}>Mark all as read</Text>
                </Pressable>
              ) : null}
            </View>
            {items.map((item) => (
              <NotificationRow
                key={item.id}
                item={item}
                unread={!read.includes(item.id)}
                isOpen={openId === item.id}
                onOpenChange={(open) =>
                  setOpenId((current) =>
                    open ? item.id : current === item.id ? null : current,
                  )
                }
                onPress={() => markRead([item.id])}
                onDelete={() => {
                  removeNotification(item.id);
                  setUndoId(item.id);
                  setOpenId(null);
                }}
              />
            ))}
            <HistoryLink onPress={() => setView("history")} />
          </>
        ) : null}

        {view === "settings"
          ? CATEGORIES.map((category) => (
              <View key={category.id} style={[n.card, n.setting]}>
                <View style={n.body}>
                  <Text style={n.title}>{category.label}</Text>
                  <Text style={n.message}>{category.hint}</Text>
                </View>
                <Switch
                  value={!muted.includes(category.id)}
                  onValueChange={(on) => setMuted(category.id, !on)}
                  trackColor={{ false: "#3A3346", true: ACCENT }}
                  thumbColor="#FFFFFF"
                  ios_backgroundColor="#3A3346"
                  accessibilityLabel={category.label}
                />
              </View>
            ))
          : null}

        {view === "history" && history.length === 0 ? (
          <Text style={[n.emptyText, n.historyEmpty]}>
            Deleted notifications will appear here.
          </Text>
        ) : null}

        {view === "history"
          ? history.map((item) => (
              <View key={item.id} style={[n.card, n.setting]}>
                <View style={n.body}>
                  <Text style={n.title}>{item.title}</Text>
                  <Text style={n.message}>{item.date}</Text>
                </View>
                <Pressable
                  onPress={() => restoreNotification(item.id)}
                  hitSlop={10}
                  accessibilityRole="button"
                >
                  <Text style={n.link}>Restore</Text>
                </Pressable>
              </View>
            ))
          : null}
      </ScrollView>

      {undoId && view === "list" ? (
        <View
          style={[n.snackbar, { bottom: insets.bottom + 16 }]}
          accessibilityLiveRegion="polite"
        >
          <Text style={n.snackbarText}>Notification deleted</Text>
          <Pressable
            onPress={() => {
              restoreNotification(undoId);
              setUndoId(null);
            }}
            hitSlop={12}
            accessibilityRole="button"
          >
            <Text style={n.undo}>Undo</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const n = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
  },
  headerButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  heading: {
    ...BOLD,
    flex: 1,
    textAlign: "center",
    fontSize: 18,
    color: "#FFFFFF",
  },
  tip: {
    alignSelf: "flex-end",
    marginRight: 16,
    marginBottom: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: ACCENT,
  },
  tipArrow: {
    position: "absolute",
    top: -4,
    right: 10,
    width: 12,
    height: 12,
    backgroundColor: ACCENT,
    transform: [{ rotate: "45deg" }],
  },
  tipText: { ...MEDIUM, fontSize: 13, color: "#1A0B2E" },
  content: { flexGrow: 1, paddingHorizontal: 16, paddingTop: 8, gap: 10 },
  sectionLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  section: { ...MEDIUM, fontSize: 14, color: "rgba(255,255,255,0.7)" },
  row: { borderRadius: 16, overflow: "hidden" },
  behind: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "#DC2626",
    alignItems: "flex-end",
  },
  bin: {
    width: DELETE_WIDTH,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    flexDirection: "row",
    padding: 14,
    borderRadius: 16,
    backgroundColor: "#1A1524",
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ACCENT,
  },
  avatarText: { ...BOLD, fontSize: 16, color: "#1A0B2E" },
  body: { flex: 1, marginLeft: 12 },
  titleLine: { flexDirection: "row", alignItems: "center" },
  title: {
    ...BOLD,
    flexShrink: 1,
    flexGrow: 1,
    fontSize: 13,
    color: "#FFFFFF",
  },
  date: {
    ...MEDIUM,
    marginLeft: 8,
    fontSize: 11,
    color: "rgba(255,255,255,0.5)",
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginLeft: 8,
    backgroundColor: ACCENT,
  },
  dotRead: { backgroundColor: "transparent" },
  message: {
    ...MEDIUM,
    marginTop: 4,
    fontSize: 12,
    lineHeight: 18,
    color: "rgba(255,255,255,0.65)",
  },
  setting: { alignItems: "center", paddingLeft: 2 },
  footer: { alignItems: "center", marginTop: 20 },
  footerText: {
    ...MEDIUM,
    fontSize: 13,
    color: "rgba(255,255,255,0.7)",
    marginBottom: 4,
  },
  link: { ...MEDIUM, fontSize: 13, color: ACCENT },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  ringOuter: {
    width: 148,
    height: 148,
    borderRadius: 74,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(185,116,255,0.08)",
  },
  ringInner: {
    width: 108,
    height: 108,
    borderRadius: 54,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#241640",
  },
  check: {
    position: "absolute",
    top: 20,
    right: 18,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ACCENT,
  },
  emptyTitle: {
    ...BOLD,
    marginTop: 24,
    fontSize: 21,
    color: "#FFFFFF",
    textAlign: "center",
  },
  emptyText: {
    ...MEDIUM,
    marginTop: 8,
    fontSize: 13,
    lineHeight: 20,
    color: "rgba(255,255,255,0.65)",
    textAlign: "center",
  },
  historyEmpty: { marginTop: 40 },
  snackbar: {
    position: "absolute",
    left: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderRadius: 14,
    backgroundColor: "#3B1A6B",
  },
  snackbarText: { ...MEDIUM, fontSize: 13, color: "#FFFFFF" },
  undo: { ...BOLD, fontSize: 13, color: "#D9B3FF" },
});

/* ---------- Side menu ---------- */

type IconName = React.ComponentProps<typeof Ionicons>["name"];

type MenuItem = {
  label: string;
  icon: IconName;
  route?: string;
  page?: PageName;
};

// `route` values must match the tab names in MainTabs
const GROUPS: { title: string; items: MenuItem[] }[] = [
  {
    title: "Menu",
    items: [
      { label: "Home", icon: "home-outline", route: "Home" },
      { label: "Search", icon: "search-outline", route: "Search" },
      { label: "Events", icon: "ticket-outline", route: "Events" },
      { label: "Profile", icon: "person-outline", route: "Profile" },
      {
        label: "Notifications",
        icon: "notifications-outline",
        page: "Notifications",
      },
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

// The new "Attendances" dropdown items
const ATTENDANCE_ITEMS: MenuItem[] = [
  { label: "Attendance", icon: "checkbox-outline", page: "Attendance" },
  {
    label: "Agenda Builder",
    icon: "construct-outline",
    page: "Agenda Builder",
  },
  { label: "Exhibit Booth", icon: "storefront-outline", page: "Exhibit Booth" },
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

  // 🚨 FIX: Use NavigationContainerRefContext to safely get the route from outside the navigator
  const rootNavigation = useContext(NavigationContainerRefContext);
  const currentRoute = rootNavigation?.getCurrentRoute()?.name;

  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const panelWidth = Math.min(width * 0.82, 320);

  // Dropdown state for Attendances
  const [isAttendanceOpen, setIsAttendanceOpen] = useState(false);
  const attendanceHeight = useRef(new Animated.Value(0)).current;
  const attendanceChevron = useRef(new Animated.Value(0)).current;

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

    // Auto-expand attendances if we are opening a page inside it
    const isAttendancePage =
      initialPage &&
      ["Attendance", "Agenda Builder", "Exhibit Booth"].includes(initialPage);
    setIsAttendanceOpen(!!isAttendancePage);
    attendanceHeight.setValue(isAttendancePage ? 168 : 0);
    attendanceChevron.setValue(isAttendancePage ? 1 : 0);

    if (!initialPage) animate(1);
  }, [visible, initialPage]);

  const toggleAttendance = () => {
    const toValue = isAttendanceOpen ? 0 : 1;
    setIsAttendanceOpen(!isAttendanceOpen);

    Animated.parallel([
      Animated.timing(attendanceHeight, {
        toValue: toValue ? 156 : 0, // Height of 3 items
        duration: 250,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(attendanceChevron, {
        toValue,
        duration: 250,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  };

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
      onMoveShouldSetPanResponder: (_, { dx, dy }) =>
        dx < -10 && Math.abs(dx) > Math.abs(dy),
      onPanResponderMove: (_, { dx }) => {
        progress.setValue(1 + Math.min(dx, 0) / swipe.current.width);
      },
      onPanResponderRelease: (_, { dx, vx }) => {
        if (dx < -swipe.current.width * 0.35 || vx < -0.6)
          swipe.current.close();
        else animate(1);
      },
      onPanResponderTerminate: () => animate(1),
    }),
  ).current;

  // 🚨 FIX: Use rootNavigation here as well
  const goTo = (route: string) =>
    close(() => rootNavigation?.navigate(route as never));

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

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-panelWidth, 0],
  });
  const fill = StyleSheet.absoluteFill;

  const rotateChevron = attendanceChevron.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "180deg"],
  });

  return (
    <Modal
      transparent
      statusBarTranslucent
      visible={visible}
      animationType="none"
      onRequestClose={() => {
        if (confirming) cancelSignOut();
        else if (page) {
          if (!handlePageBack?.()) leavePage();
        } else close();
      }}
    >
      {/* Dimmed page: tap to close */}
      <Animated.View style={[fill, { opacity: progress }]}>
        <Pressable
          style={[fill, { backgroundColor: "rgba(0,0,0,0.65)" }]}
          onPress={() => close()}
          accessibilityLabel="Close menu"
        />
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
        <LinearGradient
          colors={["#3B1A6B", "#0D0A14"]}
          style={{ paddingTop: insets.top + 16 }}
        >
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
            <Text
              style={BOLD}
              numberOfLines={1}
              className="mt-3 text-lg text-white"
            >
              {user?.name ?? "Guest"}
            </Text>
            {user?.email ? (
              <Text
                style={MEDIUM}
                numberOfLines={1}
                className="text-xs text-white/60"
              >
                {user.email}
              </Text>
            ) : null}
          </View>
        </LinearGradient>

        {/* Menu */}
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 12 }}
        >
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
                const range = {
                  inputRange: [0, start, 1],
                  extrapolate: "clamp" as const,
                };

                return (
                  <Animated.View
                    key={item.label}
                    style={{
                      opacity: progress.interpolate({
                        ...range,
                        outputRange: [0, 0, 1],
                      }),
                      transform: [
                        {
                          translateX: progress.interpolate({
                            ...range,
                            outputRange: [-24, -24, 0],
                          }),
                        },
                      ],
                    }}
                  >
                    <Pressable
                      onPress={() =>
                        item.page ? setPage(item.page) : goTo(item.route!)
                      }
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
                        <Ionicons
                          name={item.icon}
                          size={18}
                          color={active ? "#1A0B2E" : ACCENT}
                        />
                      </View>
                      <Text
                        style={active ? BOLD : MEDIUM}
                        className="ml-3 flex-1 text-sm text-white"
                      >
                        {item.label}
                      </Text>
                      {item.page === "Notifications" && unread > 0 ? (
                        <View className="min-w-[22px] items-center rounded-full bg-[#B974FF] px-1.5">
                          <Text style={BOLD} className="text-xs text-[#1A0B2E]">
                            {unread}
                          </Text>
                        </View>
                      ) : item.page ? (
                        <Ionicons
                          name="chevron-forward"
                          size={16}
                          color="#6B7280"
                        />
                      ) : null}
                    </Pressable>
                  </Animated.View>
                );
              })}
            </View>
          ))}

          {/* --- NEW ATTENDANCES GROUP --- */}
          <View className="mt-3">
            <Pressable
              onPress={toggleAttendance}
              className="h-12 flex-row items-center rounded-2xl px-3 active:bg-white/5"
            >
              <View className="h-9 w-9 items-center justify-center rounded-xl bg-[#1A1524]">
                <Ionicons name="people-outline" size={18} color={ACCENT} />
              </View>
              <Text style={MEDIUM} className="ml-3 flex-1 text-sm text-white">
                Attendances
              </Text>
              <Animated.View style={{ transform: [{ rotate: rotateChevron }] }}>
                <Ionicons name="chevron-down" size={16} color="#6B7280" />
              </Animated.View>
            </Pressable>

            {/* Dropdown Sub-items */}
            <Animated.View
              style={{ height: attendanceHeight, overflow: "hidden" }}
            >
              <View className="ml-6 border-l border-white/10 pl-3 pt-1">
                {ATTENDANCE_ITEMS.map((item) => (
                  <Pressable
                    key={item.label}
                    onPress={() => setPage(item.page!)}
                    className="h-11 flex-row items-center rounded-xl px-3 active:bg-white/5"
                  >
                    <Ionicons
                      name={item.icon}
                      size={16}
                      color="rgba(255,255,255,0.7)"
                    />
                    <Text
                      style={MEDIUM}
                      className="ml-3 text-[13px] text-white/90"
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </Animated.View>
          </View>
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
          <Pressable
            style={fill}
            className="bg-black/70"
            onPress={cancelSignOut}
            accessibilityLabel="Cancel"
          />
          <View
            accessibilityViewIsModal
            className="w-full max-w-[360px] rounded-3xl border border-white/10 bg-[#1A1524] p-5"
          >
            <Text style={BOLD} className="text-lg text-white">
              Log out?
            </Text>
            <Text
              style={MEDIUM}
              className="mt-1 text-sm leading-6 text-white/60"
            >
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
          accessibilityLabel={
            unread ? `Notifications, ${unread} unread` : "Notifications"
          }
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
