import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Keyboard,
  LayoutAnimation,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  UIManager,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useAudioPlayer } from "expo-audio";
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
import { useDebouncedSearch } from "../../hooks/useDebounced";
import { ACCENT, MEDIUM, BOLD, EVENT_ID } from "../../constants/theme";
import PullToRefresh from "@/components/layout/PullTabRefresh";
if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

/* ==========================================================================
   CONSTANTS, TYPES & HELPERS
   ========================================================================== */

const SEMI = { fontFamily: "Poppins_600SemiBold" };
const SUCCESS_SOUND = {
  uri: "https://actions.google.com/sounds/v1/cartoon/pop.ogg",
};

type IconName = React.ComponentProps<typeof Ionicons>["name"];

type Row =
  | { kind: "skeleton"; id: string }
  | { kind: "day"; id: string; day: number }
  | { kind: "divider"; id: string; label: string; hasSelection: boolean }
  | {
      kind: "item";
      id: string;
      item: AgendaBuilderItem;
      selected: boolean;
      conflict: boolean;
    };

const SKELETON_ROWS: Row[] = Array.from({ length: 4 }, (_, i) => ({
  kind: "skeleton",
  id: `skeleton-${i}`,
}));

const slotKey = (day: number, startMinutes: number) => `${day}-${startMinutes}`;

const animateLayout = () =>
  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

/**
 * Tiny "pop" animation: scale to `peak`, then spring back to 1.
 * peak > 1 grows (pop), peak < 1 shrinks (press-in).
 */
function useBounce() {
  const scale = useRef(new Animated.Value(1)).current;

  const bounce = useCallback(
    (peak = 1.25) => {
      scale.stopAnimation();
      Animated.sequence([
        Animated.timing(scale, {
          toValue: peak,
          duration: 120,
          useNativeDriver: true,
        }),
        Animated.spring(scale, {
          toValue: 1,
          friction: 3,
          tension: 60,
          useNativeDriver: true,
        }),
      ]).start();
    },
    [scale],
  );

  return { scale, bounce };
}

/* ==========================================================================
   HOOK: data, selection and derived list rows
   ========================================================================== */

