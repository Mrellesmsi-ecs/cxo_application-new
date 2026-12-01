import React, { useEffect, useRef, useState } from "react";
import {
  Animated as RNAnimated,
  Image,
  LayoutChangeEvent,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
  ImageSourcePropType,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  SharedValue,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";


export type Speaker = {
  id: string | number;
  name: string;
  title?: string;
  image: ImageSourcePropType;
  bio?: string;
};

// Same accent and fonts as the home screen
const ACCENT = "#B974FF";
const MEDIUM = { fontFamily: "Poppins_500Medium" };
const BOLD = { fontFamily: "Poppins_700Bold" };

type Metrics = {
  large: number;
  gap: number;
  step: number;
  height: number;
  lefts: number[]; // left edge of each visible position
  widths: number[]; // card width at each position
};

// Phones show large + small; wider screens show large + medium + small
function getMetrics(total: number): Metrics {
  const narrow = total < 600;
  const gap = narrow ? 12 : 24;
  const large = Math.round(narrow ? (total - gap) * 0.75 : (total - gap * 2) * 0.52);
  const medium = Math.round((total - gap * 2) * 0.32);
  const widths = narrow
    ? [large, total - large - gap]
    : [large, medium, total - large - medium - gap * 2];

  const lefts = [0];
  widths.forEach((w, i) => lefts.push(lefts[i] + w + gap));
  widths.push(0); // just off-screen

  return { large, gap, step: large + gap, height: narrow ? 260 : 450, lefts, widths };
}

type CardProps = {
  speaker: Speaker;
  index: number;
  isLast: boolean;
  scrollX: SharedValue<number>;
  metrics: Metrics;
  onPress: () => void;
};

// "Jimmy Go" -> "JG", "Kiran Babu Inala" -> "KI"
function getInitials(name: string) {
  const words = name.trim().split(/[\s_-]+/).filter(Boolean);
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (first + last).toUpperCase();
}

function SpeakerCard({ speaker, index, isLast, scrollX, metrics, onPress }: CardProps) {
  const { large, gap, step, height, lefts, widths } = metrics;

  const cardStyle = useAnimatedStyle(() => {
    // 0 = active, 1 = next, -1 = just left (fractions while dragging)
    const position = index - scrollX.value / step;
    let x = 0;
    let width = 0;

    if (position < 0) {
      // Leaving: stay pinned to the left edge and shrink
      width = Math.max(0, (1 + position) * step - gap);
    } else {
      const i = Math.min(Math.floor(position), widths.length - 2);
      const t = Math.min(position - i, 1);
      x = lefts[i] + (lefts[i + 1] - lefts[i]) * t;
      width = widths[i] + (widths[i + 1] - widths[i]) * t;
    }

    // Hide fully collapsed cards so their border doesn't leave a thin line
    return { width, opacity: width < 2 ? 0 : 1, transform: [{ translateX: x - position * step }] };
  });

  // 1 when active, 0 once a full card away; fades while dragging
  const photoStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - Math.abs(index - scrollX.value / step)),
  }));

  const initialsStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.abs(index - scrollX.value / step)),
  }));

  const captionStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - Math.abs(index - scrollX.value / step) * 2),
  }));

  return (
    <View style={{ width: large, height, marginRight: isLast ? 0 : gap }}>
      <Animated.View style={[{ height }, cardStyle]}>
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={speaker.name}
          className="flex-1 items-center overflow-hidden rounded-3xl border border-white/10 bg-[#1A1524]"
        >
          {/* Initials: shown while the card is not active */}
          <Animated.View
            style={[{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }, initialsStyle]}
          >
            <View className="flex-1 items-center justify-center">
              <View className="h-16 w-16 items-center justify-center rounded-full bg-[#3B1A6B]">
                <Text style={BOLD} className="text-xl text-[#B974FF]">
                  {getInitials(speaker.name)}
                </Text>
              </View>
            </View>
          </Animated.View>

          {/* Photo: revealed as the card becomes active */}
          <Animated.View style={[{ width: large, height }, photoStyle]}>
            <Image
              source={speaker.image}
              resizeMode="cover"
              style={{ width: large, height }}
            />
          </Animated.View>

          <Animated.View
            style={[{ position: "absolute", bottom: 0, width: large }, captionStyle]}
          >
            <View className="items-center bg-black/40 px-4 py-4">
              <Text style={BOLD} numberOfLines={1} className="text-xl text-white">
                {speaker.name}
              </Text>
              {speaker.title ? (
                <Text style={MEDIUM} numberOfLines={1} className="text-sm text-white/80">
                  {speaker.title}
                </Text>
              ) : null}
            </View>
          </Animated.View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

// ---------- Pieces used by the speaker screen ----------

// Set above 0 (e.g. 60) to leave part of the page visible above the panel
const TOP_GAP = 0;

type RoundButtonProps = {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  onPress: () => void;
  color?: string;
};

function RoundButton({ icon, label, onPress, color = "#FFFFFF" }: RoundButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-[#1A1524] active:opacity-70"
    >
      <Ionicons name={icon} size={22} color={color} />
    </Pressable>
  );
}

type DetailProps = {
  speaker: Speaker;
  others: Speaker[];
  favorites: Speaker["id"][];
  onToggleFavorite: (id: Speaker["id"]) => void;
  onSelect: (speaker: Speaker) => void;
  onSeeAll: () => void;
};

function SpeakerDetail({ speaker, others, favorites, onToggleFavorite, onSelect, onSeeAll }: DetailProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [expanded, setExpanded] = useState(false);
  const bio = speaker.bio ?? "Biography coming soon.";
  const isLong = bio.length > 130;
  const cardWidth = Math.min(width * 0.68, 300);

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      bounces={false}
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
    >
      {/* Photo runs edge to edge */}
      <Image
        source={speaker.image}
        resizeMode="cover"
        style={{ width: "100%", height: Math.round(height * 0.42) }}
      />

      {/* Rounded panel overlapping the photo */}
      <View className="-mt-8 rounded-t-[32px] bg-[#0D0A14] pt-3">
        <View className="h-1 w-12 self-center rounded-full bg-white/25" />

        <View className="px-5 pt-4">
          <Text style={BOLD} className="text-2xl text-white">
            {speaker.name}
          </Text>
          {speaker.title ? (
            <Text style={MEDIUM} className="text-sm text-[#B974FF]">
              {speaker.title}
            </Text>
          ) : null}

          <Text style={BOLD} className="mt-4 text-base text-white">
            Biography
          </Text>
          <Text
            style={MEDIUM}
            numberOfLines={expanded ? undefined : 3}
            className="mt-1 text-sm leading-6 text-white/70"
          >
            {bio}
          </Text>
          {isLong ? (
            <Pressable onPress={() => setExpanded((v) => !v)} hitSlop={8} className="self-start">
              <Text style={MEDIUM} className="mt-1 text-sm text-white underline">
                {expanded ? "Show less" : "Read more"}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {others.length > 0 ? (
          <>
            <View className="mb-3 mt-6 flex-row items-center justify-between px-5">
              <Text style={BOLD} className="text-lg text-white">
                Other Speakers
              </Text>
              <Pressable onPress={onSeeAll} hitSlop={10} className="flex-row items-center">
                <Text style={MEDIUM} className="mr-1 text-sm text-[#B974FF]">
                  See All
                </Text>
                <Ionicons name="chevron-forward" size={14} color={ACCENT} />
              </Pressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
            >
              {others.map((other) => {
                const saved = favorites.includes(other.id);
                return (
                  <Pressable
                    key={other.id}
                    onPress={() => onSelect(other)}
                    accessibilityRole="button"
                    accessibilityLabel={other.name}
                    style={{ width: cardWidth }}
                    className="rounded-3xl border border-white/10 bg-[#1A1524] p-2 active:opacity-80"
                  >
                    <View className="overflow-hidden rounded-2xl">
                      <Image
                     source={other.image}
                        resizeMode="cover"
                        style={{ width: "100%", height: 150 }}
                      />
                      <View className="absolute right-2 top-2">
                        <RoundButton
                          icon={saved ? "heart" : "heart-outline"}
                          color={saved ? ACCENT : "#FFFFFF"}
                          label={saved ? "Remove from favorites" : "Add to favorites"}
                          onPress={() => onToggleFavorite(other.id)}
                        />
                      </View>
                    </View>
                    <View className="flex-row items-center px-2 pb-1 pt-3">
                      <View className="mr-2 flex-1">
                        <Text style={BOLD} numberOfLines={1} className="text-base text-white">
                          {other.name}
                        </Text>
                        {other.title ? (
                          <Text style={MEDIUM} numberOfLines={1} className="text-xs text-white/60">
                            {other.title}
                          </Text>
                        ) : null}
                      </View>
                      <View className="h-10 w-10 items-center justify-center rounded-full bg-[#B974FF]">
                        <Ionicons name="arrow-forward" size={18} color="#1A0B2E" />
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </>
        ) : null}
      </View>
    </ScrollView>
  );
}

// ---------- Slide-up screen: one speaker, or the full list ----------

type SheetContent =
  | { type: "all" }
  | { type: "speaker"; speaker: Speaker; fromAll: boolean };

type SheetProps = {
  content: SheetContent | null;
  speakers: Speaker[];
  onChange: (content: SheetContent | null) => void;
};

function SpeakerSheet({ content, speakers, onChange }: SheetProps) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const progress = useRef(new RNAnimated.Value(0)).current;
  const [favorites, setFavorites] = useState<Speaker["id"][]>([]);
  const visible = content !== null;

  // Slide up when opened
  useEffect(() => {
    if (!visible) return;
    RNAnimated.spring(progress, {
      toValue: 1,
      damping: 22,
      stiffness: 200,
      mass: 0.9,
      overshootClamping: true,
      useNativeDriver: true,
    }).start();
  }, [visible, progress]);

  // Slide down first, then remove
  const close = () => {
    RNAnimated.timing(progress, {
      toValue: 0,
      duration: 220,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) onChange(null);
    });
  };

  if (!content) return null;

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [height, 0],
  });

  const fromAll = content.type === "speaker" && content.fromAll;
  const goBack = fromAll ? () => onChange({ type: "all" }) : close;

  const toggleFavorite = (id: Speaker["id"]) =>
    setFavorites((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  return (
    <Modal transparent visible statusBarTranslucent animationType="none" onRequestClose={goBack}>
      <RNAnimated.View
        style={{ flex: 1, paddingTop: TOP_GAP, transform: [{ translateY }] }}
      >
        <View
          className={`flex-1 overflow-hidden bg-[#0D0A14] ${TOP_GAP ? "rounded-t-[32px]" : ""}`}
        >
          {content.type === "speaker" ? (
            <>
              <SpeakerDetail
                key={content.speaker.id}
                speaker={content.speaker}
                others={speakers.filter((s) => s.id !== content.speaker.id)}
                favorites={favorites}
                onToggleFavorite={toggleFavorite}
                onSelect={(speaker) => onChange({ type: "speaker", speaker, fromAll: content.fromAll })}
                onSeeAll={() => onChange({ type: "all" })}
              />

              {/* Back and favorite buttons floating over the photo */}
              <View
                pointerEvents="box-none"
                style={{ position: "absolute", left: 16, right: 16, top: TOP_GAP ? 16 : insets.top + 8 }}
                className="flex-row justify-between"
              >
                <RoundButton icon="chevron-back" label="Back" onPress={goBack} />
                <RoundButton
                  icon={favorites.includes(content.speaker.id) ? "heart" : "heart-outline"}
                  color={favorites.includes(content.speaker.id) ? ACCENT : "#FFFFFF"}
                  label="Favorite"
                  onPress={() => toggleFavorite(content.speaker.id)}
                />
              </View>
            </>
          ) : (
            <View className="flex-1" style={{ paddingTop: TOP_GAP ? 16 : insets.top + 8 }}>
              <View className="flex-row items-center justify-between px-4 pb-3">
                <RoundButton icon="chevron-back" label="Back" onPress={close} />
                <Text style={BOLD} className="text-lg text-white">
                  All Speakers
                </Text>
                <View style={{ width: 44 }} />
              </View>
              <ScrollView
                contentContainerStyle={{
                  paddingHorizontal: 16,
                  paddingBottom: insets.bottom + 16,
                  gap: 10,
                }}
              >
                {speakers.map((speaker) => (
                  <Pressable
                    key={speaker.id}
                    onPress={() => onChange({ type: "speaker", speaker, fromAll: true })}
                    accessibilityRole="button"
                    className="flex-row items-center rounded-2xl border border-white/10 bg-[#1A1524] p-3 active:opacity-70"
                  >
                    <Image
                      source={speaker.image}
                      style={{ width: 56, height: 56, borderRadius: 28 }}
                    />
                    <View className="mx-3 flex-1">
                      <Text style={BOLD} numberOfLines={1} className="text-sm text-white">
                        {speaker.name}
                      </Text>
                      {speaker.title ? (
                        <Text style={MEDIUM} numberOfLines={1} className="text-xs text-white/60">
                          {speaker.title}
                        </Text>
                      ) : null}
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={ACCENT} />
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          )}
        </View>
      </RNAnimated.View>
    </Modal>
  );
}

// ---------- Section ----------

export default function SpeakersSlider({ speakers }: { speakers: Speaker[] }) {
  const [total, setTotal] = useState(0);
  const [sheet, setSheet] = useState<SheetContent | null>(null);
  const scrollX = useSharedValue(0);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();

  const onScroll = useAnimatedScrollHandler((event) => {
    scrollX.value = event.contentOffset.x;
  });

  const onLayout = (e: LayoutChangeEvent) => setTotal(e.nativeEvent.layout.width);

  const metrics = total > 0 ? getMetrics(total) : null;

  return (
    <View className="w-full">
      {/* Same header style as the other home sections */}
      <View className="mb-3 mt-6 flex-row items-center justify-between px-1">
        <Text style={BOLD} className="text-lg text-white">
          Speakers
        </Text>
        <Pressable
          onPress={() => setSheet({ type: "all" })}
          hitSlop={10}
          accessibilityRole="button"
          className="flex-row items-center"
        >
          <Text style={MEDIUM} className="mr-1 text-sm text-[#B974FF]">
            See All
          </Text>
          <Ionicons name="chevron-forward" size={14} color={ACCENT} />
        </Pressable>
      </View>

      <View className="w-full" onLayout={onLayout}>
        {metrics && (
          <Animated.ScrollView
            ref={scrollRef}
            horizontal
            onScroll={onScroll}
            scrollEventThrottle={16}
            snapToInterval={metrics.step}
            decelerationRate="fast"
            showsHorizontalScrollIndicator={false}
            removeClippedSubviews={false}
            // Extra space so the last speaker can reach the large position
            contentContainerStyle={{ paddingRight: total - metrics.large }}
          >
            {speakers.map((speaker, index) => (
              <SpeakerCard
                key={speaker.id}
                speaker={speaker}
                index={index}
                isLast={index === speakers.length - 1}
                scrollX={scrollX}
                metrics={metrics}
                onPress={() => {
                  scrollRef.current?.scrollTo({ x: index * metrics.step, animated: true });
                  setSheet({ type: "speaker", speaker, fromAll: false });
                }}
              />
            ))}
          </Animated.ScrollView>
        )}
      </View>

      <SpeakerSheet content={sheet} speakers={speakers} onChange={setSheet} />
    </View>
  );
}