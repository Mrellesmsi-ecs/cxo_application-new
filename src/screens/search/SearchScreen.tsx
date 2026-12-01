import React, { useState } from "react";
import { Pressable, Text, TextInput, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Layout from "../../components/layout/Layout";

type Category = {
  label: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  colors: readonly [string, string];
};

const CATEGORIES: Category[] = [
  { label: "Featured", icon: "star", colors: ["#9CA3AF", "#1F2937"] },
  { label: "Live Sports", icon: "football", colors: ["#7C3AED", "#172554"] },
  { label: "Action", icon: "flash", colors: ["#FB923C", "#431407"] },
  { label: "Sci-Fi", icon: "planet", colors: ["#2DD4BF", "#042F2E"] },
  { label: "Comedy", icon: "happy", colors: ["#6EE7B7", "#064E3B"] },
  { label: "Drama", icon: "film", colors: ["#38BDF8", "#082F49"] },
  { label: "Kids & Family", icon: "balloon", colors: ["#F9A8D4", "#831843"] },
  { label: "Romance", icon: "heart", colors: ["#FB7185", "#4C0519"] },
  { label: "Horror", icon: "skull", colors: ["#F59E0B", "#291303"] },
  { label: "Thriller", icon: "eye", colors: ["#94A3B8", "#0F172A"] },
  { label: "Mystery", icon: "search", colors: ["#A7C4BC", "#16302B"] },
];

const COLUMNS = 3;
const SIDE = 16;
const GAP = 12;

export default function SearchScreen() {
  const { width } = useWindowDimensions();
  const [query, setQuery] = useState("");

  const cardWidth = Math.floor((width - SIDE * 2 - GAP * (COLUMNS - 1)) / COLUMNS);
  const cardHeight = Math.round(cardWidth * 1.5);

  const text = query.trim().toLowerCase();
  const visible = CATEGORIES.filter((c) => c.label.toLowerCase().includes(text));

  return (
    <Layout
      scroll
      edges={["top", "left", "right"]}
      padded={false}
      className="bg-black"
      statusBarStyle="light"
      contentClassName="pb-8"
    >
      <View style={{ paddingHorizontal: SIDE }}>
        <Text className="pt-2 text-4xl font-bold text-white">Search</Text>

        {/* Search bar */}
        <View className="mt-4 h-12 flex-row items-center rounded-full bg-[#1C1C1E] px-4">
          <Ionicons name="search" size={20} color="#FFFFFF" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Shows, Movies, and More"
            placeholderTextColor="#8E8E93"
            returnKeyType="search"
            autoCorrect={false}
            className="mx-3 h-full flex-1 text-white"
            style={{ fontSize: 16 }}
          />
          {query ? (
            <Pressable onPress={() => setQuery("")} hitSlop={10} accessibilityLabel="Clear search">
              <Ionicons name="close-circle" size={20} color="#8E8E93" />
            </Pressable>
          ) : (
            <Ionicons name="mic-outline" size={20} color="#FFFFFF" />
          )}
        </View>

        {/* Category grid */}
        <View className="mt-5 flex-row flex-wrap" style={{ gap: GAP }}>
          {visible.map((category) => (
            <Pressable
              key={category.label}
              accessibilityRole="button"
              accessibilityLabel={category.label}
              style={{ width: cardWidth, height: cardHeight }}
              className="overflow-hidden rounded-xl border border-white/15 active:opacity-70"
            >
              <LinearGradient colors={category.colors} style={{ flex: 1 }}>
                {/* Icon stands in for the artwork */}
                <View className="flex-1 items-center justify-center">
                  <Ionicons name={category.icon} size={cardWidth * 0.45} color="rgba(0,0,0,0.45)" />
                </View>
                <Text numberOfLines={2} className="px-2 pb-2 text-base font-bold text-white">
                  {category.label}
                </Text>
              </LinearGradient>
            </Pressable>
          ))}
        </View>

        {visible.length === 0 && (
          <Text className="mt-8 text-center text-white/60">No results for “{query.trim()}”</Text>
        )}
      </View>
    </Layout>
  );
}