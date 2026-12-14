import React, { memo, PropsWithChildren } from "react";
import { View, ViewProps } from "react-native";

/** The rounded surface used across the screen. */
export const AttendanceCard = memo(function Card({
  children,
  className = "",
  ...rest
}: PropsWithChildren<ViewProps & { className?: string }>) {
  return (
    <View
      {...rest}
      className={`overflow-hidden rounded-2xl border border-white/10 bg-[#1A1524] ${className}`}
    >
      {children}
    </View>
  );
});
