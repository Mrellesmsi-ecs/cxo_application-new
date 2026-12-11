import React, { memo, useEffect, useRef, useState } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BOLD } from "@/constants/theme";
import { SEMI } from "../../constants/notifications";

type Props = {
  days: number[];
  activeDay: number;
  onChange: (day: number) => void;
};

export const DayTabs = memo(function DayTabs({
  days,
  activeDay,
  onChange,
}: Props) {
  const [containerWidth, setContainerWidth] = useState(0);
  const slide = useRef(new Animated.Value(0)).current;
  const tabWidth = days.length ? containerWidth / days.length : 0;

  useEffect(() => {
    const index = days.indexOf(activeDay);
    if (index === -1 || tabWidth === 0) return;
    Animated.spring(slide, {
      toValue: index * tabWidth,
      useNativeDriver: true,
      bounciness: 5,
      speed: 15,
    }).start();
  }, [activeDay, days, tabWidth, slide]);

  return (
    <View className="mb-5 px-5">
      <View
        className="relative flex-row overflow-hidden rounded-full bg-[#1A1524] p-1"
        onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width - 8)}
      >
        {tabWidth > 0 && (
          <Animated.View
            style={{
              position: "absolute",
              top: 4,
              bottom: 4,
              left: 4,
              width: tabWidth,
              transform: [{ translateX: slide }],
            }}
          >
            <LinearGradient
              colors={["#B974FF", "#8B3FE8"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ flex: 1, borderRadius: 999 }}
            />
          </Animated.View>
        )}

        {days.map((day) => {
          const active = day === activeDay;
          return (
            <Pressable
              key={day}
              onPress={() => onChange(day)}
              className="z-10 flex-1 items-center justify-center py-2.5"
            >
              <Text
                style={active ? BOLD : SEMI}
                className={`text-[13px] ${active ? "text-[#1A0B2E]" : "text-white/60"}`}
              >
                Day {day}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
});
