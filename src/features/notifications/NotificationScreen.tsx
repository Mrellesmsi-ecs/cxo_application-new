import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import ReAnimated, {
  useSharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
  cancelAnimation,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  useNotifications,
  markRead,
  removeNotification,
  restoreNotification,
  setMuted,
  dismissTip,
  AppNotification,
  Category,
} from "./useNotifications";
import { useAttendance } from "@/hooks/useAttendance";
import PullToRefresh from "../../components/layout/PullTabRefresh";
import { openChatRoom } from "@/navigation/navigationRef";

const ACCENT = "#B974FF";
const MEDIUM = { fontFamily: "Poppins_500Medium" };
const BOLD = { fontFamily: "Poppins_700Bold" };
const DELETE_WIDTH = 80;

const CATEGORIES: { id: Category; label: string; hint: string }[] = [
  { id: "sessions", label: "Session reminders", hint: "Talks and keynotes" },
  { id: "updates", label: "Event updates", hint: "News from the organizers" },
  { id: "networking", label: "Networking", hint: "Meetups and socials" },
];

let handlePageBack: (() => boolean) | null = null;

// ---------- Skeleton ----------
// A pulsing placeholder row used while a refresh is in flight.
function SkeletonRow() {
  const pulse = useSharedValue(0.35);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(0.85, { duration: 700, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.35, { duration: 700, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(pulse);
  }, [pulse]);

  const style = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <ReAnimated.View style={[n.card, n.skeletonCard, style]}>
      <View style={n.skeletonAvatar} />
      <View style={n.body}>
        <View style={n.titleLine}>
          <View style={[n.skeletonBar, { flex: 1, maxWidth: 120 }]} />
          <View style={[n.skeletonBar, { width: 32, marginLeft: 8 }]} />
        </View>
        <View style={[n.skeletonBar, { marginTop: 8, width: "80%" }]} />
      </View>
    </ReAnimated.View>
  );
}