function useAgendaBuilder() {
  const { user, loading: authLoading } = useAuth();
  const token = user?.token;

  const [items, setItems] = useState<AgendaBuilderItem[]>([]);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [activeDay, setActiveDay] = useState(1);
  const [savedOnly, setSavedOnly] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const {
    query: searchQuery,
    setQuery: setSearchQuery,
    debouncedQuery,
    term,
    isActive: isSearching,
  } = useDebouncedSearch();

  const successPlayer = useAudioPlayer(SUCCESS_SOUND);
  const successTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (successTimer.current) clearTimeout(successTimer.current);
    },
    [],
  );

  const load = useCallback(async () => {
    if (authLoading) return;
    setLoading(true);
    setError(null);
    try {
      // Sequential: don't hammer a slow/single-threaded backend
      const list = await getAgendaBuilderItems(EVENT_ID, token);
      setItems(list);
      setActiveDay((prev) =>
        list.some((i) => i.day === prev) ? prev : (list[0]?.day ?? 1),
      );

      let saved: string[] = [];
      if (token) {
        try {
          saved = await getSelectedAgendas(EVENT_ID, token);
        } catch {
          // Non-fatal: show the agenda even if saved picks fail to load
        }
      }
      setSelected(new Set(saved));
      setDirty(false);
      setSaveError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the agenda.");
    } finally {
      setLoading(false);
    }
  }, [token, authLoading]);
  useEffect(() => {
    load();
  }, [load]);

  const itemsById = useMemo(
    () => new Map(items.map((i) => [i.id, i])),
    [items],
  );

  // Only one session per time slot (same day + start time) can be selected.
  const toggleItem = useCallback(
    (id: string) => {
      const target = itemsById.get(id);
      if (!target) return;

      // Smoothly collapse the row when un-hearting inside the saved view.
      if (savedOnly) animateLayout();

      setSelected((prev) => {
        const next = new Set(prev);
        if (next.has(id)) {
          next.delete(id);
        } else {
          for (const otherId of prev) {
            const other = itemsById.get(otherId);
            if (
              other &&
              other.day === target.day &&
              other.startMinutes === target.startMinutes
            ) {
              next.delete(otherId);
            }
          }
          next.add(id);
        }
        return next;
      });

      setDirty(true);
      setSaveError(null);
      setSavedSuccess(false);
    },
    [itemsById, savedOnly],
  );

  const toggleSavedOnly = useCallback(() => {
    Keyboard.dismiss();
    animateLayout();
    setSavedOnly((prev) => !prev);
  }, []);

  const save = useCallback(async () => {
    if (saving || !token || !dirty) return;
    Keyboard.dismiss();
    setSaving(true);
    setSavedSuccess(false);
    setSaveError(null);

    try {
      await saveSelectedAgendas(EVENT_ID, [...selected], token);
      setDirty(false);
      setSavedSuccess(true);
      try {
        successPlayer.seekTo(0);
        successPlayer.play();
      } catch {
        // Audio is a nice-to-have; never block the save flow on it.
      }
      if (successTimer.current) clearTimeout(successTimer.current);
      successTimer.current = setTimeout(() => setSavedSuccess(false), 3000);
    } catch (e) {
      setSaveError(
        e instanceof Error ? e.message : "Could not save your agenda.",
      );
    } finally {
      setSaving(false);
    }
  }, [saving, token, dirty, selected, successPlayer]);

  const days = useMemo(
    () => [...new Set(items.map((i) => i.day))].sort((a, b) => a - b),
    [items],
  );

  const visibleItems = useMemo(
    () =>
      items
        .filter((i) => {
          if (savedOnly ? !selected.has(i.id) : i.day !== activeDay) {
            return false;
          }
          if (!term) return true;
          return (
            i.title.toLowerCase().includes(term) ||
            !!i.location?.toLowerCase().includes(term) ||
            !!i.type?.toLowerCase().includes(term)
          );
        })
        .sort((a, b) => a.day - b.day || a.startMinutes - b.startMinutes),
    [items, activeDay, savedOnly, selected, term],
  );

  // Flat, pre-computed rows so every renderItem call is a cheap lookup.
  const rows = useMemo<Row[]>(() => {
    const takenSlots = new Set<string>();
    selected.forEach((id) => {
      const i = itemsById.get(id);
      if (i) takenSlots.add(slotKey(i.day, i.startMinutes));
    });

    const out: Row[] = [];
    let lastDay = -1;
    let lastSlot = "";
    let divider: Extract<Row, { kind: "divider" }> | null = null;

    for (const item of visibleItems) {
      if (savedOnly && item.day !== lastDay) {
        out.push({ kind: "day", id: `day-${item.day}`, day: item.day });
        lastDay = item.day;
        lastSlot = "";
      }

      const key = slotKey(item.day, item.startMinutes);
      if (key !== lastSlot) {
        divider = {
          kind: "divider",
          id: `divider-${key}`,
          label: item.startLabel,
          hasSelection: false,
        };
        out.push(divider);
        lastSlot = key;
      }

      const isSelected = selected.has(item.id);
      if (isSelected && divider) divider.hasSelection = true;

      out.push({
        kind: "item",
        id: item.id,
        item,
        selected: isSelected,
        conflict: !isSelected && takenSlots.has(key),
      });
    }
    return out;
  }, [visibleItems, selected, itemsById, savedOnly]);

  return {
    rows,
    selectedCount: selected.size,
    activeDay,
    setActiveDay,
    days,
    savedOnly,
    toggleSavedOnly,
    loading,
    saving,
    savedSuccess,
    dirty,
    error,
    saveError,
    load,
    toggleItem,
    save,
    token,
    authLoading,
    searchQuery,
    setSearchQuery,
    debouncedQuery,
    isSearching,
  };
}

/* ==========================================================================
   UI COMPONENTS
   ========================================================================== */

