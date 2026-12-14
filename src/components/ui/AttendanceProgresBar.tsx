import React, { memo, useEffect, useRef } from "react";
import { Animated, View } from "react-native";
import { ACCENT } from "@/constants/theme";

type Props = { value: number; color?: string; height?: number }; // value: 0-100

export const ProgressBar = memo(function ProgressBar({
  value,
  color = ACCENT,
  height = 8,
}: Props) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: value,
      duration: 600,
      useNativeDriver: false,
    }).start();
  }, [value, progress]);

  const width = progress.interpolate({
    inputRange: [0, 100],
    outputRange: ["0%", "100%"],
    extrapolate: "clamp",
  });

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: value }}
      style={{
        height,
        borderRadius: height / 2,
        backgroundColor: "rgba(255,255,255,0.08)",
        overflow: "hidden",
      }}
    >
      <Animated.View
        style={{
          width,
          height: "100%",
          borderRadius: height / 2,
          backgroundColor: color,
        }}
      />
    </View>
  );
});
