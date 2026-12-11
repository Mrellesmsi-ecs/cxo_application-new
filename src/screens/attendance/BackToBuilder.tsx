import React, { memo, useEffect, useRef } from "react";
import { Animated, Pressable, StyleSheet, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ACCENT, BOLD } from "@/constants/theme";

/** Shown only in the saved view so users always know how to get back. */
export const BackToBuilder = memo(function BackToBuilder({
  onPress,
}: {
  onPress: () => void;
}) {
  const enter = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(enter, {
      toValue: 1,
      duration: 220,
      useNativeDriver: true,
    }).start();
  }, [enter]);

  return (
    <Animated.View
      style={[
        styles.wrap,
        {
          opacity: enter,
          transform: [
            {
              translateX: enter.interpolate({
                inputRange: [0, 1],
                outputRange: [-12, 0],
              }),
            },
          ],
        },
      ]}
    >
      <Pressable
        onPress={onPress}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Back to all sessions"
        style={({ pressed }) => [styles.button, pressed && { opacity: 0.7 }]}
      >
        <Ionicons name="arrow-back" size={16} color={ACCENT} />
        <Text style={BOLD} className="ml-1.5 text-xs text-[#B974FF]">
          Back to all sessions
        </Text>
      </Pressable>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  wrap: { alignSelf: "flex-start", marginLeft: 20, marginBottom: 12 },
  button: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(185,116,255,0.35)",
    backgroundColor: "rgba(185,116,255,0.12)",
  },
});
