import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Animated,
  Easing,
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  View,
  type ListRenderItemInfo,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BoothCard } from "@/components/ui/BoothCard";
import { ACCENT, BOLD, MEDIUM } from "@/constants/theme";
import { useBoothPassport, type BoothFilter } from "@/hooks/useBoothPassport";
import type { BoothAttendanceRecord } from "@/services/api";

// ---------------------------------------------------------------------------
// Constants & Helpers (DRY)
// ---------------------------------------------------------------------------

const INITIAL_VISIBLE_COUNT = 8;
const SKELETON_ITEM_COUNT = 6;
const EXPAND_SKELETON_DELAY_MS = 450;

const FILTERS: { key: BoothFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "visited", label: "Visited" },
  { key: "not-visited", label: "Not visited" },
];

const EMPTY_COPY: Record<BoothFilter, string> = {
  all: "No booths have been listed for this event yet.",
  visited: "You haven't visited a booth yet. Scan a booth QR code to start.",
  "not-visited": "You've visited every booth. Nice work!",
};

const keyExtractor = (booth: BoothAttendanceRecord) => booth.id;

// ---------------------------------------------------------------------------
// Skeleton Primitives
// ---------------------------------------------------------------------------

function usePulseAnimation() {
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.9,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.45,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return pulse;
}

function SkeletonBlock({
  pulse,
  className,
}: {
  pulse: Animated.Value;
  className: string;
}) {
  return (
    <Animated.View
      style={{ opacity: pulse }}
      className={`bg-white/10 ${className}`}
    />
  );
}

function BoothCardSkeleton({ pulse }: { pulse: Animated.Value }) {
  return (
    <View className="mb-3 flex-row items-center rounded-2xl bg-[#1A1524] p-4">
      {/* Avatar Square */}
      <SkeletonBlock pulse={pulse} className="h-12 w-12 rounded-xl" />

      {/* Title + Subtitle */}
      <View className="mx-3 flex-1 justify-center">
        <SkeletonBlock pulse={pulse} className="h-4 w-28 rounded-md" />
        <SkeletonBlock pulse={pulse} className="mt-2 h-3 w-36 rounded-md" />
      </View>

      {/* Right Status Circle */}
      <SkeletonBlock pulse={pulse} className="h-6 w-6 rounded-full" />
    </View>
  );
}

