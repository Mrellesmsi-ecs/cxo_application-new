import React, { useEffect, useRef, useState, useContext } from "react";
import {
  Animated,
  Easing,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  ActivityIndicator,
} from "react-native";
import { NavigationContainerRefContext } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useAuth } from "../../hooks/useAuth";

import {
  PageName,
  MENU_GROUPS,
  ATTENDANCE_ITEMS,
} from "../../constants/navigation";
import { useNotifications } from "../../features/notifications/useNotifications";
import { NotificationsScreen } from "../../features/notifications/NotificationScreen";
import { AttendanceScreen } from "../../screens/attendance/AttendanceScreen";
import { PageContent } from "../../screens/conference/conferencePages";

const ACCENT = "#B974FF";
const DANGER = "#F87171";
const MEDIUM = { fontFamily: "Poppins_500Medium" };
const BOLD = { fontFamily: "Poppins_700Bold" };

function getInitials(name?: string) {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  return (
    (
      (words[0]?.[0] ?? "") +
      (words.length > 1 ? words[words.length - 1][0] : "")
    ).toUpperCase() || "?"
  );
}

export function AppDrawer({
  visible,
  onClose,
  initialPage = null,
}: {
  visible: boolean;
  onClose: () => void;
  initialPage?: PageName | null;
}) {
  const { unread } = useNotifications();
  const [page, setPage] = useState<PageName | null>(null);
  const { user, signOut } = useAuth();
  const rootNavigation = useContext(NavigationContainerRefContext);
  const currentRoute = rootNavigation?.getCurrentRoute()?.name;

  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const panelWidth = Math.min(width * 0.82, 320);

  const [isAttendanceOpen, setIsAttendanceOpen] = useState(false);
  const attendanceHeight = useRef(new Animated.Value(0)).current;
  const attendanceChevron = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(0)).current;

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
    const isAttendancePage =
      (initialPage &&
        ["Attendance", "Agenda Builder", "Exhibit Booth"].includes(
          initialPage,
        )) ||
      currentRoute === "AgendaBuilder";
    setIsAttendanceOpen(!!isAttendancePage);
    attendanceHeight.setValue(isAttendancePage ? 156 : 0);
    attendanceChevron.setValue(isAttendancePage ? 1 : 0);
    if (!initialPage) animate(1);
  }, [visible, initialPage]);

  const toggleAttendance = () => {
    const toValue = isAttendanceOpen ? 0 : 1;
    setIsAttendanceOpen(!isAttendanceOpen);
    Animated.parallel([
      Animated.timing(attendanceHeight, {
        toValue: toValue ? 156 : 0,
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

  const close = (after?: () => void) =>
    animate(0, () => {
      onClose();
      after?.();
    });
  const leavePage = () => {
    setPage(null);
    if (initialPage) onClose();
  };

  const goTo = (route: string) => {
    close(() => {
      if (!rootNavigation) return;

      if (route === "AgendaBuilder") {
        // Root stack screen
        rootNavigation.navigate("AgendaBuilder" as never);
      } else {
        // Nested tab screen
        // We cast navigate to bypass the strict param types for nested navigators
        (rootNavigation.navigate as any)("MainTabs", { screen: route });
      }
    });
  };
  const responder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, { dx, dy }) =>
        dx < -10 && Math.abs(dx) > Math.abs(dy),
      onPanResponderMove: (_, { dx }) =>
        progress.setValue(1 + Math.min(dx, 0) / panelWidth),
      onPanResponderRelease: (_, { dx, vx }) => {
        if (dx < -panelWidth * 0.35 || vx < -0.6) close();
        else animate(1);
      },
      onPanResponderTerminate: () => animate(1),
    }),
  ).current;

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-panelWidth, 0],
  });
  const rotateChevron = attendanceChevron.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "90deg"],
  });
  const fill = {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  } as const;

  return (
    <Modal
      transparent
      statusBarTranslucent
      visible={visible}
      animationType="none"
      onRequestClose={() => {
        if (confirming) setConfirming(false);
        else if (page) leavePage();
        else close();
      }}
    >
      <Animated.View style={[fill, { opacity: progress }]}>
        <Pressable
          style={[fill, { backgroundColor: "rgba(0,0,0,0.65)" }]}
          onPress={() => close()}
        />
      </Animated.View>

      {/* 🚨 FIX 1: Change `flex: 1` to `height: "100%"` so it always fills the screen height */}
      <Animated.View
        {...responder.panHandlers}
        style={{
          width: panelWidth,
          height: "100%",
          backgroundColor: "#0D0A14",
          borderTopRightRadius: 28,
          borderBottomRightRadius: 28,
          borderRightWidth: 1,
          borderColor: "rgba(185,116,255,0.25)",
          overflow: "hidden",
          transform: [{ translateX }],
        }}
      >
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
                className="h-9 w-9 items-center justify-center rounded-full bg-white/10"
              >
                <Ionicons name="close" size={20} color="#FFF" />
              </Pressable>
            </View>
            <Text
              style={BOLD}
              numberOfLines={1}
              className="mt-3 text-lg text-white"
            >
              {user?.name ?? "Guest"}
            </Text>
            {user?.email && (
              <Text
                style={MEDIUM}
                numberOfLines={1}
                className="text-xs text-white/60"
              >
                {user.email}
              </Text>
            )}
          </View>
        </LinearGradient>

        {/* 🚨 FIX 2: Add `flex: 1` so the scrollview pushes the Log Out button to the bottom */}
        <ScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 24 }}
        >
          {MENU_GROUPS.map((group, groupIndex) => (
            <View key={group.title} className="mt-3">
              <Text style={MEDIUM} className="mb-1 px-3 text-xs text-white/40">
                {group.title}
              </Text>
              {group.items.map((item, itemIndex) => {
                const active = item.route === currentRoute;
                const start =
                  0.2 +
                  (groupIndex * MENU_GROUPS[0].items.length + itemIndex) * 0.05;
                return (
                  <Animated.View
                    key={item.label}
                    style={{
                      opacity: progress.interpolate({
                        inputRange: [0, start, 1],
                        outputRange: [0, 0, 1],
                        extrapolate: "clamp",
                      }),
                      transform: [
                        {
                          translateX: progress.interpolate({
                            inputRange: [0, start, 1],
                            outputRange: [-24, -24, 0],
                            extrapolate: "clamp",
                          }),
                        },
                      ],
                    }}
                  >
                    <Pressable
                      onPress={() =>
                        item.page ? setPage(item.page) : goTo(item.route!)
                      }
                      className={`h-12 flex-row items-center rounded-2xl px-3 active:bg-white/5 ${active ? "bg-[#241640]" : ""}`}
                    >
                      <View
                        className={`h-9 w-9 items-center justify-center rounded-xl ${active ? "bg-[#B974FF]" : "bg-[#1A1524]"}`}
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
                <Ionicons name="chevron-forward" size={16} color="#6B7280" />
              </Animated.View>
            </Pressable>
            <Animated.View
              style={{ height: attendanceHeight, overflow: "hidden" }}
            >
              <View className="ml-6 border-l border-white/10 pl-3 pt-1">
                {ATTENDANCE_ITEMS.map((item) => {
                  const active = !!item.screen && item.screen === currentRoute;
                  return (
                    <Pressable
                      key={item.label}
                      onPress={() => {
                        if (item.screen) goTo(item.screen);
                        else if (item.page) setPage(item.page);
                      }}
                      className={`h-11 flex-row items-center rounded-xl px-3 active:bg-white/5 ${active ? "bg-[#241640]" : ""}`}
                    >
                      <Ionicons
                        name={item.icon}
                        size={16}
                        color={active ? ACCENT : "rgba(255,255,255,0.7)"}
                      />
                      <Text
                        style={active ? BOLD : MEDIUM}
                        className="ml-3 flex-1 text-[13px] text-white/90"
                      >
                        {item.label}
                      </Text>
                      {(item.screen || item.page) && (
                        <Ionicons
                          name="chevron-forward"
                          size={14}
                          color="#6B7280"
                        />
                      )}
                    </Pressable>
                  );
                })}
              </View>
            </Animated.View>
          </View>
        </ScrollView>

        {/* Logout stays fixed at the bottom */}
        <View
          style={{ paddingBottom: Math.max(insets.bottom, 16) }}
          className="border-t border-white/10 px-4 pt-3"
        >
          <Pressable
            onPress={() => setConfirming(true)}
            className="h-12 flex-row items-center justify-center rounded-2xl bg-red-500/10 active:opacity-70"
          >
            <Ionicons name="log-out-outline" size={20} color={DANGER} />
            <Text style={BOLD} className="ml-2 text-sm text-[#F87171]">
              Log Out
            </Text>
          </Pressable>
        </View>
      </Animated.View>

      {/* 🚨 FIX 3: Make the full-screen page overlay absolute and cover everything */}
      {page && (
        <Animated.View
          style={[
            fill,
            { backgroundColor: "#0D0A14", paddingTop: insets.top, zIndex: 50 },
          ]}
        >
          {page === "Notifications" ? (
            <NotificationsScreen onBack={leavePage} />
          ) : page === "Attendance" ? (
            <AttendanceScreen onBack={leavePage} />
          ) : (
            <>
              <View className="h-14 flex-row items-center px-4">
                <Pressable
                  onPress={leavePage}
                  className="h-10 w-10 items-center justify-center rounded-full bg-[#1A1524]"
                >
                  <Ionicons name="chevron-back" size={22} color="#FFF" />
                </Pressable>
                <Text style={BOLD} className="ml-3 text-lg text-white">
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
      )}

      {/* Confirm Sign Out */}
      {confirming && (
        <View
          style={[fill, { zIndex: 60 }]}
          className="items-center justify-center px-8"
        >
          <Pressable
            style={fill}
            className="bg-black/70"
            onPress={() => setConfirming(false)}
          />
          <View className="w-full max-w-[360px] rounded-3xl border border-white/10 bg-[#1A1524] p-5">
            <Text style={BOLD} className="text-lg text-white">
              Log out?
            </Text>
            <Text
              style={MEDIUM}
              className="mt-1 text-sm leading-6 text-white/60"
            >
              You'll need to sign in again to continue.
            </Text>
            {error && (
              <Text style={MEDIUM} className="mt-2 text-sm text-[#F87171]">
                {error}
              </Text>
            )}
            <View className="mt-5 flex-row gap-3">
              <Pressable
                onPress={() => setConfirming(false)}
                disabled={busy}
                className="h-12 flex-1 items-center justify-center rounded-full border border-white/15"
              >
                <Text style={BOLD} className="text-sm text-white">
                  Cancel
                </Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  setBusy(true);
                  try {
                    await signOut();
                  } catch {
                    setError("Couldn't sign out.");
                    setBusy(false);
                  }
                }}
                disabled={busy}
                className="h-12 flex-1 items-center justify-center rounded-full bg-[#DC2626]"
              >
                {busy ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={BOLD} className="text-sm text-white">
                    Log Out
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      )}
    </Modal>
  );
}
