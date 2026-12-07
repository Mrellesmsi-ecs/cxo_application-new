import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  ActivityIndicator,
  Animated,
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import { getBrands, BrandDto, SponsorTier } from "../../services/api";
import { EVENT_ID } from "../../constants/theme";
// --------------------------------------------------
// CONSTANTS
// --------------------------------------------------

const TIERS: SponsorTier[] = [
  "Platinum",
  "Gold",
  "Silver",
  "Bronze",
  "Exhibitor",
];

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

const ACCENT = "#B974FF";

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
// MAIN SPONSORS COMPONENT
// --------------------------------------------------

export default function Sponsors({
  eventId = EVENT_ID,
  token,
  sponsors: initialSponsors,
}: SponsorsProps) {
  const [selected, setSelected] = useState<SponsorFilter>("All Sponsors");

  const [brands, setBrands] = useState<Sponsor[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [expanded, setExpanded] = useState(false);
  const [isExpanding, setIsExpanding] = useState(false);

  const [retryCount, setRetryCount] = useState(0);

  const expandTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ------------------------------------------------
  // FETCH SPONSORS
  // ------------------------------------------------

  useEffect(() => {
    let mounted = true;

    const fetchSponsors = async () => {
      if (initialSponsors) {
        setBrands(initialSponsors);
        setLoading(false);
        setError(null);
        setExpanded(false);
        setIsExpanding(false);
        return;
      }

      if (!eventId) {
        setBrands([]);
        setLoading(false);
        setError("Event ID is required.");
        return;
      }

      try {
        setLoading(true);
        setError(null);
        setExpanded(false);
        setIsExpanding(false);

        const result = await getBrands(eventId, undefined, token);

        if (mounted) {
          setBrands(result);
        }
      } catch (err) {
        console.error("Failed to fetch sponsors:", err);

        if (mounted) {
          setError("Unable to load sponsors. Please try again.");
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    fetchSponsors();

    return () => {
      mounted = false;
    };
  }, [eventId, token, initialSponsors, retryCount]);

  // ------------------------------------------------
  // CLEAN UP EXPANSION TIMER
  // ------------------------------------------------

  useEffect(() => {
    return () => {
      if (expandTimeoutRef.current) {
        clearTimeout(expandTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    // Wait 1 second before loading sponsors so it doesn't crash the dev server alongside other requests
    const timer = setTimeout(() => {
      // your fetch logic here
    }, 1000);
    return () => clearTimeout(timer);
  }, []);

  // ------------------------------------------------
  // SORT SPONSORS BY TIER
  // ------------------------------------------------

  const sortedSponsors = useMemo(() => {
    return [...brands].sort((a, b) => {
      const aIndex = TIERS.indexOf(a.tier as SponsorTier);
      const bIndex = TIERS.indexOf(b.tier as SponsorTier);

      const safeAIndex = aIndex === -1 ? TIERS.length : aIndex;
      const safeBIndex = bIndex === -1 ? TIERS.length : bIndex;

      return safeAIndex - safeBIndex;
    });
  }, [brands]);

  // ------------------------------------------------
  // FILTER SPONSORS
  // ------------------------------------------------

  const filteredSponsors = useMemo(() => {
    if (selected === "All Sponsors") {
      return sortedSponsors;
    }

    return sortedSponsors.filter((sponsor) => sponsor.tier === selected);
  }, [sortedSponsors, selected]);

  // ------------------------------------------------
  // PAGINATION
  // ------------------------------------------------

  const visibleSponsors = expanded
    ? filteredSponsors
    : filteredSponsors.slice(0, PAGE_SIZE);

  const hasMore = filteredSponsors.length > PAGE_SIZE;

  // ------------------------------------------------
  // FILTER HANDLER
  // ------------------------------------------------

  const handleFilterChange = useCallback((filter: SponsorFilter) => {
    if (expandTimeoutRef.current) {
      clearTimeout(expandTimeoutRef.current);
      expandTimeoutRef.current = null;
    }

    setIsExpanding(false);
    setExpanded(false);
    setSelected(filter);
  }, []);

  // ------------------------------------------------
  // SEE MORE / SEE LESS HANDLER
  // ------------------------------------------------

  const handleExpandToggle = useCallback(() => {
    // Collapse immediately
    if (expanded || isExpanding) {
      if (expandTimeoutRef.current) {
        clearTimeout(expandTimeoutRef.current);
        expandTimeoutRef.current = null;
      }

      setExpanded(false);
      setIsExpanding(false);
      return;
    }

    // Show animated skeletons
    setIsExpanding(true);

    // Reveal all sponsors after 900ms
    expandTimeoutRef.current = setTimeout(() => {
      setExpanded(true);
      setIsExpanding(false);
      expandTimeoutRef.current = null;
    }, EXPAND_DELAY);
  }, [expanded, isExpanding]);

  // ------------------------------------------------
  // RETRY HANDLER
  // ------------------------------------------------

  const handleRetry = useCallback(() => {
    setRetryCount((previous) => previous + 1);
  }, []);

  // ------------------------------------------------
  // LOADING STATE
  // ------------------------------------------------

  if (loading) {
    return (
      <View className="items-center justify-center py-10">
        <ActivityIndicator size="large" color={ACCENT} />

        <Text
          className="mt-3"
          style={{
            fontFamily: FONT.regular,
            fontSize: 12,
            color: "#B8B8C5",
          }}
        >
          Loading sponsors...
        </Text>
      </View>
    );
  }

  // ------------------------------------------------
  // ERROR STATE
  // ------------------------------------------------

  if (error) {
    return (
      <View className="items-center justify-center px-6 py-10">
        <Ionicons name="alert-circle-outline" size={34} color="#EF7777" />

        <Text
          className="mt-3 text-center"
          style={{
            fontFamily: FONT.medium,
            fontSize: 13,
            color: "#FFFFFF",
          }}
        >
          {error}
        </Text>

        <Pressable
          onPress={handleRetry}
          className="mt-4 rounded-full bg-purple-600 px-5 py-2.5"
        >
          <Text
            style={{
              fontFamily: FONT.medium,
              fontSize: 11,
              color: "#FFFFFF",
            }}
          >
            Try Again
          </Text>
        </Pressable>
      </View>
    );
  }

  // ------------------------------------------------
  // EMPTY STATE
  // ------------------------------------------------

  if (brands.length === 0) {
    return (
      <View className="items-center justify-center py-10">
        <Ionicons name="business-outline" size={36} color="#888899" />

        <Text
          className="mt-3"
          style={{
            fontFamily: FONT.regular,
            fontSize: 12,
            color: "#B8B8C5",
          }}
        >
          No sponsors available yet.
        </Text>
      </View>
    );
  }

  // ------------------------------------------------
  // MAIN UI
  // ------------------------------------------------

  return (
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
            {filteredSponsors.length}{" "}
            {filteredSponsors.length === 1 ? "Sponsor" : "Sponsors"}
          </Text>
        </View>
      </View>

      {/* FILTERS */}
      <FilterGroup selected={selected} onSelect={handleFilterChange} />

      {/* SPONSOR GRID */}
      {isExpanding ? (
        <SponsorSkeletonGrid />
      ) : (
        <View className="flex-row flex-wrap">
          {visibleSponsors.map((sponsor, index) => (
            <SponsorCard
              key={sponsor.id ?? `${sponsor.name}-${index}`}
              sponsor={sponsor}
            />
          ))}
        </View>
      )}

      {/* SEE MORE / SEE LESS */}
      {hasMore && !isExpanding && (
        <ExpandButton expanded={expanded} onPress={handleExpandToggle} />
      )}
    </View>
  );
}
