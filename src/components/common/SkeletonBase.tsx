import React, { useEffect, useRef } from "react";
import { Animated, Easing, View } from "react-native";

const PULSE_MS = 800;

/** Grey placeholder block. Size and shape come from className. */
export const Bone = ({ className = "" }: { className?: string }) => (
  <View className={`rounded-md bg-white/10 ${className}`} />
);

/** Fades its children in and out while content is loading. */
export function Pulse({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const fadeTo = (toValue: number) =>
      Animated.timing(opacity, {
        toValue,
        duration: PULSE_MS,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      });

    const loop = Animated.loop(Animated.sequence([fadeTo(0.5), fadeTo(1)]));
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={{ opacity }}
      accessibilityRole="progressbar"
      accessibilityLabel={label}
    >
      {children}
    </Animated.View>
  );
}
