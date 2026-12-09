import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import AsyncBoundary from "../../components/common/AsyncBoundary";
import { EVENT_ID } from "../../constants/theme";
import { useAsync } from "../../hooks/useAsync";
import { useAuth } from "../../hooks/useAuth";
import {
  getBrands,
  TIERS,
  type BrandDto,
  type SponsorTier,
} from "../../services/api";

// --------------------------------------------------
// CONSTANTS
// --------------------------------------------------

const FILTERS = ["All Sponsors", ...TIERS] as const;

type SponsorFilter = (typeof FILTERS)[number];

export type Sponsor = BrandDto;

type SponsorsProps = {
  eventId?: string | number;
  token?: string;
  sponsors?: Sponsor[];
};

// 3 columns, so a multiple of 3 keeps the last row full
const PAGE_SIZE = 9;
const EXPAND_DELAY = 900;
// Logo card height: raise it for bigger cards, lower it for smaller ones
const CARD_HEIGHT = 80;

const FONT = {
  regular: "Poppins_400Regular",
  medium: "Poppins_500Medium",
  semibold: "Poppins_600SemiBold",
  bold: "Poppins_700Bold",
};

// --------------------------------------------------
// FILTER BUTTONS
// --------------------------------------------------

type FilterGroupProps = {
  selected: SponsorFilter;
  onSelect: (filter: SponsorFilter) => void;
};

function FilterGroup({ selected, onSelect }: FilterGroupProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{
        paddingHorizontal: 16,
        paddingVertical: 12,
        gap: 8,
      }}
    >
      {FILTERS.map((filter) => {
        const active = selected === filter;

        return (
          <Pressable
            key={filter}
            onPress={() => onSelect(filter)}
            className={`rounded-full border px-4 py-2 ${
              active
                ? "border-purple-400 bg-purple-600"
                : "border-white/10 bg-white/5"
            }`}
          >
            <Text
              style={{
                fontFamily: active ? FONT.semibold : FONT.medium,
                fontSize: 11,
                color: active ? "#FFFFFF" : "#B8B8C5",
              }}
            >
              {filter}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

// --------------------------------------------------
// SPONSOR CARD
// --------------------------------------------------

type SponsorCardProps = {
  sponsor: Sponsor;
};

function SponsorCard({ sponsor }: SponsorCardProps) {
  return (
    <View className="w-1/3 p-1">
      <View
        style={{ height: CARD_HEIGHT }}
        className="overflow-hidden rounded-xl border border-white/10 bg-white"
      >
        <View className="flex-1 items-center justify-center bg-white p-3">
          {sponsor.logo ? (
            <Image
              source={sponsor.logo}
              resizeMode="contain"
              accessibilityLabel={`${sponsor.name} logo`}
              style={{
                width: "100%",
                height: "100%",
              }}
            />
          ) : (
            <Ionicons name="business-outline" size={28} color="#999999" />
          )}
        </View>
      </View>
    </View>
  );
}

// --------------------------------------------------
// ANIMATED SKELETON CARD
// --------------------------------------------------

function SponsorSkeletonCard() {
  const opacity = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 650,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.4,
          duration: 650,
          useNativeDriver: true,
        }),
      ]),
    );

    animation.start();

    return () => {
      animation.stop();
    };
  }, [opacity]);

  return (
    <View className="w-1/3 p-1">
      <View
        style={{ height: CARD_HEIGHT }}
        className="overflow-hidden rounded-xl border border-gray-100 bg-white"
      >
        <View className="flex-1 items-center justify-center bg-white p-3">
          <Animated.View
            style={{
              opacity,
              width: "75%",
              height: "65%",
              borderRadius: 12,
              backgroundColor: "#EAEAEA",
            }}
          />
        </View>
      </View>
    </View>
  );
}

// --------------------------------------------------
// SKELETON GRID
// --------------------------------------------------

function SponsorSkeletonGrid() {
  return (
    <View className="flex-row flex-wrap">
      {Array.from({ length: PAGE_SIZE }).map((_, index) => (
        <SponsorSkeletonCard key={`skeleton-${index}`} />
      ))}
    </View>
  );
}

// --------------------------------------------------
// SEE MORE / SEE LESS BUTTON
// --------------------------------------------------

type ExpandButtonProps = {
  expanded: boolean;
  onPress: () => void;
};

