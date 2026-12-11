import React, { useEffect, useRef, useState, useContext } from "react";
import {
  Animated,
  Easing,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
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
import { BoothScreen } from "../../screens/attendance/BoothScreen"; // ← NEW
import { PageContent } from "../../screens/conference/conferencePages";

// Shared theme colors and fonts
const ACCENT = "#B974FF";
const DANGER = "#F87171";
const MEDIUM = { fontFamily: "Poppins_500Medium" };
const BOLD = { fontFamily: "Poppins_700Bold" };

// Builds avatar initials: first letter of the first and last word of the name
// (e.g. "Juan dela Cruz" -> "JC"). Falls back to "?" if the name is empty.
function getInitials(name?: string) {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  return (
    (
      (words[0]?.[0] ?? "") +
      (words.length > 1 ? words[words.length - 1][0] : "")
    ).toUpperCase() || "?"
  );
}

// Slide-in side drawer. It can open on the menu (initialPage = null) or jump
// straight into a sub-page (initialPage = "Attendance", etc.), in which case
// closing that page also closes the drawer.
export function AppDrawer({
  visible,
  onClose,
  initialPage = null,
}: {
  visible: boolean;
  onClose: () => void;
  initialPage?: PageName | null;
}) {
  const { unread } = useNotifications(); // unread count for the Notifications badge
  const [page, setPage] = useState<PageName | null>(null); // active full-screen sub-page, null = menu
  const { user, signOut } = useAuth();
  // Root navigation ref, used to navigate and to know which route is active
  const rootNavigation = useContext(NavigationContainerRefContext);
  const currentRoute = rootNavigation?.getCurrentRoute()?.name;

  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // Drawer is 82% of the screen width, capped at 320px
  const panelWidth = Math.min(width * 0.82, 320);

  // Attendance accordion: open state, height animation (JS driver, since height
  // can't use the native driver) and chevron rotation animation
  const [isAttendanceOpen, setIsAttendanceOpen] = useState(false);
  const attendanceHeight = useRef(new Animated.Value(0)).current;
  const attendanceChevron = useRef(new Animated.Value(0)).current;
  // Main open/close progress of the drawer: 0 = closed, 1 = fully open
  const progress = useRef(new Animated.Value(0)).current;

  // Logout confirmation dialog state
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Animates the drawer to the given progress value (1 = open, 0 = closed).
  // Opening is slightly slower than closing. onEnd only fires if the
  // animation completed (not if it was interrupted).
  const animate = (toValue: number, onEnd?: () => void) =>
    Animated.timing(progress, {
      toValue,
      duration: toValue ? 280 : 220,
      easing: toValue ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) onEnd?.();
    });

  // Each time the drawer opens: reset dialog state, show the requested page,
  // expand the Attendance section if we're on an attendance-related page,
  // and play the slide-in animation (skipped when opening directly to a page).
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

  // Expands/collapses the Attendance accordion, animating height and chevron together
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

  // Slides the drawer out, then notifies the parent and runs an optional callback
  // (used to navigate only after the drawer has finished closing)
  const close = (after?: () => void) =>
    animate(0, () => {
      onClose();
      after?.();
    });

  // Leaves a sub-page. If the drawer was opened directly onto that page,
  // there's no menu to go back to, so close the whole drawer.
  const leavePage = () => {
    setPage(null);
    if (initialPage) onClose();
  };

  // Closes the drawer, then navigates. AgendaBuilder is a root-level screen;
  // everything else lives inside the "MainTabs" navigator.
  const goTo = (route: string) => {
    close(() => {
      if (!rootNavigation) return;
      if (route === "AgendaBuilder") {
        rootNavigation.navigate("AgendaBuilder" as never);
      } else {
        (rootNavigation.navigate as any)("MainTabs", { screen: route });
      }
    });
  };

  // Swipe-left-to-close gesture. Only claims horizontal leftward drags,
  // follows the finger while dragging, then closes if the drag passed 35% of
  // the panel width or was fast enough; otherwise springs back open.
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

  // Derived animation values
  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-panelWidth, 0], // drawer slides in from the left edge
  });
  const rotateChevron = attendanceChevron.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "90deg"], // chevron points down when expanded
  });
  // Style that stretches an absolutely positioned view over the whole screen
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
      // Android back button: close the topmost layer first
      // (confirm dialog -> sub-page -> drawer)
      onRequestClose={() => {
        if (confirming) setConfirming(false);
        else if (page) leavePage();
        else close();
      }}
    >
      {/* Dimmed backdrop that fades in with the drawer; tapping it closes the drawer */}
      <Animated.View style={[fill, { opacity: progress }]}>
        <Pressable
          style={[fill, { backgroundColor: "rgba(0,0,0,0.65)" }]}
          onPress={() => close()}
        />
      </Animated.View>

      {/* The drawer panel itself, with the swipe-to-close handlers attached */}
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
        {/* Header: gradient background with avatar initials, close button, name and email */}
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

        <ScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 24 }}
        >
          {/* Menu groups from MENU_GROUPS; each item either opens an in-drawer
              page (item.page) or navigates to a route (item.route) */}
          {MENU_GROUPS.map((group, groupIndex) => (
            <View key={group.title} className="mt-3">
              <Text style={MEDIUM} className="mb-1 px-3 text-xs text-white/40">
                {group.title}
              </Text>
              {group.items.map((item, itemIndex) => {
                // Highlight the item matching the current route
                const active = item.route === currentRoute;
                // Stagger: each item starts fading in slightly after the previous one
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
                      {/* Right side: unread badge for Notifications,
                          otherwise a chevron for items that open a page */}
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

          {/* Collapsible "Attendances" section with animated height and chevron */}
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
            {/* Expanding container; height is animated between 0 and 156 */}
            <Animated.View
              style={{ height: attendanceHeight, overflow: "hidden" }}
            >
              <View className="ml-6 border-l border-white/10 pl-3 pt-1">
                {ATTENDANCE_ITEMS.map((item) => {
                  const active = !!item.screen && item.screen === currentRoute;
                  return (
                    <Pressable
                      key={item.label}
                      // Items with a screen navigate; items with a page open in the drawer
                      onPress={() => {
                        if (item.screen) goTo(item.screen);
                        else if (item.page) setPage(item.page);
                      }}
                      className={`h-11 flex-row items-center rounded-xl px-3 active:bg-white/5 ${
                        active ? "bg-[#241640]" : ""
                      }`}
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

        {/* Footer: Log Out button, padded for the bottom safe area; opens the confirm dialog */}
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

      {/* Full-screen sub-page layered over the drawer (zIndex 50).
          Notifications, Attendance and Exhibit Booth have their own screens;
          every other page uses a shared header + PageContent. */}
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
          ) : page === "Exhibit Booth" ? (
            <BoothScreen onBack={leavePage} /> // ← NEW
          ) : (
            <>
              {/* Generic page header with back button and page title */}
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
              {/* Agenda, Speakers, Sponsors, Venue, etc. render here */}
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

      {/* Logout confirmation dialog (zIndex 60, above everything else) */}
      {confirming && (
        <View
          style={[fill, { zIndex: 60 }]}
          className="items-center justify-center px-8"
        >
          {/* Tapping the dark backdrop dismisses the dialog */}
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
            {/* Shown only if signOut() failed */}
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
              {/* Confirm: shows a spinner while signing out; on failure,
                  shows an error and re-enables the buttons */}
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
