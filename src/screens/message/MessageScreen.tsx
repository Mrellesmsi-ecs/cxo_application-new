// screens/message/MessageScreen.tsx
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";
import AsyncStorage from "@react-native-async-storage/async-storage";
import PullToRefresh from "../../components/layout/PullTabRefresh";
import { openChatRoom } from "../../navigation/navigationRef";
import { Ionicons } from "@expo/vector-icons";
import { EVENT_ID } from "@/constants/theme";
import { useDebouncedSearch } from "../../hooks/useDebounced";
import { useRooms, type Room } from "../../hooks/useRooms";
import {
  C,
  Chip,
  EmptyState,
  GAP,
  GUTTER,
  GridCard,
  ListCard,
  Skeleton,
  ViewToggle,
  type ViewMode,
} from "@/components/ui/RoomComponents";

type Props = {
  route?: { params?: { eventId?: string | number } };
};

const VIEW_KEY = "cxo_rooms_view";
const PAGE_SIZE: Record<ViewMode, number> = { list: 10, grid: 12 };
const SWITCH_MS = 250;
const LOAD_MORE_MS = 200;

const Separator = () => <View style={styles.separator} />;

function useViewMode() {
  const [mode, setMode] = useState<ViewMode>("list");

  useEffect(() => {
    AsyncStorage.getItem(VIEW_KEY)
      .then((saved) => {
        if (saved === "list" || saved === "grid") setMode(saved);
      })
      .catch(() => {});
  }, []);

  const change = useCallback((next: ViewMode) => {
    setMode(next);
    AsyncStorage.setItem(VIEW_KEY, next).catch(() => {});
  }, []);

  return [mode, change] as const;
}

/** Reveals `items` one page at a time, starting over whenever `resetKey` changes. */
function useLazyList<T>(items: T[], pageSize: number, resetKey: string) {
  const [state, setState] = useState({ key: resetKey, pages: 1 });
  const [loadingMore, setLoadingMore] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const pages = state.key === resetKey ? state.pages : 1;

  useEffect(() => {
    return () => {
      clearTimeout(timer.current);
      timer.current = undefined;
      setLoadingMore(false);
    };
  }, [resetKey]);

  const data = useMemo(
    () => items.slice(0, pages * pageSize),
    [items, pages, pageSize],
  );
  const hasMore = data.length < items.length;

  const loadMore = useCallback(() => {
    if (!hasMore || timer.current) return;
    setLoadingMore(true);
    timer.current = setTimeout(() => {
      timer.current = undefined;
      setLoadingMore(false);
      setState({ key: resetKey, pages: pages + 1 });
    }, LOAD_MORE_MS);
  }, [hasMore, pages, resetKey]);

  return { data, loadingMore, loadMore };
}

/** True for a moment after `key` changes, to show the skeleton between layouts. */
function useTransition(key: string) {
  const [settled, setSettled] = useState(key);

  useEffect(() => {
    const id = setTimeout(() => setSettled(key), SWITCH_MS);
    return () => clearTimeout(id);
  }, [key]);

  return settled !== key;
}

export default function MessageScreen({ route }: Props) {
  const eventId = route?.params?.eventId ?? EVENT_ID;
  const { width } = useWindowDimensions();
  const cardWidth = (width - GUTTER * 2 - GAP) / 2;

  const { rooms, days, loading, refreshing, error, refresh } =
    useRooms(eventId);
  const { query, setQuery, clear, term, isActive } = useDebouncedSearch({
    minLength: 2,
  });
  const [mode, setMode] = useViewMode();
  const [day, setDay] = useState<number | null>(null);

  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });

  const filtered = useMemo(
    () =>
      rooms.filter(
        (room) =>
          (day === null || room.day === day) &&
          (!term || room.searchText.includes(term)),
      ),
    [rooms, day, term],
  );

  const layoutKey = `${mode}-${day}`;
  const switching = useTransition(layoutKey);
  const { data, loadingMore, loadMore } = useLazyList(
    filtered,
    PAGE_SIZE[mode],
    `${layoutKey}-${term}`,
  );

  const busy = loading || refreshing || switching;

  const renderItem = useCallback(
    ({ item }: { item: Room }) =>
      mode === "grid" ? (
        <GridCard room={item} width={cardWidth} onPress={openChatRoom} />
      ) : (
        <ListCard room={item} onPress={openChatRoom} />
      ),
    [mode, cardWidth],
  );

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Chat rooms</Text>
          <Text style={styles.subtitle}>
            {loading
              ? "Loading rooms…"
              : `${filtered.length} ${filtered.length === 1 ? "room" : "rooms"}`}
          </Text>
        </View>
        <ViewToggle mode={mode} onChange={setMode} />
      </View>

      <View style={styles.search}>
        <Ionicons name="search" size={18} color={C.faint} />
        <TextInput
          style={styles.input}
          value={query}
          onChangeText={setQuery}
          placeholder="Search session, brand, venue or ID"
          placeholderTextColor={C.faint}
          returnKeyType="search"
          autoCorrect={false}
        />
        {!!query && (
          <Pressable
            hitSlop={10}
            onPress={clear}
            accessibilityLabel="Clear search"
          >
            <Ionicons name="close-circle" size={18} color={C.faint} />
          </Pressable>
        )}
      </View>

      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
          keyboardShouldPersistTaps="handled"
        >
          <Chip
            label="All days"
            value={null}
            active={day === null}
            onSelect={setDay}
          />
          {days.map((d) => (
            <Chip
              key={d}
              label={`Day ${d}`}
              value={d}
              active={day === d}
              onSelect={setDay}
            />
          ))}
        </ScrollView>
      </View>

      {!!error && <Text style={styles.error}>{error}</Text>}

      <PullToRefresh scrollY={scrollY} enabled={!busy} onRefresh={refresh}>
        <Animated.FlatList
          key={layoutKey}
          data={busy ? [] : data}
          onScroll={onScroll}
          scrollEventThrottle={16}
          renderItem={renderItem}
          keyExtractor={(room) => room.key}
          numColumns={mode === "grid" ? 2 : 1}
          columnWrapperStyle={mode === "grid" ? styles.column : undefined}
          contentContainerStyle={styles.content}
          ItemSeparatorComponent={Separator}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          initialNumToRender={6}
          maxToRenderPerBatch={8}
          windowSize={7}
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.more}>
                <Skeleton mode={mode} width={cardWidth} count={2} />
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            busy ? (
              <Skeleton
                mode={mode}
                width={cardWidth}
                count={mode === "grid" ? 6 : 5}
              />
            ) : error ? undefined : (
              <EmptyState searching={isActive} />
            )
          }
        />
      </PullToRefresh>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: GUTTER,
    paddingTop: 16,
    paddingBottom: 14,
  },
  headerText: { flex: 1 },
  title: {
    color: C.text,
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  subtitle: { color: C.sub, fontSize: 13, marginTop: 2 },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: GUTTER,
    paddingHorizontal: 14,
    height: 48,
    borderRadius: 16,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  input: { flex: 1, color: C.text, fontSize: 15, paddingVertical: 0 },
  chips: { paddingHorizontal: GUTTER, paddingVertical: 14, gap: 8 },
  content: { paddingHorizontal: GUTTER, paddingBottom: 120, flexGrow: 1 },
  column: { gap: GAP },
  separator: { height: GAP },
  more: { paddingTop: GAP },
  error: {
    color: C.danger,
    fontSize: 13,
    paddingHorizontal: GUTTER,
    paddingBottom: 8,
  },
});
