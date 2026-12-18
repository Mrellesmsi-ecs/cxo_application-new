// components/common/PressScale.tsx
import React, { useRef } from "react";
import {
  Animated,
  Pressable,
  type StyleProp,
  type ViewStyle,
} from "react-native";

type Props = {
  onPress: () => void;
  children: React.ReactNode;
  width?: number;
  /** Stretch to fill a parent with a fixed size, e.g. a SortableList slot. */
  fill?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

/** Pressable with a springy press-in. Runs on the native driver. */
export function PressScale({
  onPress,
  children,
  width,
  fill,
  style,
  accessibilityLabel,
}: Props) {
  const scale = useRef(new Animated.Value(1)).current;
  const animateTo = (toValue: number) =>
    Animated.spring(scale, {
      toValue,
      speed: 40,
      bounciness: 4,
      useNativeDriver: true,
    }).start();

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => animateTo(0.97)}
      onPressOut={() => animateTo(1)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={style}
    >
      <Animated.View
        style={[fill && { flex: 1 }, { width, transform: [{ scale }] }]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}
