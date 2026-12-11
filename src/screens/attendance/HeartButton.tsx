import React, { memo, useCallback, useRef } from "react";
import { Animated, Pressable, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ACCENT } from "@/constants/theme";
import { useBounce } from "../../hooks/useBounce";

type Props = {
  selected: boolean;
  locked?: boolean;
  onPress: () => void;
};

/** Heart with a pop + expanding ring when added, and a press-in when removed. */
export const HeartButton = memo(function HeartButton({
  selected,
  locked = false,
  onPress,
}: Props) {
  const { scale, bounce } = useBounce();
  const ring = useRef(new Animated.Value(1)).current; // 1 = finished / invisible

  const handlePress = useCallback(() => {
    if (selected) {
      bounce(0.75);
    } else {
      bounce(1.35);
      ring.setValue(0);
      Animated.timing(ring, {
        toValue: 1,
        duration: 450,
        useNativeDriver: true,
      }).start();
    }
    onPress();
  }, [selected, bounce, ring, onPress]);

  const label = locked
    ? "Required session"
    : selected
      ? "Remove from agenda"
      : "Add to agenda";

  return (
    <Pressable
      disabled={locked}
      onPress={(e) => {
        e.stopPropagation();
        handlePress();
      }}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled: locked }}
      className={`h-9 w-9 items-center justify-center rounded-full ${
        selected ? "bg-[#B974FF]/20" : "bg-white/5"
      }`}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.ring,
          {
            opacity: ring.interpolate({
              inputRange: [0, 1],
              outputRange: [0.7, 0],
            }),
            transform: [
              {
                scale: ring.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.6, 1.7],
                }),
              },
            ],
          },
        ]}
      />
      <Animated.View style={{ transform: [{ scale }] }}>
        <Ionicons
          name={selected ? "heart" : "heart-outline"}
          size={22}
          color={selected ? ACCENT : "rgba(255,255,255,0.4)"}
        />
      </Animated.View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  ring: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: ACCENT,
  },
});