function BoothListSkeleton() {
  const pulse = usePulseAnimation();

  return (
    <View className="px-5 pt-1">
      {Array.from({ length: SKELETON_ITEM_COUNT }).map((_, index) => (
        <BoothCardSkeleton key={`skeleton-${index}`} pulse={pulse} />
      ))}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Sub-Components
// ---------------------------------------------------------------------------

function FilterTab({
  label,
  count,
  active,
  onPress,
}: {
  label: string;
  count: number;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`${label}, ${count} booths`}
      className={`h-11 flex-1 items-center justify-center rounded-full ${
        active ? "bg-[#B974FF]" : ""
      }`}
    >
      <Text
        style={BOLD}
        className={`text-[12px] ${active ? "text-[#1A0B2E]" : "text-white/60"}`}
      >
        {label} {count}
      </Text>
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Main Screen
// ---------------------------------------------------------------------------

export function BoothScreen({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<BoothAttendanceRecord>>(null);
  const expandTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isExpanded, setIsExpanded] = useState(false);
  const [isExpanding, setIsExpanding] = useState(false);

  const {
    booths,
    counts,
    filter,
    setFilter,
    loading,
    refreshing,
    refresh,
    error,
  } = useBoothPassport();

  const progress = counts.all ? counts.visited / counts.all : 0;

  useEffect(() => {
    return () => {
      if (expandTimerRef.current) clearTimeout(expandTimerRef.current);
    };
  }, []);

  const handleFilterChange = useCallback(
    (nextFilter: BoothFilter) => {
      if (nextFilter === filter) return;
      if (expandTimerRef.current) clearTimeout(expandTimerRef.current);
      setIsExpanded(false);
      setIsExpanding(false);
      setFilter(nextFilter);
    },
    [filter, setFilter],
  );

  const visibleBooths = useMemo(() => {
    if (isExpanded) return booths;
    return booths.slice(0, INITIAL_VISIBLE_COUNT);
  }, [booths, isExpanded]);

  const hasMoreThanInitial = booths.length > INITIAL_VISIBLE_COUNT;

  const handleToggleExpand = useCallback(() => {
    if (isExpanded) {
      if (expandTimerRef.current) clearTimeout(expandTimerRef.current);
      setIsExpanding(false);
      setIsExpanded(false);
      listRef.current?.scrollToOffset({ offset: 0, animated: true });
      return;
    }

    setIsExpanding(true);
    expandTimerRef.current = setTimeout(() => {
      setIsExpanded(true);
      setIsExpanding(false);
    }, EXPAND_SKELETON_DELAY_MS);
  }, [isExpanded]);

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<BoothAttendanceRecord>) => (
      <BoothCard booth={item} />
    ),
    [],
  );

  const isShowingSkeleton = loading || isExpanding;
  const ListFooter = useCallback(
    () =>
      hasMoreThanInitial ? (
        <Pressable
          onPress={handleToggleExpand}
          accessibilityRole="button"
          accessibilityLabel={
            isExpanded ? "See less booths" : "See more booths"
          }
          className="mt-2 h-12 flex-row items-center justify-center rounded-full bg-[#1A1524] px-5 active:opacity-80"
        >
          <Text style={BOLD} className="text-[13px] text-[#B974FF]">
            {isExpanded
              ? "See less"
              : `See more (${booths.length - INITIAL_VISIBLE_COUNT})`}
          </Text>
          <Ionicons
            name={isExpanded ? "chevron-up" : "chevron-down"}
            size={16}
            color="#B974FF"
            style={{ marginLeft: 6 }}
          />
        </Pressable>
      ) : undefined,
    [hasMoreThanInitial, isExpanded, handleToggleExpand, booths.length],
  );
  return (
    <View className="flex-1 bg-[#0D0A14]" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="h-14 flex-row items-center px-5">
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Back"
          className="h-11 w-11 items-center justify-center rounded-full bg-[#1A1524]"
        >
          <Ionicons name="chevron-back" size={22} color="#FFF" />
        </Pressable>
        <Text style={BOLD} className="ml-3 text-lg text-white">
          Exhibit passport
        </Text>
      </View>

      {/* Progress & Filters */}
      <View className="px-5 pb-3 pt-2">
        <View className="rounded-2xl bg-[#1A1524] p-4">
          <View className="flex-row items-end justify-between">
            <Text style={BOLD} className="text-2xl text-white">
              {counts.visited}
              <Text style={MEDIUM} className="text-sm text-white/50">
                {"  "}of {counts.all} booths
              </Text>
            </Text>
            <Text style={BOLD} className="text-sm text-[#B974FF]">
              {Math.floor(progress * 100)}%
            </Text>
          </View>
          <View className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
            <View
              className="h-2 rounded-full bg-[#B974FF]"
              style={{ width: `${progress * 100}%` }}
            />
          </View>
        </View>

        <View className="mt-3 flex-row rounded-full bg-[#1A1524] p-1">
          {FILTERS.map(({ key, label }) => (
            <FilterTab
              key={key}
              label={label}
              count={counts[key]}
              active={filter === key}
              onPress={() => handleFilterChange(key)}
            />
          ))}
        </View>

        {error && counts.all > 0 && (
          <Text style={MEDIUM} className="mt-3 text-[12px] text-[#F87171]">
            Couldn't refresh. Pull down to try again.
          </Text>
        )}
      </View>

      {/* Content */}
      {isShowingSkeleton ? (
        <BoothListSkeleton />
      ) : (
        <FlatList
          ref={listRef}
          data={visibleBooths}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingBottom: insets.bottom + 32,
          }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              tintColor={ACCENT}
              colors={[ACCENT]}
            />
          }
          ListFooterComponent={ListFooter}
          ListEmptyComponent={
            <View className="items-center px-6 py-12">
              <Ionicons
                name={error ? "cloud-offline-outline" : "storefront-outline"}
                size={32}
                color={error ? "#F87171" : ACCENT}
              />
              <Text
                style={MEDIUM}
                className="mt-3 text-center text-[13px] leading-5 text-white/60"
              >
                {error ?? EMPTY_COPY[filter]}
              </Text>
              {error && (
                <Pressable
                  onPress={refresh}
                  accessibilityRole="button"
                  className="mt-5 h-11 justify-center rounded-full bg-[#B974FF] px-6"
                >
                  <Text style={BOLD} className="text-[13px] text-[#1A0B2E]">
                    Try again
                  </Text>
                </Pressable>
              )}
            </View>
          }
        />
      )}
    </View>
  );
}
