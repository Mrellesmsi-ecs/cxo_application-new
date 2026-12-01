import React, { useMemo, useState } from "react";
import {
  Image,
  ImageSourcePropType,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

// ---------- Types & data ----------

const TIERS = ["Platinum", "Gold", "Silver", "Bronze", "Exhibitor"] as const;
const FILTERS = ["All Sponsors", ...TIERS] as const;

// Same accent and fonts as the home screen
const ACCENT = "#B974FF";
const MEDIUM = { fontFamily: "Poppins_500Medium" };
const BOLD = { fontFamily: "Poppins_700Bold" };

export type SponsorTier = (typeof TIERS)[number];
type SponsorFilter = (typeof FILTERS)[number];

export type Sponsor = {
  id: string;
  name: string;
  tier: SponsorTier;
  /** e.g. require("../../assets/images/logo.png") or { uri: "https://..." } */
  logo?: ImageSourcePropType;
};

// Placeholder data: replace with your real sponsors or API results
const SAMPLE_SPONSORS: Sponsor[] = [
  { id: "1", name: "Sample Sponsor A", tier: "Platinum" },
  { id: "2", name: "Sample Sponsor B", tier: "Platinum" },
  { id: "3", name: "Sample Sponsor C", tier: "Gold" },
  { id: "4", name: "Sample Sponsor D", tier: "Silver" },
  { id: "5", name: "Sample Sponsor E", tier: "Bronze" },
  { id: "6", name: "Sample Sponsor F", tier: "Exhibitor" },
];

// ---------- Filter chips ----------

type FilterGroupProps = {
  selected: SponsorFilter;
  onSelect: (filter: SponsorFilter) => void;
};

function FilterGroup({ selected, onSelect }: FilterGroupProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
    >
      {FILTERS.map((filter) => {
        const active = filter === selected;
        return (
          <Pressable
            key={filter}
            onPress={() => onSelect(filter)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            className={`h-10 items-center justify-center rounded-2xl border px-4 active:opacity-70 ${
              active ? "border-[#B974FF] bg-[#3B1A6B]" : "border-white/10 bg-[#1A1524]"
            }`}
          >
            <Text style={MEDIUM} className="text-xs text-white">
              {filter}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

// ---------- Sponsor card ----------

function SponsorCard({ name, tier, logo }: Sponsor) {
  return (
    <View className="w-1/2 p-1.5">
      <View className="overflow-hidden rounded-2xl border border-white/10 bg-[#1A1524]">
        <View className="h-24 items-center justify-center bg-[#3B1A6B] p-3">
          {logo ? (
            <Image
              source={logo}
              resizeMode="contain"
              accessibilityLabel={name}
              style={{ width: "100%", height: "100%" }}
            />
          ) : (
            <Ionicons name="business-outline" size={36} color={ACCENT} />
          )}
        </View>
        <View className="p-3">
          <Text style={BOLD} numberOfLines={1} className="text-sm text-white">
            {name}
          </Text>
          <View className="mt-1 flex-row items-center">
            <Ionicons name="ribbon-outline" size={14} color={ACCENT} />
            <Text style={MEDIUM} className="ml-2 text-xs text-white/70">
              {tier}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

// ---------- Section ----------

type SponsorsProps = {
  sponsors?: Sponsor[];
};

export default function Sponsors({
  sponsors = SAMPLE_SPONSORS,
}: SponsorsProps) {
  const [selected, setSelected] = useState<SponsorFilter>("All Sponsors");

  const visible = useMemo(
    () =>
      selected === "All Sponsors"
        ? sponsors
        : sponsors.filter((sponsor) => sponsor.tier === selected),
    [selected, sponsors],
  );

  return (
    <View className="w-full">
      {/* Same header style as the other home sections */}
      <View className="mb-3 mt-6 flex-row items-center justify-between px-5">
        <Text style={BOLD} className="text-lg text-white">
          Sponsors
        </Text>
        <Pressable
          onPress={() => setSelected("All Sponsors")}
          hitSlop={10}
          className="flex-row items-center"
        >
          <Text style={MEDIUM} className="mr-1 text-sm text-[#B974FF]">
            See All
          </Text>
          <Ionicons name="chevron-forward" size={14} color={ACCENT} />
        </Pressable>
      </View>

      <FilterGroup selected={selected} onSelect={setSelected} />

      <View className="mt-2 flex-row flex-wrap px-2.5">
        {visible.length > 0 ? (
          visible.map((sponsor) => (
            <SponsorCard key={sponsor.id} {...sponsor} />
          ))
        ) : (
          <View className="w-full p-1.5">
            <View className="rounded-2xl border border-white/10 bg-[#1A1524] p-4">
              <Text style={MEDIUM} className="text-center text-xs text-white/60">
                No {selected} sponsors yet.
              </Text>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}