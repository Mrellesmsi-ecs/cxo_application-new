import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  LayoutAnimation,
  Platform,
  Pressable,
  ScrollView,
  Text,
  UIManager,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import {
  useFonts,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
} from "@expo-google-fonts/poppins";
import {
  AgendaBuilderItem,
  getAgendaBuilderItems,
  getSelectedAgendas,
  saveSelectedAgendas,
} from "../../services/api";
import { useAuth } from "../../hooks/useAuth";
import { ACCENT, MEDIUM, BOLD, EVENT_ID } from "../../constants/theme";

const SEMI = { fontFamily: "Poppins_600SemiBold" };
const SURFACE = "#1A1524";
const SURFACE_ACTIVE = "#241640";
const BORDER = "rgba(255,255,255,0.08)";

// Enable LayoutAnimation on Android
if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

type IconName = React.ComponentProps<typeof Ionicons>["name"];

/* ---------- Primitives ---------- */

function DayTabs({
  days,
  activeDay,
  onChange,
}: {
  days: number[];
  activeDay: number;
  onChange: (day: number) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{
        paddingHorizontal: 20,
        gap: 10,
        paddingBottom: 16,
      }}
    >
      {days.map((day) => {
        const active = day === activeDay;
        return (
          <Pressable
            key={day}
            onPress={() => {
              LayoutAnimation.configureNext(
                LayoutAnimation.Presets.easeInEaseOut,
              );
              onChange(day);
            }}
            className={`rounded-2xl border px-5 py-2.5 ${
              active
                ? "border-[#B974FF] bg-[#B974FF]"
                : "border-white/10 bg-[#1A1524]"
            }`}
          >
            <Text
              style={SEMI}
              className={`text-[13px] ${active ? "text-[#1A0B2E]" : "text-white/70"}`}
            >
              Day {day}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function AgendaCard({
  item,
  selected,
  onToggle,
}: {
  item: AgendaBuilderItem;
  selected: boolean;
  onToggle: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  const handlePress = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded(!expanded);
  };

  return (
    <View className="mb-3">
      <Pressable
        onPress={handlePress}
        className={`overflow-hidden rounded-2xl border ${
          selected
            ? "border-[#B974FF] bg-[#241640]"
            : "border-white/10 bg-[#1A1524]"
        }`}
      >
        <View className="flex-row items-stretch">
          {/* Left Time Column */}
          <View
            className={`w-[72px] items-center justify-center py-4 ${
              selected ? "bg-[#B974FF]/10" : "bg-black/20"
            }`}
          >
            <Text style={BOLD} className="text-[12px] text-white">
              {item.startLabel}
            </Text>
            {item.endLabel && (
              <Text style={MEDIUM} className="mt-0.5 text-[10px] text-white/40">
                {item.endLabel}
              </Text>
            )}
          </View>

          {/* Middle Content */}
          <View className="flex-1 justify-center py-4 pr-3 pl-4">
            <Text
              style={SEMI}
              numberOfLines={expanded ? undefined : 2}
              className="text-sm leading-5 text-white"
            >
              {item.title}
            </Text>

            {/* Expandable Details */}
            {expanded && (
              <View className="mt-3 gap-2">
                {item.location && (
                  <View className="flex-row items-center">
                    <Ionicons
                      name="location-outline"
                      size={14}
                      color={ACCENT}
                    />
                    <Text
                      style={MEDIUM}
                      className="ml-1.5 text-[11px] text-white/60"
                    >
                      {item.location}
                    </Text>
                  </View>
                )}
                {item.type && (
                  <View className="flex-row items-center">
                    <Ionicons
                      name="pricetag-outline"
                      size={14}
                      color={ACCENT}
                    />
                    <Text
                      style={MEDIUM}
                      className="ml-1.5 text-[11px] text-white/60 capitalize"
                    >
                      {item.type}
                    </Text>
                  </View>
                )}
              </View>
            )}
          </View>

          {/* Right Action Column */}
          <View className="justify-center pr-4">
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                onToggle();
              }}
              hitSlop={10}
              className={`h-8 w-8 items-center justify-center rounded-full border ${
                selected
                  ? "border-[#B974FF] bg-[#B974FF]"
                  : "border-white/20 bg-transparent"
              }`}
            >
              {selected ? (
                <Ionicons name="checkmark" size={18} color="#1A0B2E" />
              ) : (
                <Ionicons name="add" size={18} color="rgba(255,255,255,0.4)" />
              )}
            </Pressable>
          </View>
        </View>
      </Pressable>
    </View>
  );
}

function EmptyState({
  icon,
  title,
  subtitle,
}: {
  icon: IconName;
  title: string;
  subtitle: string;
}) {
  return (
    <View className="items-center rounded-3xl border border-white/5 bg-[#1A1524] px-6 py-10">
      <View className="h-16 w-16 items-center justify-center rounded-full bg-[#241640]">
        <Ionicons name={icon} size={28} color={ACCENT} />
      </View>
      <Text style={BOLD} className="mt-4 text-base text-white">
        {title}
      </Text>
      <Text
        style={MEDIUM}
        className="mt-1.5 text-center text-xs leading-5 text-white/50"
      >
        {subtitle}
      </Text>
    </View>
  );
}

function SkeletonCard() {
  return (
    <View className="mb-3 h-[88px] rounded-2xl border border-white/5 bg-[#1A1524]/50" />
  );
}

/* ---------- Main Component ---------- */

export default function AgendaBuilder() {
  const { user } = useAuth();
  const token = user?.token;

  const [fontsLoaded] = useFonts({
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });
  const [items, setItems] = useState<AgendaBuilderItem[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [activeDay, setActiveDay] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, saved] = await Promise.all([
        getAgendaBuilderItems(EVENT_ID, token),
        token ? getSelectedAgendas(EVENT_ID, token) : Promise.resolve([]),
      ]);
      setItems(list);
      setSelected(new Set(saved));
      setActiveDay(list[0]?.day ?? 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the agenda.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const days = useMemo(
    () => [...new Set(items.map((i) => i.day))].sort((a, b) => a - b),
    [items],
  );

  // Sort by start time
  const visibleItems = useMemo(
    () =>
      items
        .filter((i) => i.day === activeDay)
        .sort((a, b) => a.startMinutes - b.startMinutes),
    [items, activeDay],
  );

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
    setDirty(true);
  };

  const onSave = async () => {
    if (!token || saving) return;
    setSaving(true);
    try {
      await saveSelectedAgendas(EVENT_ID, [...selected], token);
      setDirty(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save your agenda.");
    } finally {
      setSaving(false);
    }
  };

  const showSkeleton = loading || !fontsLoaded;

  return (
    <View className="mt-8">
      {/* Header */}
      <View className="mb-4 flex-row items-end justify-between px-5">
        <View className="flex-1 pr-3">
          <Text style={BOLD} className="text-xl text-white">
            Build Your Agenda
          </Text>
          <Text style={MEDIUM} className="mt-1 text-xs text-white/50">
            Select sessions to personalize your schedule.
          </Text>
        </View>
        <View className="items-end rounded-xl bg-[#B974FF]/10 px-3 py-1.5">
          <Text style={BOLD} className="text-sm text-[#B974FF]">
            {selected.size}
          </Text>
          <Text
            style={MEDIUM}
            className="text-[9px] uppercase tracking-wide text-[#B974FF]/70"
          >
            selected
          </Text>
        </View>
      </View>

      {/* Day Tabs */}
      {!showSkeleton && days.length > 0 && (
        <DayTabs days={days} activeDay={activeDay} onChange={setActiveDay} />
      )}

      {/* Main List */}
      <View className="px-5">
        {showSkeleton ? (
          <>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </>
        ) : error && items.length === 0 ? (
          <View className="items-center rounded-2xl border border-red-500/20 bg-red-500/10 p-6">
            <Ionicons name="cloud-offline-outline" size={32} color="#F87171" />
            <Text style={BOLD} className="mt-3 text-sm text-white">
              Connection Error
            </Text>
            <Text
              style={MEDIUM}
              className="mt-1 text-center text-xs text-white/60"
            >
              {error}
            </Text>
            <Pressable
              onPress={load}
              className="mt-4 rounded-full bg-[#F87171] px-5 py-2"
            >
              <Text style={BOLD} className="text-xs text-[#1A0B2E]">
                Try Again
              </Text>
            </Pressable>
          </View>
        ) : visibleItems.length === 0 ? (
          <EmptyState
            icon="calendar-clear-outline"
            title="No Sessions"
            subtitle="There are no sessions scheduled for this day."
          />
        ) : (
          visibleItems.map((item) => (
            <AgendaCard
              key={item.id}
              item={item}
              selected={selected.has(item.id)}
              onToggle={() => toggle(item.id)}
            />
          ))
        )}
      </View>

      {/* Floating Save Bar */}
      {(dirty || saving) && (
        <View className="mx-5 mt-4 mb-2">
          <Pressable
            onPress={onSave}
            disabled={!token || !dirty || saving}
            className={`overflow-hidden rounded-2xl ${(!token || !dirty) && "opacity-50"}`}
          >
            <LinearGradient
              colors={["#B974FF", "#8B3FE8"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              className="flex-row items-center justify-center py-4"
            >
              {saving ? (
                <ActivityIndicator color="#1A0B2E" size="small" />
              ) : (
                <>
                  <Ionicons name="save-outline" size={18} color="#1A0B2E" />
                  <Text style={BOLD} className="ml-2 text-sm text-[#1A0B2E]">
                    Save Changes
                  </Text>
                </>
              )}
            </LinearGradient>
          </Pressable>
        </View>
      )}
    </View>
  );
}
