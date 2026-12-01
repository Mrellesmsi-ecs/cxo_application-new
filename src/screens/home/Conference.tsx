import React, { useEffect, useState } from "react";
import { Text, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { MotiView } from "moti";
import { useRevealOnScroll } from "../../hooks/useRevealOnScroll";

// ---------- Data & theme ----------

const STATS = [
  { value: 4, suffix: "", label: "Days", icon: "calendar-outline" },
  { value: 600, suffix: "+", label: "Participants", icon: "people-outline" },
  { value: 30, suffix: "+", label: "Speakers", icon: "mic-outline" },
  { value: 38, suffix: "", label: "Sessions", icon: "easel-outline" },
  { value: 52, suffix: "", label: "Exhibitors", icon: "storefront-outline" },
  { value: 50, suffix: "+", label: "Brands", icon: "ribbon-outline" },
] as const;

// Same accent and fonts as the home screen
const ACCENT = "#B974FF";
const MEDIUM = { fontFamily: "Poppins_500Medium" };
const BOLD = { fontFamily: "Poppins_700Bold" };

// ---------- Count-up hook (starts only when `active` is true) ----------

function useCountUp(target: number, duration = 1800, delay = 0, active = true) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!active) return;

    let frame = 0;
    let startTime: number | null = null;

    const tick = (now: number) => {
      if (startTime === null) startTime = now;
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(eased * target));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };

    const timer = setTimeout(() => {
      frame = requestAnimationFrame(tick);
    }, delay);

    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [target, duration, delay, active]);

  return value;
}

// ---------- Stat card ----------

type StatCardProps = (typeof STATS)[number] & {
  index: number;
  active: boolean;
};

function StatCard({
  value,
  suffix,
  label,
  icon,
  index,
  active,
}: StatCardProps) {
  const delay = 100 + index * 80;
  const count = useCountUp(value, 1500, delay, active);

  return (
    <MotiView
      from={{ opacity: 0, translateY: 16 }}
      animate={{ opacity: active ? 1 : 0, translateY: active ? 0 : 16 }}
      transition={{ type: "timing", duration: 450, delay: active ? delay : 0 }}
    >
      <View className="items-center rounded-2xl border border-white/10 bg-[#1A1524] px-1 py-4">
        <View className="h-10 w-10 items-center justify-center rounded-full bg-[#3B1A6B]">
          <Ionicons name={icon} size={20} color={ACCENT} />
        </View>
        <Text
          style={[BOLD, { fontVariant: ["tabular-nums"] }]}
          className="mt-2 text-2xl text-white"
        >
          {count}
          {suffix}
        </Text>
        <Text
          style={MEDIUM}
          numberOfLines={1}
          adjustsFontSizeToFit
          className="text-xs text-white/60"
        >
          {label}
        </Text>
      </View>
    </MotiView>
  );
}

// ---------- Section ----------

export const Conference = () => {
  const { width } = useWindowDimensions();
  const { revealed, onLayout } = useRevealOnScroll(0.3);
  // 3 per row on phones, all 6 in one row on very wide screens
  const itemWidth = width >= 1024 ? "w-1/6" : "w-1/3";

  return (
    <View onLayout={onLayout} className="w-full pb-20">
      {/* Same header style as the other home sections */}
      <View className="mb-1.5 mt-6 px-5">
        <Text style={BOLD} className="text-lg text-white">
          Conference by the Numbers
        </Text>
        <Text style={MEDIUM} className="mt-1 text-xs text-white/60">
          Key figures behind this gathering of industry leaders.
        </Text>
      </View>

      <View className="flex-row flex-wrap px-2.5">
        {STATS.map((stat, index) => (
          <View key={stat.label} className={`${itemWidth} p-1.5 `}>
            <StatCard {...stat} index={index} active={revealed} />
          </View>
        ))}
      </View>
    </View>
  );
};

export default Conference;
