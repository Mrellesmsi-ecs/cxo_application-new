import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Animated as RNAnimated,
  FlatList,
  Image,
  LayoutChangeEvent,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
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
import { useDebouncedSearch } from "../../hooks/useDebounced";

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

// Set above 0 (e.g. 60) to leave part of the page visible above the panel
const TOP_GAP = 0;

const PAGE_SIZE = 8; // speakers shown before "See more"
const VIEW_SWITCH_MS = 450; // how long the skeleton shows after switching views
const LOAD_MORE_MS = 600; // how long the skeleton shows after "See more"

// ====================================================================
// Home slider
// ====================================================================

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
  const large = Math.round(
    narrow ? (total - gap) * 0.75 : (total - gap * 2) * 0.52,
  );
  const medium = Math.round((total - gap * 2) * 0.32);
  const widths = narrow
    ? [large, total - large - gap]
    : [large, medium, total - large - medium - gap * 2];

  const lefts = [0];
  widths.forEach((w, i) => lefts.push(lefts[i] + w + gap));
  widths.push(0); // just off-screen

  return {
    large,
    gap,
    step: large + gap,
    height: narrow ? 260 : 450,
    lefts,
    widths,
  };
}

// "Jimmy Go" -> "JG", "Kiran Babu Inala" -> "KI"
function getInitials(name: string) {
  const words = name
    .trim()
    .split(/[\s_-]+/)
    .filter(Boolean);
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (first + last).toUpperCase();
}

type CardProps = {
  speaker: Speaker;
  index: number;
  isLast: boolean;
  scrollX: SharedValue<number>;
  metrics: Metrics;
  onPress: () => void;
};