const DayTabs = memo(function DayTabs({
  days,
  activeDay,
  onChange,
}: {
  days: number[];
  activeDay: number;
  onChange: (day: number) => void;
}) {
  const [containerWidth, setContainerWidth] = useState(0);
  const slideAnim = useRef(new Animated.Value(0)).current;
  const tabWidth = days.length ? containerWidth / days.length : 0;

  useEffect(() => {
    const index = days.indexOf(activeDay);
    if (index === -1 || tabWidth === 0) return;
    Animated.spring(slideAnim, {
      toValue: index * tabWidth,
      useNativeDriver: true,
      bounciness: 5,
      speed: 15,
    }).start();
  }, [activeDay, days, tabWidth, slideAnim]);

  return (
    <View className="px-5 mb-5">
      <View
        className="flex-row bg-[#1A1524] rounded-full p-1 relative overflow-hidden"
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
              transform: [{ translateX: slideAnim }],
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
              className="flex-1 items-center justify-center py-2.5 z-10"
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

/** Bookmark toggle beside the search bar. Bumps when a session is added. */
const SavedButton = memo(function SavedButton({
  active,
  count,
  onPress,
}: {
  active: boolean;
  count: number;
  onPress: () => void;
}) {
  const { scale, bounce } = useBounce();
  const prevCount = useRef(count);

  useEffect(() => {
    if (count > prevCount.current) bounce(1.2);
    prevCount.current = count;
  }, [count, bounce]);

  const handlePress = useCallback(() => {
    bounce(0.8);
    onPress();
  }, [bounce, onPress]);

  return (
    <Animated.View style={[styles.savedWrap, { transform: [{ scale }] }]}>
      <Pressable
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel={
          active ? "Show all sessions" : "Show saved sessions"
        }
        accessibilityState={{ selected: active }}
        style={[styles.savedButton, active && styles.savedButtonActive]}
      >
        <Ionicons
          name={active ? "bookmark" : "bookmark-outline"}
          size={22}
          color={active ? "#1A0B2E" : "rgba(255,255,255,0.7)"}
        />
      </Pressable>
    </Animated.View>
  );
});

const SearchBar = memo(function SearchBar({
  value,
  onChangeText,
  savedOnly,
  savedCount,
  onToggleSaved,
}: {
  value: string;
  onChangeText: (text: string) => void;
  savedOnly: boolean;
  savedCount: number;
  onToggleSaved: () => void;
}) {
  return (
    <View className="mb-5 flex-row items-center px-5">
      <View className="flex-1 flex-row items-center rounded-2xl border border-white/10 bg-[#1A1524] px-4 py-3">
        <Ionicons
          name="search-outline"
          size={20}
          color="rgba(255,255,255,0.4)"
        />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder="Search sessions, speakers, or topics..."
          placeholderTextColor="rgba(255,255,255,0.3)"
          style={styles.searchInput}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
        {value.length > 0 && (
          <Pressable onPress={() => onChangeText("")} hitSlop={10}>
            <Ionicons
              name="close-circle"
              size={18}
              color="rgba(255,255,255,0.4)"
            />
          </Pressable>
        )}
      </View>

      <SavedButton
        active={savedOnly}
        count={savedCount}
        onPress={onToggleSaved}
      />
    </View>
  );
});

/** Shown only in the saved view so users always know how to get back. */
const BackToBuilder = memo(function BackToBuilder({
  onPress,
}: {
  onPress: () => void;
}) {
  const enter = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(enter, {
      toValue: 1,
      duration: 220,
      useNativeDriver: true,
    }).start();
  }, [enter]);

  return (
    <Animated.View
      style={[
        styles.backWrap,
        {
          opacity: enter,
          transform: [
            {
              translateX: enter.interpolate({
                inputRange: [0, 1],
                outputRange: [-12, 0],
              }),
            },
          ],
        },
      ]}
    >
      <Pressable
        onPress={onPress}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Back to all sessions"
        style={({ pressed }) => [
          styles.backButton,
          pressed && { opacity: 0.7 },
        ]}
      >
        <Ionicons name="arrow-back" size={16} color={ACCENT} />
        <Text style={BOLD} className="ml-1.5 text-xs text-[#B974FF]">
          Back to all sessions
        </Text>
      </Pressable>
    </Animated.View>
  );
});

const DayHeader = memo(function DayHeader({ day }: { day: number }) {
  return (
    <View className="mb-1 mt-3 px-5">
      <Text style={BOLD} className="text-lg text-white">
        Day {day}
      </Text>
    </View>
  );
});

const TimeDivider = memo(function TimeDivider({
  label,
  hasSelection,
}: {
  label: string;
  hasSelection: boolean;
}) {
  return (
    <View className="flex-row items-center mb-4 mt-2 px-5">
      <View className="flex-1 h-[1px] bg-white/5" />
      <View className="flex-row items-center mx-4">
        <Text
          style={BOLD}
          className="text-[13px] text-[#B974FF] uppercase tracking-widest"
        >
          {label}
        </Text>
        {hasSelection && (
          <View className="ml-2 bg-[#B974FF]/20 p-1 rounded-full">
            <Ionicons name="checkmark" size={12} color={ACCENT} />
          </View>
        )}
      </View>
      <View className="flex-1 h-[1px] bg-white/5" />
    </View>
  );
});

/** Heart with a pop + expanding ring when selected, and a press-in when removed. */
const HeartButton = memo(function HeartButton({
  selected,
  onPress,
}: {
  selected: boolean;
  onPress: () => void;
}) {
  const { scale, bounce } = useBounce();
  const ring = useRef(new Animated.Value(1)).current; // 1 = finished / invisible

  const handlePress = useCallback(() => {
    if (selected) {
      bounce(0.75);
    } else {
      bounce(1.35);
      ring.setValue(0);
      Animated.timing(ring, {
        toValue: 1,
        duration: 450,
        useNativeDriver: true,
      }).start();
    }
    onPress();
  }, [selected, bounce, ring, onPress]);

  return (
    <Pressable
      onPress={(e) => {
        e.stopPropagation();
        handlePress();
      }}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={selected ? "Remove from agenda" : "Add to agenda"}
      accessibilityState={{ selected }}
      className={`h-9 w-9 items-center justify-center rounded-full ${
        selected ? "bg-[#B974FF]/20" : "bg-white/5"
      }`}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.heartRing,
          {
            opacity: ring.interpolate({
              inputRange: [0, 1],
              outputRange: [0.7, 0],
            }),
            transform: [
              {
                scale: ring.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.6, 1.7],
                }),
              },
            ],
          },
        ]}
      />
      <Animated.View style={{ transform: [{ scale }] }}>
        <Ionicons
          name={selected ? "heart" : "heart-outline"}
          size={22}
          color={selected ? ACCENT : "rgba(255,255,255,0.4)"}
        />
      </Animated.View>
    </Pressable>
  );
});

