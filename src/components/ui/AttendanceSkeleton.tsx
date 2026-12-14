// components/ui/AttendanceSkeleton.tsx
import React, { useEffect } from "react";
import { View } from "react-native";
import ReAnimated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

const CARD = "#1A1524";
const MUTED = "rgba(255,255,255,0.08)";

function Pulse({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: object;
}) {
  const opacity = useSharedValue(0.35);
  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.85, { duration: 750, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.35, { duration: 750, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(opacity);
  }, [opacity]);
  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <ReAnimated.View style={[style, animated]}>{children}</ReAnimated.View>
  );
}

function Bar({ w, h, r = 6 }: { w: number | string; h: number; r?: number }) {
  return (
    <View
      style={{
        width: w as any,
        height: h,
        borderRadius: r,
        backgroundColor: MUTED,
      }}
    />
  );
}

export function AttendanceSkeleton() {
  return (
    <View style={{ paddingHorizontal: 20, paddingTop: 8, gap: 16 }}>
      {/* Info banner */}
      <Pulse style={{}}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            borderRadius: 12,
            padding: 12,
            backgroundColor: "rgba(56,189,248,0.08)",
            borderWidth: 1,
            borderColor: "rgba(56,189,248,0.15)",
          }}
        >
          <Bar w={16} h={16} r={8} />
          <View style={{ flex: 1, marginLeft: 10, gap: 6 }}>
            <Bar w="80%" h={10} />
            <Bar w="55%" h={10} />
          </View>
        </View>
      </Pulse>

      {/* Overall card */}
      <Pulse style={{}}>
        <View style={{ borderRadius: 24, padding: 20, backgroundColor: CARD }}>
          <Bar w={100} h={10} />
          <View style={{ flexDirection: "row", alignItems: "flex-end", marginTop: 12 }}>
            <Bar w={70} h={38} r={10} />
            <View style={{ marginLeft: 10, marginBottom: 6 }}>
              <Bar w={60} h={12} />
            </View>
          </View>
          <View style={{ marginTop: 16 }}>
            <Bar w="100%" h={8} r={4} />
          </View>
          <View style={{ flexDirection: "row", marginTop: 14, gap: 8 }}>
            <Bar w={70} h={22} r={11} />
            <Bar w={70} h={22} r={11} />
            <Bar w={70} h={22} r={11} />
          </View>
        </View>
      </Pulse>

      {/* Chart */}
      <Pulse style={{}}>
        <View style={{ borderRadius: 24, padding: 20, backgroundColor: CARD }}>
          <Bar w={120} h={12} />
          <Bar w={80} h={10} />
          <View style={{ height: 140, marginTop: 16 }}>
            <Bar w="100%" h={140} r={12} />
          </View>
        </View>
      </Pulse>

      {/* Filter chips */}
      <Pulse style={{}}>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Bar w="23%" h={64} r={16} />
          <Bar w="23%" h={64} r={16} />
          <Bar w="23%" h={64} r={16} />
          <Bar w="23%" h={64} r={16} />
        </View>
      </Pulse>

      {/* Section header + rows */}
      <Pulse style={{}}>
        <View style={{ flexDirection: "row", alignItems: "center", marginTop: 8 }}>
          <Bar w={80} h={12} />
          <View style={{ flex: 1 }} />
          <Bar w={30} h={12} />
        </View>
      </Pulse>
      {[0, 1, 2].map((i) => (
        <Pulse key={i} style={{}}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              borderRadius: 16,
              padding: 14,
              backgroundColor: CARD,
            }}
          >
            <Bar w={40} h={40} r={20} />
            <View style={{ flex: 1, marginLeft: 12, gap: 8 }}>
              <Bar w="60%" h={12} />
              <Bar w="40%" h={10} />
            </View>
            <Bar w={50} h={22} r={11} />
          </View>
        </Pulse>
      ))}
    </View>
  );
}