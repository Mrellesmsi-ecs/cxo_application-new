import { useCallback, useRef } from "react";
import { Animated } from "react-native";

/** Scale to `peak`, then spring back to 1. peak > 1 pops, peak < 1 presses in. */
export function useBounce() {
  const scale = useRef(new Animated.Value(1)).current;

  const bounce = useCallback(
    (peak = 1.25) => {
      scale.stopAnimation();
      Animated.sequence([
        Animated.timing(scale, {
          toValue: peak,
          duration: 120,
          useNativeDriver: true,
        }),
        Animated.spring(scale, {
          toValue: 1,
          friction: 3,
          tension: 60,
          useNativeDriver: true,
        }),
      ]).start();
    },
    [scale],
  );

  return { scale, bounce };
}