function ExpandButton({ expanded, onPress }: ExpandButtonProps) {
  return (
    <View className="items-center pb-5 pt-4">
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={
          expanded ? "See less sponsors" : "See more sponsors"
        }
        accessibilityState={{ expanded }}
        style={({ pressed }) => ({
          opacity: pressed ? 0.8 : 1,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        })}
      >
        <LinearGradient
          colors={["#6E36A8", "#4A237B", "#351A5B"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{
            minHeight: 36,
            paddingHorizontal: 20,
            borderRadius: 20,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 1,
            borderColor: "rgba(185,116,255,0.3)",
          }}
        >
          <Text
            style={{
              fontFamily: FONT.medium,
              fontSize: 11,
              color: "#FFFFFF",
            }}
          >
            {expanded ? "See Less" : "See More"}
          </Text>

          <Ionicons
            name={expanded ? "chevron-up" : "chevron-down"}
            size={13}
            color="#FFFFFF"
            style={{ marginLeft: 6 }}
          />
        </LinearGradient>
      </Pressable>
    </View>
  );
}

// --------------------------------------------------
// SEE MORE STATE
// --------------------------------------------------

type ExpandState = "collapsed" | "expanding" | "expanded";

function useExpandable() {
  const [state, setState] = useState<ExpandState>("collapsed");

  // Shows skeletons briefly before revealing everything
  useEffect(() => {
    if (state !== "expanding") return;
    const timer = setTimeout(() => setState("expanded"), EXPAND_DELAY);
    return () => clearTimeout(timer);
  }, [state]);

  return {
    isExpanded: state === "expanded",
    isExpanding: state === "expanding",
    toggle: () =>
      setState((s) => (s === "collapsed" ? "expanding" : "collapsed")),
    collapse: () => setState("collapsed"),
  };
}

// --------------------------------------------------
// MAIN SPONSORS COMPONENT
// --------------------------------------------------

const byTier = (a: Sponsor, b: Sponsor) =>
  TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier);

export default function Sponsors({
  eventId = EVENT_ID,
  token,
  sponsors: initialSponsors,
}: SponsorsProps) {
  const { user } = useAuth();
  const authToken = token ?? user?.token;

  const { data, loading, error, reload } = useAsync(
    async () =>
      initialSponsors ?? getBrands(eventId, undefined, undefined, authToken),
    [eventId, authToken, initialSponsors],
  );

  const [selected, setSelected] = useState<SponsorFilter>("All Sponsors");
  const { isExpanded, isExpanding, toggle, collapse } = useExpandable();

  const sponsors = useMemo(() => [...(data ?? [])].sort(byTier), [data]);

  const filtered =
    selected === "All Sponsors"
      ? sponsors
      : sponsors.filter((sponsor) => sponsor.tier === selected);

  const visible = isExpanded ? filtered : filtered.slice(0, PAGE_SIZE);

  const selectFilter = (filter: SponsorFilter) => {
    collapse();
    setSelected(filter);
  };

  return (
    <AsyncBoundary
      loading={loading}
      error={error}
      isEmpty={sponsors.length === 0}
      emptyText="No sponsors available yet."
      onRetry={reload}
    >
      <View className="w-full">
        {/* HEADER */}
        <View className="flex-row items-center justify-between px-4 py-5">
          <View>
            <Text
              style={{
                fontFamily: FONT.bold,
                fontSize: 18,
                color: "#FFFFFF",
              }}
            >
              Our Sponsors
            </Text>

            <Text
              style={{
                fontFamily: FONT.regular,
                fontSize: 11,
                color: "#A5A5B5",
                marginTop: 3,
              }}
            >
              {filtered.length} {filtered.length === 1 ? "Sponsor" : "Sponsors"}
            </Text>
          </View>
        </View>

        {/* FILTERS */}
        <FilterGroup selected={selected} onSelect={selectFilter} />

        {/* SPONSOR GRID */}
        {isExpanding ? (
          <SponsorSkeletonGrid />
        ) : (
          <View className="flex-row flex-wrap">
            {visible.map((sponsor) => (
              <SponsorCard key={sponsor.id} sponsor={sponsor} />
            ))}
          </View>
        )}

        {/* SEE MORE / SEE LESS */}
        {filtered.length > PAGE_SIZE && !isExpanding && (
          <ExpandButton expanded={isExpanded} onPress={toggle} />
        )}
      </View>
    </AsyncBoundary>
  );
}
