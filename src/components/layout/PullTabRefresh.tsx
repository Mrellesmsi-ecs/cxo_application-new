import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  Extrapolation,
  SharedValue,
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from "react-native-reanimated";

const THRESHOLD = 80; // pull distance that arms the refresh
const MAX_PULL = 120;
const RESISTANCE = 0.5; // content moves half as far as the finger
const MIN_SPIN_MS = 600;
const ACCENT = "#B974FF";

// ---------- Restart the current screen ----------

const RestartContext = createContext<(() => void) | null>(null);

export const useRestartScreen = () => useContext(RestartContext);

// Changing the key unmounts the screen and mounts a fresh copy
export function RefreshBoundary({ children }: { children: React.ReactNode }) {
  const [version, setVersion] = useState(0);
  const restart = useCallback(() => setVersion((v) => v + 1), []);

  return (
    <RestartContext.Provider value={restart}>
      <React.Fragment key={version}>{children}</React.Fragment>
    </RestartContext.Provider>
  );
}

// ---------- Indicator: dim while pulling, glowing once armed ----------

function RefreshIndicator({ pull, spin }: { pull: SharedValue<number>; spin: SharedValue<number> }) {
  const container = useAnimatedStyle(() => ({
    opacity: interpolate(pull.value, [0, 24], [0, 1], Extrapolation.CLAMP),
    transform: [
      { translateY: interpolate(pull.value, [0, THRESHOLD], [-40, 16], Extrapolation.CLAMP) },
    ],
  }));

  const glow = useAnimatedStyle(() => {
    const armed = pull.value >= THRESHOLD;
    return {
      opacity: withTiming(armed ? 1 : 0, { duration: 150 }),
      transform: [{ scale: withSpring(armed ? 1 : 0.6) }],
    };
  });

  const rotate = useAnimatedStyle(() => ({
    transform: [{ rotate: `${(pull.value / THRESHOLD) * 270 + spin.value}deg` }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: "absolute", top: 0, left: 0, right: 0, alignItems: "center" }, container]}
    >
      <View style={{ width: 56, height: 56, alignItems: "center", justifyContent: "center" }}>
        {/* Soft halo */}
        <Animated.View
          style={[
            {
              position: "absolute",
              width: 56,
              height: 56,
              borderRadius: 28,
              backgroundColor: "rgba(185,116,255,0.25)",
            },
            glow,
          ]}
        />
        {/* Default, not highlighted */}
        <View
          style={{
            position: "absolute",
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: "#1A1524",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.1)",
          }}
        />
        {/* Highlighted */}
        <Animated.View
          style={[
            {
              position: "absolute",
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: ACCENT,
              shadowColor: ACCENT,
              shadowOpacity: 0.9,
              shadowRadius: 12,
              shadowOffset: { width: 0, height: 0 },
              elevation: 8,
            },
            glow,
          ]}
        />
        <Animated.View style={[{ elevation: 9 }, rotate]}>
          <Ionicons name="refresh" size={22} color="#FFFFFF" />
        </Animated.View>
      </View>
    </Animated.View>
  );
}

// ---------- Pull gesture around a ScrollView ----------

type Props = {
  children: React.ReactElement; // the ScrollView
  scrollY: SharedValue<number>;
  enabled: boolean;
  onRefresh: () => void | Promise<void>;
};

export default function PullToRefresh({ children, scrollY, enabled, onRefresh }: Props) {
  const pull = useSharedValue(0);
  const spin = useSharedValue(0);
  const anchor = useSharedValue(0); // finger position where the list reached the top
  const busy = useSharedValue(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const run = async () => {
    spin.value = withRepeat(withTiming(360, { duration: 700, easing: Easing.linear }), -1);
    try {
      await Promise.all([
        new Promise((resolve) => setTimeout(resolve, MIN_SPIN_MS)),
        onRefresh(),
      ]);
    } catch (error) {
      console.warn("Refresh failed", error);
    }
    if (!mounted.current) return; // the screen was restarted
    cancelAnimation(spin);
    spin.value = 0;
    pull.value = withTiming(0);
    busy.value = false;
  };

  const pan = Gesture.Pan()
    .enabled(enabled)
    .activeOffsetY(12) // downward drags only
    .failOffsetX([-12, 12]) // leave horizontal carousels alone
    .onStart(() => {
      anchor.value = 0;
    })
    .onUpdate((e) => {
      if (busy.value) return;
      if (scrollY.value > 1) {
        anchor.value = e.translationY;
        pull.value = 0;
        return;
      }
      const distance = (e.translationY - anchor.value) * RESISTANCE;
      pull.value = Math.min(Math.max(distance, 0), MAX_PULL);
    })
    .onFinalize(() => {
      if (busy.value) return;
      if (pull.value >= THRESHOLD) {
        busy.value = true;
        pull.value = withSpring(THRESHOLD);
        runOnJS(run)();
      } else {
        pull.value = withTiming(0);
      }
    });

  const content = useAnimatedStyle(() => ({ transform: [{ translateY: pull.value }] }));

  return (
    <View style={{ flex: 1, overflow: "hidden" }}>
      <RefreshIndicator pull={pull} spin={spin} />
      <Animated.View style={[{ flex: 1 }, content]}>
        <GestureDetector gesture={Gesture.Simultaneous(pan, Gesture.Native())}>
          {children}
        </GestureDetector>
      </Animated.View>
    </View>
  );
}