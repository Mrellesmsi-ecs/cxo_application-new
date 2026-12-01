import React, { useEffect } from "react";
import { View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  SharedValue,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

type Positions = Record<string, number>;

const toPositions = (ids: string[]): Positions =>
  Object.fromEntries(ids.map((id, index) => [id, index]));

type ItemProps = {
  id: string;
  index: number;
  count: number;
  step: number;
  width?: number;
  height: number;
  horizontal: boolean;
  positions: SharedValue<Positions>;
  onDrop: (positions: Positions) => void;
  children: React.ReactNode;
};

function SortableItem({
  id, index, count, step, width, height, horizontal, positions, onDrop, children,
}: ItemProps) {
  const active = useSharedValue(false);
  const start = useSharedValue(0);
  const offset = useSharedValue(0);

  // Press and hold, then drag. A normal tap or swipe still works.
  const pan = Gesture.Pan()
    .activateAfterLongPress(300)
    .onStart(() => {
      start.value = (positions.value[id] ?? index) * step;
      offset.value = start.value;
      active.value = true;
    })
    .onUpdate((e) => {
      offset.value = start.value + (horizontal ? e.translationX : e.translationY);

      const from = positions.value[id] ?? index;
      const to = Math.min(Math.max(Math.round(offset.value / step), 0), count - 1);
      if (to === from) return;

      // Shift the items in between to make room
      const next: Positions = {};
      for (const key in positions.value) {
        const p = positions.value[key];
        if (key === id) next[key] = to;
        else if (from < to && p > from && p <= to) next[key] = p - 1;
        else if (from > to && p >= to && p < from) next[key] = p + 1;
        else next[key] = p;
      }
      positions.value = next;
    })
    .onFinalize(() => {
      if (!active.value) return;
      active.value = false;
      runOnJS(onDrop)(positions.value);
    });

  const style = useAnimatedStyle(() => {
    const target = (positions.value[id] ?? index) * step;
    const value = active.value ? offset.value : withSpring(target, { damping: 20, stiffness: 200 });
    return {
      zIndex: active.value ? 10 : 0,
      transform: [
        { translateX: horizontal ? value : 0 },
        { translateY: horizontal ? 0 : value },
        { scale: withTiming(active.value ? 1.04 : 1, { duration: 150 }) },
      ],
    };
  });

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        style={[
          { position: "absolute", top: 0, left: 0, height, width: width ?? "100%" },
          style,
        ]}
      >
        {children}
      </Animated.View>
    </GestureDetector>
  );
}

type Props<T extends { id: string }> = {
  data: T[];
  itemHeight: number;
  itemWidth?: number; // required when horizontal
  gap?: number;
  horizontal?: boolean;
  renderItem: (item: T) => React.ReactNode;
  onReorder: (ids: string[]) => void;
};

export default function SortableList<T extends { id: string }>({
  data, itemHeight, itemWidth = 0, gap = 12, horizontal = false, renderItem, onReorder,
}: Props<T>) {
  const ids = data.map((item) => item.id);
  const key = ids.join("|");
  const positions = useSharedValue<Positions>(toPositions(ids));
  const step = (horizontal ? itemWidth : itemHeight) + gap;
  const length = Math.max(0, data.length * step - gap);

  useEffect(() => {
    positions.value = toPositions(key ? key.split("|") : []);
  }, [key, positions]);

  const handleDrop = (next: Positions) => {
    onReorder([...ids].sort((a, b) => next[a] - next[b]));
  };

  return (
    <View style={horizontal ? { width: length, height: itemHeight } : { height: length }}>
      {data.map((item, index) => (
        <SortableItem
          key={item.id}
          id={item.id}
          index={index}
          count={data.length}
          step={step}
          width={horizontal ? itemWidth : undefined}
          height={itemHeight}
          horizontal={horizontal}
          positions={positions}
          onDrop={handleDrop}
        >
          {renderItem(item)}
        </SortableItem>
      ))}
    </View>
  );
}