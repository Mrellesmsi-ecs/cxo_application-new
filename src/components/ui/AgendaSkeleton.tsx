import React, { useEffect, useRef } from "react";
import { Animated, Easing, View } from "react-native";

const CARD_COUNT = 4;
const PULSE_MS = 800;

function usePulse() {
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

  return opacity;
}

const Bone = ({ className }: { className: string }) => (
  <View className={`rounded-md bg-white/10 ${className}`} />
);

function SkeletonCard({ highlighted }: { highlighted: boolean }) {
  return (
    <View className="h-[72px] flex-row overflow-hidden rounded-2xl border border-white/5 bg-[#15121F]">
      {/* Time column */}
      <View
        className={`w-[70px] items-center justify-center border-r border-white/5 ${
          highlighted ? "bg-[#1C0526]" : ""
        }`}
      >
        <Bone className="h-3.5 w-9" />
        <Bone className="mt-2 h-2.5 w-7 opacity-50" />
      </View>

      {/* Title and subtitle */}
      <View className="flex-1 justify-center pl-3.5">
        <Bone className="h-3.5 w-[90%]" />
        <Bone className="mt-2 h-3.5 w-[64%]" />
      </View>

      {/* Action circle */}
      <View className="justify-center px-3.5">
        <View className="h-8 w-8 rounded-full border border-white/10 bg-white/5" />
      </View>
    </View>
  );
}

export default function AgendaSkeleton() {
  const opacity = usePulse();

  return (
    <Animated.View
      style={{ opacity }}
      accessibilityRole="progressbar"
      accessibilityLabel="Loading agenda"
    >
      <View className="gap-3 px-4">
        {Array.from({ length: CARD_COUNT }, (_, index) => (
          <SkeletonCard key={index} highlighted={index === CARD_COUNT - 1} />
        ))}
      </View>
    </Animated.View>
  );
}
