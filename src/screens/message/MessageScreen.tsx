// screens/message/MessageScreen.tsx
import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Animated,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { EVENT_ID } from "@/constants/theme";
import { getSession } from "../../config/chat";
import {
  getRooms,
  type RoomDayDto,
  type RoomDto,
} from "../../services/api/rooms";
import { logger } from "../../services/api/logger";

type Props = {
  navigation: { navigate: (screen: string, params: object) => void };
  route?: { params?: { eventId?: string | number } };
};

type Room = RoomDto & {
  day: number;
  brandName?: string | null;
  venue?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  type?: string | null;
};

type ViewMode = "list" | "grid";

const PAGE_SIZE = { list: 10, grid: 12 };
const VIEW_KEY = "cxo_rooms_view";
const GUTTER = 16;
const GAP = 12;

const C = {
  bg: "#05010F",
  surface: "#110B22",
  border: "rgba(255,255,255,0.08)",
  text: "#FFFFFF",
  sub: "#A39BB8",
  faint: "#6F6685",
  accent: "#B974FF",
  accentSoft: "rgba(185,116,255,0.16)",
  danger: "#F87171",
};

function clock(value?: string | null) {
  const m = value?.match(/[ T](\d{2}):(\d{2})/);
  if (!m) return null;
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? "AM" : "PM"}`;
}

function timeRange(room: Room) {
  return [clock(room.startTime), clock(room.endTime)]
    .filter(Boolean)
    .join(" – ");
}

type CardProps = { room: Room; onPress: (room: Room) => void };

const Badge = ({ type }: { type?: string | null }) =>
  type ? (
    <View style={s.badge}>
      <Text style={s.badgeText}>{type.toUpperCase()}</Text>
    </View>
  ) : null;

const Meta = ({
  icon,
  label,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label?: string | null;
}) =>
  label ? (
    <View style={s.meta}>
      <Ionicons name={icon} size={13} color={C.faint} />
      <Text style={s.metaText} numberOfLines={1}>
        {label}
      </Text>
    </View>
  ) : null;

// Layout styles live on the inner View: NativeWind can drop function styles on Pressable.
const Touchable = ({
  onPress,
  width,
  children,
}: {
  onPress: () => void;
  width?: number;
  children: React.ReactNode;
}) => {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (value: number) =>
    Animated.spring(scale, {
      toValue: value,
      speed: 40,
      bounciness: 4,
      useNativeDriver: true,
    }).start();
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => to(0.97)}
      onPressOut={() => to(1)}
      accessibilityRole="button"
    >
      <Animated.View style={{ width, transform: [{ scale }] }}>
        {children}
      </Animated.View>
    </Pressable>
  );
};

const ListCard = memo(({ room, onPress }: CardProps) => (
  <Touchable onPress={() => onPress(room)}>
    <View style={s.listCard}>
      <View style={s.avatar}>
        <Text style={s.initial}>
          {(room.brandName || room.name).charAt(0).toUpperCase()}
        </Text>
      </View>
      <View style={s.listBody}>
        {!!room.brandName && (
          <Text style={s.brand} numberOfLines={1}>
            {room.brandName}
          </Text>
        )}
        <Text style={s.name} numberOfLines={2}>
          {room.name}
        </Text>
        <Meta icon="time-outline" label={timeRange(room)} />
        <Meta icon="location-outline" label={room.venue} />
      </View>
      <Ionicons name="chevron-forward" size={18} color={C.faint} />
    </View>
  </Touchable>
));

const GridCard = memo(
  ({ room, onPress, width }: CardProps & { width: number }) => (
    <Touchable onPress={() => onPress(room)} width={width}>
      <View style={s.gridCard}>
        <View style={s.gridTop}>
          <View style={s.avatarSmall}>
            <Text style={s.initialSmall}>
              {(room.brandName || room.name).charAt(0).toUpperCase()}
            </Text>
          </View>
          <Badge type={room.type} />
        </View>
        {!!room.brandName && (
          <Text style={s.brand} numberOfLines={1}>
            {room.brandName}
          </Text>
        )}
        <Text style={s.gridName} numberOfLines={3}>
          {room.name}
        </Text>
        <View style={s.gridFooter}>
          <Meta icon="time-outline" label={clock(room.startTime)} />
          <Meta icon="location-outline" label={room.venue} />
        </View>
      </View>
    </Touchable>
  ),
);

const Chip = ({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) => (
  <Pressable onPress={onPress}>
    <View style={[s.chip, active && s.chipActive]}>
      <Text style={[s.chipText, active && s.chipTextActive]}>{label}</Text>
    </View>
  </Pressable>
);

function Skeleton({
  mode,
  width,
  count,
}: {
  mode: ViewMode;
  width: number;
  count: number;
}) {
  const opacity = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    const loop = Animated.loop(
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
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  const line = (w: `${number}%`, h = 11) => (
    <View style={[s.bone, { width: w, height: h }]} />
  );

  return (
    <Animated.View
      style={[mode === "grid" ? s.skeletonGrid : s.skeletonList, { opacity }]}
    >
      {Array.from({ length: count }, (_, i) =>
        mode === "grid" ? (
          <View key={i} style={[s.gridCard, { width }]}>
            <View style={[s.avatarSmall, s.boneColor, { marginBottom: 6 }]} />
            {line("45%", 9)}
            {line("95%", 13)}
            {line("70%", 13)}
            <View style={s.gridFooter}>
              {line("55%")}
              {line("40%")}
            </View>
          </View>
        ) : (
          <View key={i} style={s.listCard}>
            <View style={[s.avatar, s.boneColor, { borderWidth: 0 }]} />
            <View style={[s.listBody, { gap: 9 }]}>
              {line("30%", 9)}
              {line("90%", 13)}
              {line("55%")}
              {line("35%")}
            </View>
          </View>
        ),
      )}
    </Animated.View>
  );
}

export default function MessageScreen({ navigation, route }: Props) {
  const eventId = route?.params?.eventId ?? EVENT_ID;
  const { width } = useWindowDimensions();
  const cardWidth = (width - GUTTER * 2 - GAP) / 2;

  const [days, setDays] = useState<RoomDayDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [day, setDay] = useState<number | null>(null);
  const [mode, setMode] = useState<ViewMode>("list");
  const [visible, setVisible] = useState(PAGE_SIZE.list);
  const [loadingMore, setLoadingMore] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const requestId = useRef(0);
  const [switching, setSwitching] = useState(false);
  const switchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  const showSkeleton = useCallback(() => {
    clearTimeout(switchTimer.current);
    setSwitching(true);
    switchTimer.current = setTimeout(() => setSwitching(false), 450);
  }, []);

  useEffect(() => () => clearTimeout(switchTimer.current), []);

  useEffect(() => {
    AsyncStorage.getItem(VIEW_KEY)
      .then((v) => {
        if (v === "list" || v === "grid") {
          setMode(v);
          setVisible(PAGE_SIZE[v]);
        }
      })
      .catch(() => {});
    return () => clearTimeout(timer.current);
  }, []);

  const resetPaging = useCallback((next: ViewMode) => {
    clearTimeout(timer.current);
    timer.current = undefined;
    setLoadingMore(false);
    setVisible(PAGE_SIZE[next]);
  }, []);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setError(null);
    try {
      logger.info("room-list: loading rooms", { eventId });
      const session = await getSession("private");
      const result = await getRooms(eventId, session?.token);
      if (id === requestId.current) setDays(result);
    } catch (e) {
      if (id !== requestId.current) return;
      logger.warn("room-list: failed to load rooms", String(e));
      setError("Couldn't load rooms. Pull down to try again.");
    }
    if (id === requestId.current) {
      setLoading(false);
      setRefreshing(false);
    }
  }, [eventId]);

  useEffect(() => {
    setLoading(true);
    load();
    return () => {
      requestId.current++;
    };
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return days
      .filter((d) => day === null || d.day === day)
      .flatMap((d) => d.rooms.map((r): Room => ({ ...r, day: d.day })))
      .filter(
        (r) =>
          !q ||
          [r.name, r.brandName, r.venue].some((v) =>
            v?.toLowerCase().includes(q),
          ),
      );
  }, [days, day, query]);

  const data = useMemo(() => filtered.slice(0, visible), [filtered, visible]);
  const hasMore = visible < filtered.length;

  const loadMore = useCallback(() => {
    if (!hasMore || timer.current) return;
    setLoadingMore(true);
    timer.current = setTimeout(() => {
      timer.current = undefined;
      setVisible((n) => n + PAGE_SIZE[mode]);
      setLoadingMore(false);
    }, 350);
  }, [hasMore, mode]);

  const changeMode = (next: ViewMode) => {
    if (next === mode) return;
    setMode(next);
    resetPaging(next);
    showSkeleton();
    AsyncStorage.setItem(VIEW_KEY, next).catch(() => {});
  };

  const changeDay = (next: number | null) => {
    if (next === day) return;
    setDay(next);
    resetPaging(mode);
    showSkeleton();
  };

  const openRoom = useCallback(
    (room: Room) => {
      logger.info("room-list: opening room", { id: room.id });
      navigation.navigate("ChatRoom", {
        roomId: room.id,
        chatType: "private",
        title: room.name,
      });
    },
    [navigation],
  );

  const renderItem = useCallback(
    ({ item }: { item: Room }) =>
      mode === "grid" ? (
        <GridCard room={item} width={cardWidth} onPress={openRoom} />
      ) : (
        <ListCard room={item} onPress={openRoom} />
      ),
    [mode, cardWidth, openRoom],
  );

  return (
    <View style={s.screen}>
      <View style={s.header}>
        <View style={s.headerText}>
          <Text style={s.title}>Messages</Text>
          <Text style={s.subtitle}>
            {loading
              ? "Loading rooms…"
              : `${filtered.length} ${filtered.length === 1 ? "room" : "rooms"}`}
          </Text>
        </View>
        <View style={s.toggle}>
          {(["list", "grid"] as const).map((m) => (
            <Pressable
              key={m}
              onPress={() => changeMode(m)}
              accessibilityLabel={`${m} view`}
            >
              <View style={[s.toggleBtn, mode === m && s.toggleActive]}>
                <Ionicons
                  name={m === "list" ? "list" : "grid"}
                  size={18}
                  color={mode === m ? C.text : C.faint}
                />
              </View>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={s.search}>
        <Ionicons name="search" size={18} color={C.faint} />
        <TextInput
          style={s.input}
          value={query}
          onChangeText={(t) => {
            setQuery(t);
            resetPaging(mode);
          }}
          placeholder="Search session, brand or venue"
          placeholderTextColor={C.faint}
          returnKeyType="search"
        />
        {!!query && (
          <Pressable
            hitSlop={10}
            onPress={() => {
              setQuery("");
              resetPaging(mode);
            }}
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
          contentContainerStyle={s.chips}
          keyboardShouldPersistTaps="handled"
        >
          <Chip
            label="All days"
            active={day === null}
            onPress={() => changeDay(null)}
          />
          {days.map((d) => (
            <Chip
              key={d.day}
              label={`Day ${d.day}`}
              active={day === d.day}
              onPress={() => changeDay(d.day)}
            />
          ))}
        </ScrollView>
      </View>

      {!!error && <Text style={s.error}>{error}</Text>}

      {loading || switching ? (
        <View style={s.skeletonWrap}>
          <Skeleton
            mode={mode}
            width={cardWidth}
            count={mode === "grid" ? 6 : 5}
          />
        </View>
      ) : (
        <FlatList
          key={`${mode}-${day}`}
          data={data}
          renderItem={renderItem}
          keyExtractor={(r) => `${r.day}-${r.id}`}
          numColumns={mode === "grid" ? 2 : 1}
          columnWrapperStyle={mode === "grid" ? s.column : undefined}
          contentContainerStyle={s.content}
          ItemSeparatorComponent={() => <View style={s.separator} />}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          initialNumToRender={8}
          windowSize={7}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor={C.accent}
              colors={[C.accent]}
              onRefresh={() => {
                setRefreshing(true);
                resetPaging(mode);
                load();
              }}
            />
          }
          ListFooterComponent={
            loadingMore ? (
              <View style={s.more}>
                <Skeleton mode={mode} width={cardWidth} count={2} />
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            error ? undefined : (
              <View style={s.empty}>
                <View style={s.emptyIcon}>
                  <Ionicons
                    name="chatbubbles-outline"
                    size={32}
                    color={C.accent}
                  />
                </View>
                <Text style={s.emptyTitle}>
                  {query ? "No matches" : "No rooms yet"}
                </Text>
                <Text style={s.emptyBody}>
                  {query
                    ? "Try another session, brand or venue."
                    : "Rooms will appear here once they open."}
                </Text>
              </View>
            )
          }
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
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
  toggle: {
    flexDirection: "row",
    padding: 4,
    gap: 4,
    borderRadius: 14,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  toggleBtn: {
    width: 38,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  toggleActive: { backgroundColor: C.accent },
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
  chip: {
    paddingHorizontal: 16,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  chipActive: { backgroundColor: C.accentSoft, borderColor: C.accent },
  chipText: { color: C.sub, fontSize: 13, fontWeight: "600" },
  chipTextActive: { color: C.text },
  content: { paddingHorizontal: GUTTER, paddingBottom: 120, flexGrow: 1 },
  column: { gap: GAP },
  separator: { height: GAP },
  listCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 14,
    borderRadius: 20,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  listBody: { flex: 1, gap: 4 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.accentSoft,
    borderWidth: 1,
    borderColor: "rgba(185,116,255,0.35)",
  },
  initial: { color: C.accent, fontSize: 20, fontWeight: "700" },
  brand: {
    color: C.accent,
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.4,
  },
  name: { color: C.text, fontSize: 15, lineHeight: 20, fontWeight: "600" },
  meta: { flexDirection: "row", alignItems: "center", gap: 5 },
  metaText: { color: C.sub, fontSize: 12, flexShrink: 1 },
  gridCard: {
    height: 210,
    padding: 14,
    borderRadius: 22,
    gap: 6,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  gridTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  avatarSmall: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.accentSoft,
  },
  initialSmall: { color: C.accent, fontSize: 16, fontWeight: "700" },
  badge: {
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 8,
    flexShrink: 1,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  badgeText: {
    color: C.sub,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  gridName: { color: C.text, fontSize: 14, lineHeight: 19, fontWeight: "600" },
  gridFooter: { marginTop: "auto", gap: 4 },
  error: {
    color: C.danger,
    fontSize: 13,
    paddingHorizontal: GUTTER,
    paddingBottom: 8,
  },
  skeletonWrap: { flex: 1, paddingHorizontal: GUTTER, overflow: "hidden" },
  skeletonList: { gap: GAP },
  skeletonGrid: { flexDirection: "row", flexWrap: "wrap", gap: GAP },
  bone: { borderRadius: 6, backgroundColor: "rgba(255,255,255,0.08)" },
  boneColor: { backgroundColor: "rgba(255,255,255,0.08)" },
  more: { paddingTop: GAP },
  empty: { alignItems: "center", paddingTop: 72, paddingHorizontal: 32 },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.accentSoft,
  },
  emptyTitle: { color: C.text, fontSize: 17, fontWeight: "600", marginTop: 16 },
  emptyBody: { color: C.sub, fontSize: 13, textAlign: "center", marginTop: 6 },
});