function SpeakerCard({
  speaker,
  index,
  isLast,
  scrollX,
  metrics,
  onPress,
}: CardProps) {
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
    return {
      width,
      opacity: width < 2 ? 0 : 1,
      transform: [{ translateX: x - position * step }],
    };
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
            style={[
              { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
              initialsStyle,
            ]}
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
            style={[
              { position: "absolute", bottom: 0, width: large },
              captionStyle,
            ]}
          >
            <View className="items-center bg-black/40 px-4 py-4">
              <Text
                style={BOLD}
                numberOfLines={1}
                className="text-xl text-white"
              >
                {speaker.name}
              </Text>
              {speaker.title ? (
                <Text
                  style={MEDIUM}
                  numberOfLines={1}
                  className="text-sm text-white/80"
                >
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

// ====================================================================
// Shared small pieces
// ====================================================================

type RoundButtonProps = {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  onPress: () => void;
  color?: string;
};

function RoundButton({
  icon,
  label,
  onPress,
  color = "#FFFFFF",
}: RoundButtonProps) {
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

// Pulses its children's opacity so skeletons look alive
function Pulse({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: React.ComponentProps<typeof RNAnimated.View>["style"];
}) {
  const opacity = useRef(new RNAnimated.Value(0.5)).current;

  useEffect(() => {
    const loop = RNAnimated.loop(
      RNAnimated.sequence([
        RNAnimated.timing(opacity, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        RNAnimated.timing(opacity, {
          toValue: 0.5,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <RNAnimated.View style={[{ opacity }, style]}>{children}</RNAnimated.View>
  );
}

// Placeholder rows (list) or cards (grid) shown while loading
function SkeletonItems({
  isGrid,
  count,
  itemWidth,
}: {
  isGrid: boolean;
  count: number;
  itemWidth: number;
}) {
  const items = Array.from({ length: count }, (_, i) => i);

  if (isGrid) {
    return (
      <View className="flex-row flex-wrap" style={{ gap: 12 }}>
        {items.map((i) => (
          <Pulse key={i} style={{ width: itemWidth }}>
            <View className="overflow-hidden rounded-2xl border border-white/10 bg-[#1A1524]">
              <View
                style={{ width: "100%", height: itemWidth }}
                className="bg-white/10"
              />
              <View className="p-3">
                <View className="h-3 w-3/4 rounded-full bg-white/10" />
                <View className="mt-2 h-2.5 w-1/2 rounded-full bg-white/5" />
              </View>
            </View>
          </Pulse>
        ))}
      </View>
    );
  }

  return (
    <View style={{ gap: 10 }}>
      {items.map((i) => (
        <Pulse key={i}>
          <View className="h-[72px] flex-row items-center rounded-2xl border border-white/10 bg-[#1A1524]">
            {/* left block + divider */}
            <View className="h-full w-[76px] items-center justify-center border-r border-white/5">
              <View className="h-3 w-8 rounded-full bg-white/10" />
              <View className="mt-2 h-2 w-5 rounded-full bg-white/5" />
            </View>
            {/* text lines */}
            <View className="flex-1 px-4">
              <View className="h-3 w-full rounded-full bg-white/10" />
              <View className="mt-2 h-3 w-3/5 rounded-full bg-white/10" />
            </View>
            {/* heart placeholder */}
            <View className="mr-4 h-10 w-10 rounded-full border border-white/10 bg-white/10" />
          </View>
        </Pulse>
      ))}
    </View>
  );
}

// Segmented-control button with a tooltip:
// hover on web/desktop, long-press on phones (there is no hover on touch screens)
function ViewToggleButton({
  icon,
  label,
  active,
  onPress,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const [tip, setTip] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  // Long-press: show the tooltip for 1.5s
  const flash = () => {
    setTip(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setTip(false), 1500);
  };

  return (
    <View>
      <Pressable
        onPress={onPress}
        onLongPress={flash}
        onHoverIn={() => setTip(true)}
        onHoverOut={() => setTip(false)}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: active }}
        className={`h-9 w-9 items-center justify-center rounded-full ${
          active ? "bg-[#B974FF]" : ""
        }`}
      >
        <Ionicons name={icon} size={18} color={active ? "#1A0B2E" : ACCENT} />
      </Pressable>

      {tip && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 44,
            right: 0,
            width: 120,
            alignItems: "flex-end",
          }}
        >
          <View className="rounded-lg border border-white/10 bg-[#2A2038] px-2.5 py-1.5">
            <Text style={MEDIUM} className="text-xs text-white">
              {label}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

// ====================================================================
// Speaker detail screen
// ====================================================================

type DetailProps = {
  speaker: Speaker;
  others: Speaker[];
  favorites: Speaker["id"][];
  onToggleFavorite: (id: Speaker["id"]) => void;
  onSelect: (speaker: Speaker) => void;
  onSeeAll: () => void;
};

function SpeakerDetail({
  speaker,
  others,
  favorites,
  onToggleFavorite,
  onSelect,
  onSeeAll,
}: DetailProps) {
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
            <Pressable
              onPress={() => setExpanded((v) => !v)}
              hitSlop={8}
              className="self-start"
            >
              <Text
                style={MEDIUM}
                className="mt-1 text-sm text-white underline"
              >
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
              <Pressable
                onPress={onSeeAll}
                hitSlop={10}
                className="flex-row items-center"
              >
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
                          label={
                            saved ? "Remove from favorites" : "Add to favorites"
                          }
                          onPress={() => onToggleFavorite(other.id)}
                        />
                      </View>
                    </View>
                    <View className="flex-row items-center px-2 pb-1 pt-3">
                      <View className="mr-2 flex-1">
                        <Text
                          style={BOLD}
                          numberOfLines={1}
                          className="text-base text-white"
                        >
                          {other.name}
                        </Text>
                        {other.title ? (
                          <Text
                            style={MEDIUM}
                            numberOfLines={1}
                            className="text-xs text-white/60"
                          >
                            {other.title}
                          </Text>
                        ) : null}
                      </View>
                      <View className="h-10 w-10 items-center justify-center rounded-full bg-[#B974FF]">
                        <Ionicons
                          name="arrow-forward"
                          size={18}
                          color="#1A0B2E"
                        />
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

// ====================================================================
// All Speakers screen (search, list/tile, favorites)
// ====================================================================

// Search bar: owns the raw text, reports only the debounced term
const SpeakerSearchBar = React.memo(function SpeakerSearchBar({
  onTermChange,
  likedOnly,
  onToggleLiked,
  favoritesCount,
}: {
  onTermChange: (term: string) => void; // pass a stable setState
  likedOnly: boolean;
  onToggleLiked: () => void;
  favoritesCount: number;
}) {
  const MIN = 2;
  const { query, setQuery, clear, debouncedQuery, term, isActive } =
    useDebouncedSearch({ delay: 300, minLength: MIN });
  const [focused, setFocused] = useState(false);

  // The parent re-renders only when the debounced term actually changes
  useEffect(() => {
    onTermChange(term);
  }, [term, onTermChange]);

  const trimmed = query.trim();
  const pending = trimmed.length >= MIN && debouncedQuery !== trimmed; // user is still typing
  const tooShort = trimmed.length > 0 && trimmed.length < MIN;

  return (
    <View className="px-4 pb-3">
      <View className="flex-row items-center gap-3">
        <View
          className={`h-12 flex-1 flex-row items-center rounded-2xl border bg-[#1A1524] px-3 ${
            focused ? "border-[#B974FF]" : "border-white/10"
          }`}
        >
          <Ionicons
            name="search"
            size={18}
            color={focused ? ACCENT : "#6B7280"}
          />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Search by name or title"
            placeholderTextColor="#6B7280"
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            selectionColor={ACCENT}
            accessibilityLabel="Search speakers"
            style={MEDIUM}
            className="ml-2 flex-1 text-sm text-white"
          />
          {pending ? (
            <ActivityIndicator size="small" color={ACCENT} />
          ) : query.length > 0 ? (
            <Pressable
              onPress={clear}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <Ionicons name="close-circle" size={18} color="#6B7280" />
            </Pressable>
          ) : null}
        </View>

        <Pressable
          onPress={onToggleLiked}
          accessibilityRole="button"
          accessibilityLabel="Show liked speakers"
          accessibilityState={{ selected: likedOnly }}
          className={`h-12 w-12 items-center justify-center rounded-2xl border ${
            likedOnly
              ? "border-[#B974FF] bg-[#241640]"
              : "border-white/10 bg-[#1A1524]"
          }`}
        >
          <Ionicons
            name={likedOnly ? "heart" : "heart-outline"}
            size={22}
            color={ACCENT}
          />
          {favoritesCount > 0 && (
            <View className="absolute -right-1 -top-1 min-w-[18px] items-center rounded-full bg-[#B974FF] px-1">
              <Text style={BOLD} className="text-[10px] text-[#1A0B2E]">
                {favoritesCount}
              </Text>
            </View>
          )}
        </Pressable>
      </View>

      {tooShort && !isActive ? (
        <Text style={MEDIUM} className="mt-2 px-1 text-xs text-white/40">
          Type at least {MIN} characters to search
        </Text>
      ) : null}
    </View>
  );
});

// One row/card; memoized so a heart tap re-renders only that item
const SpeakerRow = React.memo(function SpeakerRow({
  item,
  saved,
  isGrid,
  itemWidth,
  onToggleFavorite,
  onSelect,
}: {
  item: Speaker;
  saved: boolean;
  isGrid: boolean;
  itemWidth: number;
  onToggleFavorite: (id: Speaker["id"]) => void;
  onSelect: (speaker: Speaker) => void;
}) {
  const heart = (
    <RoundButton
      icon={saved ? "heart" : "heart-outline"}
      color={saved ? ACCENT : "#FFFFFF"}
      label={saved ? "Remove from favorites" : "Add to favorites"}
      onPress={() => onToggleFavorite(item.id)}
    />
  );

  if (isGrid) {
    return (
      <Pressable
        onPress={() => onSelect(item)}
        style={{ width: itemWidth }}
        className="overflow-hidden rounded-2xl border border-white/10 bg-[#1A1524] active:opacity-80"
      >
        <View>
          <Image
            source={item.image}
            resizeMode="cover"
            style={{ width: "100%", height: itemWidth }}
          />
          <View className="absolute right-2 top-2">{heart}</View>
        </View>
        <View className="p-3">
          <Text style={BOLD} numberOfLines={1} className="text-sm text-white">
            {item.name}
          </Text>
          {item.title ? (
            <Text
              style={MEDIUM}
              numberOfLines={1}
              className="text-xs text-white/60"
            >
              {item.title}
            </Text>
          ) : null}
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={() => onSelect(item)}
      className="flex-row items-center rounded-2xl border border-white/10 bg-[#1A1524] p-3 active:opacity-70"
    >
      <Image
        source={item.image}
        style={{ width: 56, height: 56, borderRadius: 28 }}
      />
      <View className="mx-3 flex-1">
        <Text style={BOLD} numberOfLines={1} className="text-sm text-white">
          {item.name}
        </Text>
        {item.title ? (
          <Text
            style={MEDIUM}
            numberOfLines={1}
            className="text-xs text-white/60"
          >
            {item.title}
          </Text>
        ) : null}
      </View>
      {heart}
    </Pressable>
  );
});

type AllSpeakersProps = {
  speakers: Speaker[];
  favorites: Speaker["id"][];
  onToggleFavorite: (id: Speaker["id"]) => void;
  onSelect: (speaker: Speaker) => void;
  onBack: () => void;
};

export function AllSpeakers({
  speakers,
  favorites,
  onToggleFavorite,
  onSelect,
  onBack,
}: AllSpeakersProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const [isGrid, setIsGrid] = useState(false);
  const [term, setTerm] = useState(""); // debounced; changes only after the user pauses
  const [likedOnly, setLikedOnly] = useState(false);
  const [switching, setSwitching] = useState(false); // skeleton after changing view
  const [showAll, setShowAll] = useState(false); // false = only the first 8
  const [loadingMore, setLoadingMore] = useState(false); // skeleton after "See more"

  const switchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const moreTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (switchTimer.current) clearTimeout(switchTimer.current);
      if (moreTimer.current) clearTimeout(moreTimer.current);
    },
    [],
  );

  const favSet = useMemo(() => new Set(favorites), [favorites]);

  const data = useMemo(
    () =>
      speakers.filter(
        (s) =>
          (!likedOnly || favSet.has(s.id)) &&
          (!term ||
            s.name.toLowerCase().includes(term) ||
            s.title?.toLowerCase().includes(term)),
      ),
    [speakers, term, likedOnly, favSet],
  );

  // While searching or filtering, show every match; the 8-item cap is only for browsing
  const isFiltering = term !== "" || likedOnly;
  const visible = showAll || isFiltering ? data : data.slice(0, PAGE_SIZE);
  const hasMore = !isFiltering && !showAll && data.length > PAGE_SIZE;

  // screen width - 16px padding on each side - 12px gap, split in two
  const gridItemWidth = (width - 32 - 12) / 2;

  const toggleLiked = useCallback(() => setLikedOnly((v) => !v), []);

  // Switch view and show the matching skeleton briefly
  const changeView = (grid: boolean) => {
    if (grid === isGrid) return;
    setIsGrid(grid);
    setSwitching(true);
    if (switchTimer.current) clearTimeout(switchTimer.current);
    switchTimer.current = setTimeout(() => setSwitching(false), VIEW_SWITCH_MS);
  };

  // Show skeletons for a moment, then reveal every speaker
  const loadMore = () => {
    setLoadingMore(true);
    if (moreTimer.current) clearTimeout(moreTimer.current);
    moreTimer.current = setTimeout(() => {
      setShowAll(true);
      setLoadingMore(false);
    }, LOAD_MORE_MS);
  };

  const renderItem = useCallback(
    ({ item }: { item: Speaker }) => (
      <SpeakerRow
        item={item}
        saved={favSet.has(item.id)}
        isGrid={isGrid}
        itemWidth={gridItemWidth}
        onToggleFavorite={onToggleFavorite}
        onSelect={onSelect}
      />
    ),
    [favSet, isGrid, gridItemWidth, onToggleFavorite, onSelect],
  );

  const header = term ? (
    <Text style={MEDIUM} className="mb-3 text-xs text-white/50">
      {data.length} {data.length === 1 ? "result" : "results"} for “{term}”
    </Text>
  ) : undefined;

  // Bottom of the list: skeletons while loading more, otherwise the button
  const footer = loadingMore ? (
    <View style={{ marginTop: isGrid ? 12 : 10 }}>
      <SkeletonItems
        isGrid={isGrid}
        count={isGrid ? 4 : 3}
        itemWidth={gridItemWidth}
      />
    </View>
  ) : hasMore ? (
    <Pressable
      onPress={loadMore}
      accessibilityRole="button"
      className="mt-3 h-12 items-center justify-center rounded-2xl border border-[#B974FF]/40 bg-[#241640] active:opacity-70"
    >
      <Text style={BOLD} className="text-sm text-[#B974FF]">
        See more ({data.length - PAGE_SIZE} more)
      </Text>
    </Pressable>
  ) : undefined;

  return (
    <View className="flex-1" style={{ paddingTop: insets.top + 8 }}>
      {/* zIndex keeps the tooltips above the search row */}
      <View className="flex-row items-center px-4 pb-3" style={{ zIndex: 10 }}>
        <RoundButton icon="chevron-back" label="Back" onPress={onBack} />
        <Text style={BOLD} className="ml-3 flex-1 text-lg text-white">
          All Speakers
        </Text>
        <View className="flex-row rounded-full border border-white/10 bg-[#1A1524] p-1">
          <ViewToggleButton
            icon="list-outline"
            label="List view"
            active={!isGrid}
            onPress={() => changeView(false)}
          />
          <ViewToggleButton
            icon="grid-outline"
            label="Tile view"
            active={isGrid}
            onPress={() => changeView(true)}
          />
        </View>
      </View>

      <SpeakerSearchBar
        onTermChange={setTerm}
        likedOnly={likedOnly}
        onToggleLiked={toggleLiked}
        favoritesCount={favorites.length}
      />

      {switching ? (
        // Skeleton that matches the view you just picked
        <ScrollView
          scrollEnabled={false}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingBottom: insets.bottom + 16,
          }}
        >
          <SkeletonItems
            isGrid={isGrid}
            count={PAGE_SIZE}
            itemWidth={gridItemWidth}
          />
        </ScrollView>
      ) : (
        <FlatList
          // numColumns can't change on a mounted list, so remount on toggle
          key={isGrid ? "grid" : "list"}
          data={visible}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          numColumns={isGrid ? 2 : 1}
          columnWrapperStyle={isGrid ? { gap: 12 } : undefined}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingBottom: insets.bottom + 16,
            gap: isGrid ? 12 : 10,
          }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          initialNumToRender={8}
          windowSize={7}
          ListHeaderComponent={header}
          ListFooterComponent={footer}
          ListEmptyComponent={
            <View className="items-center px-8 pt-16">
              <Ionicons
                name={
                  likedOnly && !term
                    ? "heart-dislike-outline"
                    : "search-outline"
                }
                size={40}
                color="#6B7280"
              />
              <Text style={BOLD} className="mt-3 text-base text-white">
                {likedOnly && !term
                  ? "No liked speakers yet"
                  : "No speakers found"}
              </Text>
              <Text
                style={MEDIUM}
                className="mt-1 text-center text-sm text-white/50"
              >
                {likedOnly && !term
                  ? "Tap the heart on a speaker to save them here."
                  : "Try a different name or title."}
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

// ====================================================================
// Slide-up sheet: one speaker, or the full list
// ====================================================================

export type SheetContent =
  | { type: "all" }
  | { type: "speaker"; speaker: Speaker; fromAll: boolean };

type SheetProps = {
  content: SheetContent | null;
  speakers: Speaker[];
  onChange: (content: SheetContent | null) => void;
};

export function SpeakerSheet({ content, speakers, onChange }: SheetProps) {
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

  // Hooks must run on every render, so these stay ABOVE the early return below.
  // Stable identities let the memoized rows skip re-renders.
  const toggleFavorite = useCallback(
    (id: Speaker["id"]) =>
      setFavorites((ids) =>
        ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id],
      ),
    [],
  );

  const selectFromAll = useCallback(
    (speaker: Speaker) => onChange({ type: "speaker", speaker, fromAll: true }),
    [onChange],
  );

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

  return (
    <Modal
      transparent
      visible
      statusBarTranslucent
      animationType="none"
      onRequestClose={goBack}
    >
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
                onSelect={(speaker) =>
                  onChange({
                    type: "speaker",
                    speaker,
                    fromAll: content.fromAll,
                  })
                }
                onSeeAll={() => onChange({ type: "all" })}
              />

              {/* Back and favorite buttons floating over the photo */}
              <View
                pointerEvents="box-none"
                style={{
                  position: "absolute",
                  left: 16,
                  right: 16,
                  top: TOP_GAP ? 16 : insets.top + 8,
                }}
                className="flex-row justify-between"
              >
                <RoundButton
                  icon="chevron-back"
                  label="Back"
                  onPress={goBack}
                />
                <RoundButton
                  icon={
                    favorites.includes(content.speaker.id)
                      ? "heart"
                      : "heart-outline"
                  }
                  color={
                    favorites.includes(content.speaker.id) ? ACCENT : "#FFFFFF"
                  }
                  label="Favorite"
                  onPress={() => toggleFavorite(content.speaker.id)}
                />
              </View>
            </>
          ) : (
            <AllSpeakers
              speakers={speakers}
              favorites={favorites}
              onToggleFavorite={toggleFavorite}
              onSelect={selectFromAll}
              onBack={close}
            />
          )}
        </View>
      </RNAnimated.View>
    </Modal>
  );
}

// ====================================================================
// Home section
// ====================================================================

export default function SpeakersSlider({ speakers }: { speakers: Speaker[] }) {
  const [total, setTotal] = useState(0);
  const [sheet, setSheet] = useState<SheetContent | null>(null);
  const scrollX = useSharedValue(0);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();

  const onScroll = useAnimatedScrollHandler((event) => {
    scrollX.value = event.contentOffset.x;
  });

  const onLayout = (e: LayoutChangeEvent) =>
    setTotal(e.nativeEvent.layout.width);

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
                  scrollRef.current?.scrollTo({
                    x: index * metrics.step,
                    animated: true,
                  });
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
