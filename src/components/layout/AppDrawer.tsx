import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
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
} from "react-native";
import { useNavigation, useNavigationState } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../../hooks/useAuth";

const ACCENT = "#B974FF";
const DANGER = "#F87171";
const MEDIUM = { fontFamily: "Poppins_500Medium" };
const BOLD = { fontFamily: "Poppins_700Bold" };

type IconName = React.ComponentProps<typeof Ionicons>["name"];

// `route` must match the tab names in MainTabs
const MENU: { route: string; label: string; icon: IconName }[] = [
  { route: "Home", label: "Home", icon: "home-outline" },
  { route: "Search", label: "Search", icon: "search-outline" },
  { route: "Events", label: "Events", icon: "ticket-outline" },
  { route: "Profile", label: "Profile", icon: "person-outline" },
];

function getInitials(name?: string) {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (first + last).toUpperCase() || "?";
}

type Props = {
  visible: boolean;
  onClose: () => void;
};

export default function AppDrawer({ visible, onClose }: Props) {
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
    animate(1);
  }, [visible]);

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
      onRequestClose={() => (confirming ? cancelSignOut() : close())}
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
          paddingTop: insets.top,
          paddingBottom: Math.max(insets.bottom, 16),
          borderRightWidth: 1,
          borderColor: "rgba(255,255,255,0.1)",
          transform: [{ translateX }],
        }}
      >
        {/* Profile */}
        <Pressable
          onPress={() => goTo("Profile")}
          accessibilityRole="button"
          accessibilityLabel="Open profile"
          className="flex-row items-center border-b border-white/10 px-5 py-5 active:opacity-70"
        >
          <View className="h-14 w-14 items-center justify-center rounded-full bg-[#3B1A6B]">
            <Text style={BOLD} className="text-lg text-[#B974FF]">
              {getInitials(user?.name)}
            </Text>
          </View>
          <View className="ml-3 flex-1">
            <Text style={BOLD} numberOfLines={1} className="text-base text-white">
              {user?.name ?? "Guest"}
            </Text>
            {user?.email ? (
              <Text style={MEDIUM} numberOfLines={1} className="text-xs text-white/60">
                {user.email}
              </Text>
            ) : null}
          </View>
        </Pressable>

        {/* Menu */}
        <ScrollView contentContainerStyle={{ padding: 12, gap: 4 }}>
          {MENU.map((item) => {
            const active = item.route === currentRoute;
            return (
              <Pressable
                key={item.route}
                onPress={() => goTo(item.route)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                className={`h-12 flex-row items-center rounded-2xl px-4 active:bg-white/5 ${
                  active ? "bg-[#3B1A6B]" : ""
                }`}
              >
                <Ionicons name={item.icon} size={22} color={active ? "#FFFFFF" : ACCENT} />
                <Text style={MEDIUM} className="ml-4 text-sm text-white">
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Log out */}
        <View className="border-t border-white/10 px-3 pt-3">
          <Pressable
            onPress={() => setConfirming(true)}
            accessibilityRole="button"
            className="h-12 flex-row items-center rounded-2xl px-4 active:bg-white/5"
          >
            <Ionicons name="log-out-outline" size={22} color={DANGER} />
            <Text style={BOLD} className="ml-4 text-sm text-[#F87171]">
              Log Out
            </Text>
          </Pressable>
        </View>
      </Animated.View>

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