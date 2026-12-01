import React from "react";
import { DimensionValue, StyleProp, ViewStyle } from "react-native";
import { MotiView } from "moti";

type Props = {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  /** "dark" for dark backgrounds like your Home/About screens. */
  tone?: "light" | "dark";
  style?: StyleProp<ViewStyle>;
};

export default function Skeleton({
  width = "100%",
  height = 16,
  radius = 8,
  tone = "light",
  style,
}: Props) {
  return (
    <MotiView
      from={{ opacity: 0.35 }}
      animate={{ opacity: 0.9 }}
      transition={{ type: "timing", duration: 800, loop: true }}
      style={[
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor:
            tone === "dark" ? "rgba(255,255,255,0.12)" : "#E2E8F0",
        },
        style,
      ]}
    />
  );
}
