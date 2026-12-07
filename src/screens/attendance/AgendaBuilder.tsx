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
  FlatList,
  LayoutAnimation,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  UIManager,
  View,
  Keyboard,
  StyleSheet,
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
import { ACCENT, MEDIUM, BOLD, EVENT_ID } from "../../constants/theme";

// Enable LayoutAnimation on Android
if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const SEMI = { fontFamily: "Poppins_600SemiBold" };
const SEARCH_DEBOUNCE_MS = 300;

type IconName = React.ComponentProps<typeof Ionicons>["name"];

/* ==========================================================================
   HOOK: Logic & Data Fetching (Unchanged)
   ========================================================================== */

function useAgendaBuilder() {
  const { user, loading: authLoading } = useAuth();
  const token = user?.token;

  const [items, setItems] = useState<AgendaBuilderItem[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [activeDay, setActiveDay] = useState<number>(1);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [dirty, setDirty] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  const successPlayer = useAudioPlayer({
    uri: "https://actions.google.com/sounds/v1/cartoon/pop.ogg",
  });

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  const load = useCallback(async () => {
    if (authLoading) return;
    setLoading(true);
    setError(null);
    try {
      const [list, saved] = await Promise.all([
        getAgendaBuilderItems(EVENT_ID, token),
        token ? getSelectedAgendas(EVENT_ID, token) : Promise.resolve([]),
      ]);
      setItems(list);
      setSelected(new Set(saved));
      setDirty(false);
      setSaveError(null);
      setActiveDay((prev) =>
        list.some((i) => i.day === prev) ? prev : (list[0]?.day ?? 1),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the agenda.");
    } finally {
      setLoading(false);
    }
  }, [token, authLoading]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleItem = (id: string) => {
    const itemToToggle = items.find((i) => i.id === id);
    if (!itemToToggle) return;

    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        const conflictingItem = items.find(
          (i) => i.startMinutes === itemToToggle.startMinutes && prev.has(i.id),
        );
        if (conflictingItem) next.delete(conflictingItem.id);
        next.add(id);
      }
      return next;
    });

    setDirty(true);
    setSaveError(null);
    setSavedSuccess(false);
  };

  const playSuccessSound = () => {
    try {
      successPlayer.seekTo(0);
      successPlayer.play();
    } catch (e) {
      console.log("Audio error", e);
    }
  };

  const save = async () => {
    if (saving || !token || !dirty) return;
    Keyboard.dismiss();
    setSaving(true);
    setSavedSuccess(false);
    setSaveError(null);

    try {
      await saveSelectedAgendas(EVENT_ID, [...selected], token);
      setDirty(false);
      setSaving(false);
      setSavedSuccess(true);
      playSuccessSound();
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (e) {
      setSaveError(
        e instanceof Error ? e.message : "Could not save your agenda.",
      );
      setSaving(false);
    }
  };

  const days = useMemo(
    () => [...new Set(items.map((i) => i.day))].sort((a, b) => a - b),
    [items],
  );

  const visibleItems = useMemo(() => {
    let filtered = items.filter((i) => i.day === activeDay);
    if (debouncedQuery.length >= 3) {
      const lowerQ = debouncedQuery.toLowerCase();
      filtered = filtered.filter(
        (i) =>
          i.title.toLowerCase().includes(lowerQ) ||
          (i.location && i.location.toLowerCase().includes(lowerQ)) ||
          (i.type && i.type.toLowerCase().includes(lowerQ)),
      );
    }
    return filtered.sort((a, b) => a.startMinutes - b.startMinutes);
  }, [items, activeDay, debouncedQuery]);

  const groupedItems = useMemo(() => {
    const groups: {
      timeLabel: string;
      startMinutes: number;
      items: AgendaBuilderItem[];
    }[] = [];
    visibleItems.forEach((item) => {
      const existingGroup = groups.find(
        (g) => g.startMinutes === item.startMinutes,
      );
      if (existingGroup) {
        existingGroup.items.push(item);
      } else {
        groups.push({
          timeLabel: item.startLabel,
          startMinutes: item.startMinutes,
          items: [item],
        });
      }
    });
    return groups;
  }, [visibleItems]);

  return {
    items,
    selected,
    activeDay,
    setActiveDay,
    days,
    visibleItems,
    groupedItems,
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
  };
}

/* ==========================================================================
   UI COMPONENTS
   ========================================================================== */

// Custom Segmented Control (Like the second image)
function DayTabs({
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

  // Calculate pill position based on active index
  useEffect(() => {
    const activeIndex = days.indexOf(activeDay);
    if (activeIndex !== -1) {
      Animated.spring(slideAnim, {
        toValue: activeIndex * (containerWidth / days.length),
        useNativeDriver: true,
        bounciness: 5,
        speed: 15,
      }).start();
    }
  }, [activeDay, days, containerWidth]);

  const tabWidth = containerWidth / days.length;

  return (
    <View className="px-5 mb-5">
      <View
        className="flex-row bg-[#1A1524] rounded-full p-1 relative overflow-hidden"
        onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width - 8)} // minus padding
      >
        {/* Animated Sliding Pill */}
        {containerWidth > 0 && (
          <Animated.View
            style={{
              position: "absolute",
              top: 4,
              bottom: 4,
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

        {/* Tab Labels */}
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
}

function SearchBar({
  value,
  onChangeText,
}: {
  value: string;
  onChangeText: (text: string) => void;
}) {
  return (
    <View className="mb-5 px-5">
      <View className="flex-row items-center rounded-2xl border border-white/10 bg-[#1A1524] px-4 py-3">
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
          style={{
            ...MEDIUM,
            flex: 1,
            marginLeft: 10,
            color: "#FFF",
            fontSize: 14,
          }}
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
    </View>
  );
}

function TimeDivider({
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
}

function AgendaCard({
  item,
  selected,
  onToggle,
  hasConflict,
}: {
  item: AgendaBuilderItem;
  selected: boolean;
  onToggle: () => void;
  hasConflict: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const shakeAnim = useRef(new Animated.Value(0)).current;

  // Heart Animation State
  const heartScale = useRef(new Animated.Value(1)).current;

  const handlePress = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded(!expanded);
  };

  const handleToggle = () => {
    // Pop animation for the heart
    if (!hasConflict && !selected) {
      Animated.sequence([
        Animated.timing(heartScale, {
          toValue: 1.3,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.spring(heartScale, {
          toValue: 1,
          friction: 3,
          tension: 40,
          useNativeDriver: true,
        }),
      ]).start();
    }

    if (hasConflict) {
      Animated.sequence([
        Animated.timing(shakeAnim, {
          toValue: 8,
          duration: 50,
          useNativeDriver: true,
        }),
        Animated.timing(shakeAnim, {
          toValue: -8,
          duration: 50,
          useNativeDriver: true,
        }),
        Animated.timing(shakeAnim, {
          toValue: 8,
          duration: 50,
          useNativeDriver: true,
        }),
        Animated.timing(shakeAnim, {
          toValue: 0,
          duration: 50,
          useNativeDriver: true,
        }),
      ]).start();
    }
    onToggle();
  };

  return (
    <Animated.View
      style={{ transform: [{ translateX: shakeAnim }] }}
      className="mb-3 px-5"
    >
      <Pressable
        onPress={handlePress}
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
            {item.endLabel && (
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

          <View className="justify-center pr-4">
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                handleToggle();
              }}
              hitSlop={10}
              className={`h-9 w-9 items-center justify-center rounded-full ${
                selected ? "bg-[#B974FF]/20" : "bg-white/5"
              }`}
            >
              <Animated.View style={{ transform: [{ scale: heartScale }] }}>
                <Ionicons
                  name={selected ? "heart" : "heart-outline"}
                  size={22}
                  color={selected ? ACCENT : "rgba(255,255,255,0.4)"}
                />
              </Animated.View>
            </Pressable>
          </View>
        </View>
      </Pressable>
    </Animated.View>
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
}

function SkeletonCard() {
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
}

/* ==========================================================================
   MAIN SCREEN COMPONENT
   ========================================================================== */

export default function AgendaBuilder() {
  const [fontsLoaded] = useFonts({
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });

  const {
    activeDay,
    setActiveDay,
    days,
    selected,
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
    groupedItems,
    searchQuery,
    setSearchQuery,
  } = useAgendaBuilder();

  const showSkeleton = loading || !fontsLoaded || authLoading;
  const canSave = !!token && dirty && !saving;

  const scaleAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (savedSuccess) {
      scaleAnim.setValue(0);
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 4,
        tension: 40,
        useNativeDriver: true,
      }).start();
    }
  }, [savedSuccess, scaleAnim]);

  const listData = useMemo(() => {
    if (showSkeleton) {
      return [
        { renderType: "skeleton", id: "skel-1" },
        { renderType: "skeleton", id: "skel-2" },
        { renderType: "skeleton", id: "skel-3" },
        { renderType: "skeleton", id: "skel-4" },
      ];
    }

    const flat: any[] = [];
    groupedItems.forEach((group) => {
      const hasSelectedInGroup = group.items.some((i) => selected.has(i.id));
      flat.push({
        renderType: "divider",
        id: `divider-${group.startMinutes}`,
        label: group.timeLabel,
        hasSelection: hasSelectedInGroup,
      });
      group.items.forEach((item) => {
        flat.push({ ...item, renderType: "item" });
      });
    });

    return flat;
  }, [groupedItems, showSkeleton, selected]);

  const checkConflict = (item: AgendaBuilderItem) => {
    if (selected.has(item.id)) return false;
    return groupedItems
      .flatMap((g) => g.items)
      .some(
        (i) =>
          i.startMinutes === item.startMinutes &&
          i.id !== item.id &&
          selected.has(i.id),
      );
  };

  return (
    <View className="flex-1 mt-8 bg-[#0D0714]">
      <FlatList
        data={listData}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 140 }}
        ListHeaderComponent={
          <>
            <View className="mb-4 flex-row items-end justify-between px-5">
              <View className="flex-1 pr-3">
                <Text
                  style={BOLD}
                  className="text-2xl text-white tracking-tight"
                >
                  Build Your Agenda
                </Text>
                <Text style={MEDIUM} className="mt-1 text-[13px] text-white/50">
                  Select sessions to personalize your schedule.
                </Text>
              </View>
              <View className="items-end rounded-2xl border border-[#B974FF]/20 bg-[#B974FF]/10 px-3 py-2">
                <Text style={BOLD} className="text-base text-[#B974FF]">
                  {selected.size}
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
                <DayTabs
                  days={days}
                  activeDay={activeDay}
                  onChange={setActiveDay}
                />
                <SearchBar value={searchQuery} onChangeText={setSearchQuery} />
              </>
            )}
          </>
        }
        renderItem={({ item }) => {
          if (item.renderType === "skeleton") return <SkeletonCard />;
          if (item.renderType === "divider")
            return (
              <TimeDivider
                label={item.label}
                hasSelection={item.hasSelection}
              />
            );

          if (item.renderType === "item") {
            const agendaItem = item as AgendaBuilderItem;
            const conflict = checkConflict(agendaItem);
            return (
              <AgendaCard
                item={agendaItem}
                selected={selected.has(agendaItem.id)}
                onToggle={() => toggleItem(agendaItem.id)}
                hasConflict={conflict}
              />
            );
          }
          return null;
        }}
        ListEmptyComponent={
          <View className="px-5 mt-2">
            {error ? (
              <View className="items-center rounded-2xl border border-red-500/20 bg-red-500/10 p-6 mx-5">
                <Ionicons
                  name="cloud-offline-outline"
                  size={32}
                  color="#F87171"
                />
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
            ) : searchQuery.length >= 3 ? (
              <EmptyState
                icon="search-outline"
                title="No Results Found"
                subtitle={`We couldn't find any sessions matching "${searchQuery}".`}
              />
            ) : (
              <EmptyState
                icon="calendar-clear-outline"
                title="No Sessions"
                subtitle="There are no sessions scheduled for this day."
              />
            )}
          </View>
        }
      />

      {/* Fixed Floating Save Button Container */}
      {(dirty || saving || savedSuccess) && (
        <View style={styles.floatingSaveContainer} pointerEvents="box-none">
          <View style={styles.floatingSaveGradient} />
          <Pressable
            onPress={save}
            disabled={!canSave && !savedSuccess}
            style={styles.saveButtonPressable}
          >
            <LinearGradient
              colors={
                savedSuccess ? ["#34D399", "#10B981"] : ["#B974FF", "#8B3FE8"]
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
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
                <>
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

// Native styles for elements that crash NativeWind
const styles = StyleSheet.create({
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
  floatingSaveContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingBottom: 30, // Extra padding for safe area on iPhones
    paddingTop: 40, // Space for the gradient to fade in
    justifyContent: "flex-end",
  },
  floatingSaveGradient: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#0D0714",
    opacity: 0.95,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    // Gradient simulation using borders/backgrounds
    borderTopWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
  },
  saveButtonPressable: {
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  saveButtonGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    paddingHorizontal: 24,
  },
});
