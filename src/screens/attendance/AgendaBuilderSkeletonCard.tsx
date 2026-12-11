import React, { memo, useEffect, useRef } from "react";
import { Animated, View } from "react-native";

export const SkeletonCard = memo(function SkeletonCard() {
  const opacity = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.4,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={{ opacity }}
      className="mx-5 mb-3 flex-row overflow-hidden rounded-2xl border border-white/5 bg-[#1A1524]"
    >
      <View className="w-[72px] items-center justify-center border-r border-white/5 bg-black/20 py-5">
        <View className="h-4 w-10 rounded-md bg-white/10" />
        <View className="mt-2 h-3 w-8 rounded-md bg-white/5" />
      </View>
      <View className="flex-1 justify-center py-5 pl-4 pr-3">
        <View className="h-4 w-[85%] rounded-md bg-white/10" />
        <View className="mt-2 h-4 w-[60%] rounded-md bg-white/10" />
      </View>
      <View className="justify-center pr-4">
        <View className="h-9 w-9 rounded-full border border-white/10 bg-white/5" />
      </View>
    </Animated.View>
  );
});