// ---------- Row ----------
function NotificationRow(props: {
  item: AppNotification;
  unread: boolean;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onPress: () => void;
  onDelete: () => void;
}) {
  const { item, unread, isOpen } = props;
  const x = useRef(new Animated.Value(0)).current;
  const start = useRef(0);
  const width = useRef(0);
  const swiped = useRef(false);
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
        <Pressable onPress={remove} style={n.bin}>
          <Ionicons name="trash-outline" size={24} color="#FFF" />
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
        >
          <View style={n.avatar}>
            {item.room ? (
              <Ionicons name="chatbubble-ellipses" size={20} color="#1A0B2E" />
            ) : (
              <Text style={n.avatarText}>C.</Text>
            )}
          </View>
          <View style={n.body}>
            <View style={n.titleLine}>
              <Text style={n.title} numberOfLines={item.room ? 2 : 1}>
                {item.title}
              </Text>
              {!item.room && <Text style={n.date}>{item.date}</Text>}
              <View style={[n.dot, !unread && n.dotRead]} />
            </View>
            <Text style={n.message}>{item.message}</Text>
            {item.room && (
              <View style={n.roomLine}>
                <View style={n.roomId}>
                  <Text style={n.roomIdText}>Room ID: {item.room.id}</Text>
                </View>
                {item.room.unread > 0 && (
                  <View style={n.count}>
                    <Text style={n.countText}>
                      {item.room.unread > 5 ? "5+" : item.room.unread}
                    </Text>
                  </View>
                )}
                <Text style={[n.date, n.roomDate]} numberOfLines={1}>
                  {item.date}
                </Text>
              </View>
            )}
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

export function NotificationsScreen({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();

  // Scroll offset is fed to PullToRefresh so it bails out when the list is scrolled.
  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });

  const { items, history, read, unread, muted, tipSeen } = useNotifications();
  const [view, setView] = useState<"list" | "settings" | "history">("list");
  const [openId, setOpenId] = useState<string | null>(null);
  const [undoId, setUndoId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useAttendance();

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

  // Refresh handler: replace the inner `useNotifications` call with your real
  // refetch if it exposes one. Until then this is just a timed placeholder so
  // the skeleton is visible for at least the MIN_SPIN_MS window.
  const onRefresh = async () => {
    setRefreshing(true);
    try {
      // e.g. await fetchNotifications();
      await new Promise((r) => setTimeout(r, 700));
    } finally {
      setRefreshing(false);
    }
  };

  const heading =
    view === "list"
      ? "Notifications"
      : view === "settings"
        ? "Settings"
        : "History";

  const listView = view === "list";
  const showSkeletons = refreshing;

  return (
    <View style={n.screen}>
      {/* Header stays OUTSIDE the pull area so it doesn't translate */}
      <View style={n.header}>
        <Pressable
          onPress={() => (view === "list" ? onBack() : setView("list"))}
          style={n.headerButton}
        >
          <Ionicons name="arrow-undo-outline" size={24} color="#FFF" />
        </Pressable>
        <Text style={n.heading}>{heading}</Text>
        {view === "list" ? (
          <Pressable
            onPress={() => {
              dismissTip();
              setView("settings");
            }}
            style={n.headerButton}
          >
            <Ionicons name="settings-outline" size={24} color="#FFF" />
          </Pressable>
        ) : (
          <View style={n.headerButton} />
        )}
      </View>

      {view === "list" && !tipSeen && (
        <Pressable onPress={dismissTip} style={n.tip}>
          <View style={n.tipArrow} />
          <Text style={n.tipText}>Customize your notifications!</Text>
        </Pressable>
      )}

      {/* PullToRefresh wraps ONLY the ScrollView */}
      <PullToRefresh scrollY={scrollY} enabled={listView} onRefresh={onRefresh}>
        <ReAnimated.ScrollView
          onScroll={scrollHandler}
          scrollEventThrottle={16}
          contentContainerStyle={[
            n.content,
            { paddingBottom: insets.bottom + 96 },
          ]}
        >
          {showSkeletons && listView && (
            <>
              {[0, 1, 2].map((i) => (
                <SkeletonRow key={`s-${i}`} />
              ))}
            </>
          )}

          {!showSkeletons && listView && items.length === 0 && (
            <View style={n.empty}>
              <Text style={n.emptyTitle}>No notifications yet</Text>
              <Text style={n.emptyText}>
                Your notifications will appear here.
              </Text>
              <Pressable onPress={() => setView("history")}>
                <Text style={n.link}>Go to historical notifications.</Text>
              </Pressable>
            </View>
          )}

          {!showSkeletons && listView && items.length > 0 && (
            <>
              <View style={n.sectionLine}>
                <Text style={n.section}>Previously</Text>
                {unread > 0 && (
                  <Pressable onPress={() => markRead(items.map((i) => i.id))}>
                    <Text style={n.link}>Mark all as read</Text>
                  </Pressable>
                )}
              </View>
              {items.map((item) => (
                <NotificationRow
                  key={item.id}
                  item={item}
                  unread={!read.includes(item.id)}
                  isOpen={openId === item.id}
                  onOpenChange={(open) =>
                    setOpenId((curr) =>
                      open ? item.id : curr === item.id ? null : curr,
                    )
                  }
                  onPress={() => {
                    markRead([item.id]);
                    if (!item.room) return;
                    onBack();
                    openChatRoom(item.room);
                  }}
                  onDelete={() => {
                    removeNotification(item.id);
                    setUndoId(item.id);
                    setOpenId(null);
                  }}
                />
              ))}
            </>
          )}

          {view === "settings" &&
            CATEGORIES.map((category) => (
              <View key={category.id} style={[n.card, n.setting]}>
                <View style={n.body}>
                  <Text style={n.title}>{category.label}</Text>
                  <Text style={n.message}>{category.hint}</Text>
                </View>
                <Switch
                  value={!muted.includes(category.id)}
                  onValueChange={(on) => setMuted(category.id, !on)}
                  trackColor={{ false: "#3A3346", true: ACCENT }}
                  thumbColor="#FFF"
                />
              </View>
            ))}

          {view === "history" && history.length === 0 && (
            <Text style={[n.emptyText, n.historyEmpty]}>
              Deleted notifications will appear here.
            </Text>
          )}
          {view === "history" &&
            history.map((item) => (
              <View key={item.id} style={[n.card, n.setting]}>
                <View style={n.body}>
                  <Text style={n.title}>{item.title}</Text>
                  <Text style={n.message}>{item.date}</Text>
                </View>
                <Pressable onPress={() => restoreNotification(item.id)}>
                  <Text style={n.link}>Restore</Text>
                </Pressable>
              </View>
            ))}
        </ReAnimated.ScrollView>
      </PullToRefresh>

      {/* Snackbar stays outside — fixed, absolute, doesn't bounce */}
      {undoId && view === "list" && (
        <View style={[n.snackbar, { bottom: insets.bottom + 16 }]}>
          <Text style={n.snackbarText}>Notification deleted</Text>
          <Pressable
            onPress={() => {
              restoreNotification(undoId);
              setUndoId(null);
            }}
          >
            <Text style={n.undo}>Undo</Text>
          </Pressable>
        </View>
      )}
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
    color: "#FFF",
  },
  tip: {
    alignSelf: "flex-end",
    marginRight: 16,
    marginBottom: 4,
    padding: 10,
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
  title: { ...BOLD, flexShrink: 1, flexGrow: 1, fontSize: 13, color: "#FFF" },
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
  roomLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
  },
  roomId: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 9,
    backgroundColor: "rgba(255,255,255,0.07)",
  },
  roomIdText: { ...MEDIUM, fontSize: 10, color: "rgba(255,255,255,0.7)" },
  count: {
    minWidth: 24,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ACCENT,
  },
  countText: { ...BOLD, fontSize: 10, color: "#1A0B2E" },
  roomDate: { flex: 1, marginLeft: 0, textAlign: "right", fontSize: 10 },
  message: {
    ...MEDIUM,
    marginTop: 4,
    fontSize: 12,
    color: "rgba(255,255,255,0.65)",
  },
  setting: { alignItems: "center", paddingLeft: 2 },
  link: { ...MEDIUM, fontSize: 13, color: ACCENT, marginTop: 10 },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: 40,
  },
  emptyTitle: { ...BOLD, fontSize: 21, color: "#FFF" },
  emptyText: {
    ...MEDIUM,
    marginTop: 8,
    fontSize: 13,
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
  snackbarText: { ...MEDIUM, fontSize: 13, color: "#FFF" },
  undo: { ...BOLD, fontSize: 13, color: "#D9B3FF" },

  // ---- Skeleton styles ----
  skeletonCard: { alignItems: "center" },
  skeletonAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  skeletonBar: {
    height: 10,
    borderRadius: 5,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
});