const AgendaCard = memo(function AgendaCard({
  item,
  selected,
  hasConflict,
  onToggle,
}: {
  item: AgendaBuilderItem;
  selected: boolean;
  hasConflict: boolean;
  onToggle: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const shakeAnim = useRef(new Animated.Value(0)).current;

  const handleExpand = useCallback(() => {
    animateLayout();
    setExpanded((prev) => !prev);
  }, []);

  const handleToggle = useCallback(() => {
    if (hasConflict) {
      Animated.sequence(
        [8, -8, 8, 0].map((toValue) =>
          Animated.timing(shakeAnim, {
            toValue,
            duration: 50,
            useNativeDriver: true,
          }),
        ),
      ).start();
    }
    onToggle(item.id);
  }, [hasConflict, onToggle, item.id, shakeAnim]);

  return (
    <Animated.View
      style={{ transform: [{ translateX: shakeAnim }] }}
      className="mb-3 px-5"
    >
      <Pressable
        onPress={handleExpand}
        style={selected ? styles.selectedCard : styles.unselectedCard}
      >
        <View className="flex-row items-stretch">
          <View
            className={`w-[72px] items-center justify-center py-4 border-r ${
              selected
                ? "bg-[#B974FF]/10 border-[#B974FF]/20"
                : "bg-black/20 border-white/5"
            }`}
          >
            <Text
              style={BOLD}
              className={`text-[12px] ${selected ? "text-[#B974FF]" : "text-white"}`}
            >
              {item.startLabel}
            </Text>
            {!!item.endLabel && (
              <Text style={MEDIUM} className="mt-0.5 text-[10px] text-white/40">
                {item.endLabel}
              </Text>
            )}
          </View>

          <View className="flex-1 justify-center py-4 pr-3 pl-4">
            <Text
              style={SEMI}
              numberOfLines={expanded ? undefined : 2}
              className={`text-sm leading-5 ${selected ? "text-white" : "text-white/90"}`}
            >
              {item.title}
            </Text>

            {expanded && (
              <View className="mt-3 gap-2">
                {!!item.location && (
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
                {!!item.type && (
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

          <View className="justify-center pr-4">
            <HeartButton selected={selected} onPress={handleToggle} />
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
});

const EmptyState = memo(function EmptyState({
  icon,
  title,
  subtitle,
}: {
  icon: IconName;
  title: string;
  subtitle: string;
}) {
  return (
    <View className="items-center rounded-3xl border border-white/5 bg-[#1A1524] px-6 py-10 mx-5">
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
});

const SkeletonCard = memo(function SkeletonCard() {
  const opacity = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.4,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={{ opacity }}
      className="mb-3 flex-row overflow-hidden rounded-2xl border border-white/5 bg-[#1A1524] mx-5"
    >
      <View className="w-[72px] items-center justify-center border-r border-white/5 bg-black/20 py-5">
        <View className="h-4 w-10 rounded-md bg-white/10" />
        <View className="mt-2 h-3 w-8 rounded-md bg-white/5" />
      </View>
      <View className="flex-1 justify-center py-5 pl-4 pr-3">
        <View className="h-4 w-[85%] rounded-md bg-white/10" />
        <View className="mt-2 h-4 w-[60%] rounded-md bg-white/10" />
      </View>
      <View className="justify-center pr-4">
        <View className="h-9 w-9 rounded-full border border-white/10 bg-white/5" />
      </View>
    </Animated.View>
  );
});

const SaveBar = memo(function SaveBar({
  saving,
  savedSuccess,
  canSave,
  onSave,
}: {
  saving: boolean;
  savedSuccess: boolean;
  canSave: boolean;
  onSave: () => void;
}) {
  const scaleAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!savedSuccess) return;
    scaleAnim.setValue(0);
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 4,
      tension: 40,
      useNativeDriver: true,
    }).start();
  }, [savedSuccess, scaleAnim]);

  return (
    <View style={styles.saveBar} pointerEvents="box-none">
      {/* Soft fade so the list dissolves behind the bar */}
      <LinearGradient
        pointerEvents="none"
        colors={["rgba(13,7,20,0)", "rgba(13,7,20,0.92)", "#0D0714"]}
        locations={[0, 0.35, 1]}
        style={StyleSheet.absoluteFill}
      />
      {/* Ambient purple glow behind the button */}
      <LinearGradient
        pointerEvents="none"
        colors={["rgba(185,116,255,0)", "rgba(185,116,255,0.14)"]}
        style={styles.saveBarGlow}
      />

      <Pressable
        onPress={onSave}
        disabled={!canSave}
        accessibilityRole="button"
        accessibilityLabel="Save changes"
        style={({ pressed }) => [
          styles.saveButton,
          pressed && { transform: [{ scale: 0.98 }] },
        ]}
      >
        <LinearGradient
          colors={
            savedSuccess ? ["#34D399", "#10B981"] : ["#C98BFF", "#8B3FE8"]
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.saveButtonGradient}
        >
          {saving ? (
            <ActivityIndicator color="#1A0B2E" size="small" />
          ) : savedSuccess ? (
            <Animated.View
              style={{ transform: [{ scale: scaleAnim }] }}
              className="flex-row items-center"
            >
              <Ionicons name="checkmark-circle" size={20} color="#1A0B2E" />
              <Text style={BOLD} className="ml-2 text-sm text-[#1A0B2E]">
                Saved Successfully!
              </Text>
            </Animated.View>
          ) : (
            <Text style={BOLD} className="text-sm text-[#1A0B2E]">
              Save Changes
            </Text>
          )}
        </LinearGradient>
      </Pressable>
    </View>
  );
});

/* ==========================================================================
   MAIN SCREEN
   ========================================================================== */

export default function AgendaBuilder() {
  const [fontsLoaded] = useFonts({
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });

  const {
    rows,
    selectedCount,
    activeDay,
    setActiveDay,
    days,
    savedOnly,
    toggleSavedOnly,
    loading,
    saving,
    savedSuccess,
    dirty,
    error,
    load,
    toggleItem,
    save,
    token,
    authLoading,
    searchQuery,
    setSearchQuery,
    debouncedQuery,
    isSearching,
  } = useAgendaBuilder();

  const showSkeleton = loading || !fontsLoaded || authLoading;
  const canSave = !!token && dirty && !saving;
  const showSaveBar = dirty || saving || savedSuccess;
  const data = showSkeleton ? SKELETON_ROWS : rows;

  const renderItem = useCallback(
    ({ item }: { item: Row }) => {
      switch (item.kind) {
        case "skeleton":
          return <SkeletonCard />;
        case "day":
          return <DayHeader day={item.day} />;
        case "divider":
          return (
            <TimeDivider label={item.label} hasSelection={item.hasSelection} />
          );
        case "item":
          return (
            <AgendaCard
              item={item.item}
              selected={item.selected}
              hasConflict={item.conflict}
              onToggle={toggleItem}
            />
          );
      }
    },
    [toggleItem],
  );

  const keyExtractor = useCallback((row: Row) => row.id, []);

  const header = useMemo(
    () => (
      <>
        {savedOnly && !showSkeleton && (
          <BackToBuilder onPress={toggleSavedOnly} />
        )}

        <View className="mb-4 flex-row items-end justify-between px-5">
          <View className="flex-1 pr-3">
            <Text style={BOLD} className="text-2xl text-white tracking-tight">
              {savedOnly ? "Your Saved Agenda" : "Build Your Agenda"}
            </Text>
            <Text style={MEDIUM} className="mt-1 text-[13px] text-white/50">
              {savedOnly
                ? "Everything you've picked, across all days."
                : "Select sessions to personalize your schedule."}
            </Text>
          </View>
          <View className="items-end rounded-2xl border border-[#B974FF]/20 bg-[#B974FF]/10 px-3 py-2">
            <Text style={BOLD} className="text-base text-[#B974FF]">
              {selectedCount}
            </Text>
            <Text
              style={MEDIUM}
              className="text-[9px] uppercase tracking-wider text-[#B974FF]/70"
            >
              selected
            </Text>
          </View>
        </View>

        {!showSkeleton && (
          <>
            {!savedOnly && (
              <DayTabs
                days={days}
                activeDay={activeDay}
                onChange={setActiveDay}
              />
            )}
            <SearchBar
              value={searchQuery}
              onChangeText={setSearchQuery}
              savedOnly={savedOnly}
              savedCount={selectedCount}
              onToggleSaved={toggleSavedOnly}
            />
          </>
        )}
      </>
    ),
    [
      savedOnly,
      selectedCount,
      showSkeleton,
      days,
      activeDay,
      setActiveDay,
      searchQuery,
      setSearchQuery,
      toggleSavedOnly,
    ],
  );

  const empty = useMemo(() => {
    if (error) {
      return (
        <View className="items-center rounded-2xl border border-red-500/20 bg-red-500/10 p-6 mx-5">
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
      );
    }
    if (isSearching) {
      return (
        <EmptyState
          icon="search-outline"
          title="No Results Found"
          subtitle={`We couldn't find any sessions matching "${debouncedQuery}".`}
        />
      );
    }
    if (savedOnly) {
      return (
        <EmptyState
          icon="bookmark-outline"
          title="No Saved Sessions"
          subtitle="Tap the heart on any session to add it to your agenda."
        />
      );
    }
    return (
      <EmptyState
        icon="calendar-clear-outline"
        title="No Sessions"
        subtitle="There are no sessions scheduled for this day."
      />
    );
  }, [error, isSearching, savedOnly, debouncedQuery, load]);

  return (
    <View className="flex-1 mt-8 bg-[#0D0714]">
      <FlatList
        data={data}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listContent}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={7}
        removeClippedSubviews={Platform.OS === "android"}
      />

      {showSaveBar && (
        <SaveBar
          saving={saving}
          savedSuccess={savedSuccess}
          canSave={canSave}
          onSave={save}
        />
      )}
    </View>
  );
}

/* ==========================================================================
   STYLES (native styles for elements NativeWind can't handle reliably)
   ========================================================================== */

const styles = StyleSheet.create({
  listContent: {
    paddingBottom: 160,
  },
  searchInput: {
    ...MEDIUM,
    flex: 1,
    marginLeft: 10,
    color: "#FFF",
    fontSize: 14,
  },
  savedWrap: {
    marginLeft: 10,
  },
  savedButton: {
    height: 50,
    width: 50,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "#1A1524",
  },
  savedButtonActive: {
    backgroundColor: "#B974FF",
    borderColor: "#D9B3FF",
    shadowColor: "#B974FF",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 10,
    elevation: 6,
  },
  backWrap: {
    alignSelf: "flex-start",
    marginLeft: 20,
    marginBottom: 12,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(185,116,255,0.35)",
    backgroundColor: "rgba(185,116,255,0.12)",
  },
  heartRing: {
    ...StyleSheet.absoluteFill,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: ACCENT,
  },
  selectedCard: {
    backgroundColor: "#241640",
    borderColor: "#B974FF",
    borderWidth: 1,
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#B974FF",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 5,
  },
  unselectedCard: {
    backgroundColor: "#1A1524",
    borderColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderRadius: 16,
    overflow: "hidden",
  },
  saveBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 48,
    paddingBottom: 30,
    justifyContent: "flex-end",
  },
  saveBarGlow: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 120,
  },
  saveButton: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    overflow: Platform.OS === "android" ? "hidden" : "visible",
    backgroundColor: "#8B3FE8",
    shadowColor: "#B974FF",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 10,
  },
  saveButtonGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 17,
  },
});
