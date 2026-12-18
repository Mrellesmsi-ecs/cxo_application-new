// screens/message/RoomComponents.tsx
import React, { memo, useEffect, useRef } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { Room } from "../../hooks/useRooms";
import { LikeButton } from "@/screens/message/LikedRooms";

export type ViewMode = "list" | "grid";

export const GUTTER = 16;
export const GAP = 12;

export const C = {
  bg: "#05010F",
  surface: "#110B22",
  border: "rgba(255,255,255,0.08)",
  text: "#FFFFFF",
  sub: "#A39BB8",
  faint: "#6F6685",
  accent: "#B974FF",
  accentSoft: "rgba(185,116,255,0.16)",
  danger: "#F87171",
  bone: "rgba(255,255,255,0.08)",
};

/* ------------------------------- view toggle ------------------------------- */

const MODES = [
  { value: "list", icon: "list" },
  { value: "grid", icon: "grid" },
] as const;

const SEG_WIDTH = 40;
const SEG_GAP = 4;

export const ViewToggle = memo(function ViewToggle({
  mode,
  onChange,
}: {
  mode: ViewMode;
  onChange: (mode: ViewMode) => void;
}) {
  const x = useRef(new Animated.Value(mode === "grid" ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(x, {
      toValue: mode === "grid" ? 1 : 0,
      speed: 20,
      bounciness: 4,
      useNativeDriver: true,
    }).start();
  }, [mode, x]);

  return (
    <View style={s.toggle}>
      {/* Always mounted with its radius set, so Android never draws it square. */}
      <Animated.View
        style={[
          s.thumb,
          {
            transform: [
              {
                translateX: x.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, SEG_WIDTH + SEG_GAP],
                }),
              },
            ],
          },
        ]}
      />
      {MODES.map(({ value, icon }) => (
        <Pressable
          key={value}
          onPress={() => onChange(value)}
          accessibilityRole="button"
          accessibilityLabel={`${value} view`}
          accessibilityState={{ selected: mode === value }}
        >
          <View style={s.segment}>
            <Ionicons
              name={icon}
              size={18}
              color={mode === value ? C.text : C.faint}
            />
          </View>
        </Pressable>
      ))}
    </View>
  );
});

/* ------------------------------- filter chip ------------------------------- */

export const Chip = memo(function Chip({
  label,
  value,
  active,
  onSelect,
}: {
  label: string;
  value: number | null;
  active: boolean;
  onSelect: (value: number | null) => void;
}) {
  return (
    <Pressable onPress={() => onSelect(value)}>
      <View style={[s.chip, active && s.chipActive]}>
        <Text style={[s.chipText, active && s.chipTextActive]}>{label}</Text>
      </View>
    </Pressable>
  );
});

/* -------------------------------- room cards ------------------------------- */

type CardProps = { room: Room; onPress: (room: Room) => void };

function Touchable({
  onPress,
  width,
  children,
}: {
  onPress: () => void;
  width?: number;
  children: React.ReactNode;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const animateTo = (toValue: number) =>
    Animated.spring(scale, {
      toValue,
      speed: 40,
      bounciness: 4,
      useNativeDriver: true,
    }).start();

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => animateTo(0.97)}
      onPressOut={() => animateTo(1)}
      accessibilityRole="button"
    >
      <Animated.View style={{ width, transform: [{ scale }] }}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

function Meta({
  icon,
  label,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
}) {
  if (!label) return null;
  return (
    <View style={s.meta}>
      <Ionicons name={icon} size={13} color={C.faint} />
      <Text style={s.metaText} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function BrandRow({ room }: { room: Room }) {
  return (
    <View style={s.brandRow}>
      <Text style={s.brand} numberOfLines={1}>
        {room.brand}
      </Text>
      <View style={s.idPill}>
        <Text style={s.idText}>Room ID: {room.id}</Text>
      </View>
    </View>
  );
}

const initialOf = (room: Room) =>
  (room.brand || room.name).charAt(0).toUpperCase();

export const ListCard = memo(function ListCard({ room, onPress }: CardProps) {
  return (
    <Touchable onPress={() => onPress(room)}>
      <View style={s.listCard}>
        <View style={s.avatar}>
          <Text style={s.initial}>{initialOf(room)}</Text>
        </View>
        <View style={s.listBody}>
          <BrandRow room={room} />
          <Text style={s.name} numberOfLines={2}>
            {room.name}
          </Text>
          <Meta icon="time-outline" label={room.timeLabel} />
          <Meta icon="location-outline" label={room.venue} />
        </View>
        <LikeButton room={room} />
      </View>
    </Touchable>
  );
});

export const GridCard = memo(function GridCard({
  room,
  onPress,
  width,
}: CardProps & { width: number }) {
  return (
    <Touchable onPress={() => onPress(room)} width={width}>
      <View style={s.gridCard}>
        <View style={s.gridTop}>
          <View style={s.avatarSmall}>
            <Text style={s.initialSmall}>{initialOf(room)}</Text>
          </View>
          <LikeButton room={room} />
        </View>
        <BrandRow room={room} />
        <Text style={s.gridName} numberOfLines={3}>
          {room.name}
        </Text>
        <View style={s.gridFooter}>
          <Meta icon="time-outline" label={room.startLabel} />
          <Meta icon="location-outline" label={room.venue} />
        </View>
      </View>
    </Touchable>
  );
});

/* ----------------------------- loading & empty ----------------------------- */

export function Skeleton({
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
    const step = (toValue: number) =>
      Animated.timing(opacity, {
        toValue,
        duration: 700,
        useNativeDriver: true,
      });
    const loop = Animated.loop(Animated.sequence([step(1), step(0.4)]));
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  const line = (w: `${number}%`, height = 11) => (
    <View style={[s.bone, { width: w, height }]} />
  );

  return (
    <Animated.View
      style={[mode === "grid" ? s.skeletonGrid : s.skeletonList, { opacity }]}
    >
      {Array.from({ length: count }, (_, i) =>
        mode === "grid" ? (
          <View key={i} style={[s.gridCard, { width }]}>
            <View style={[s.avatarSmall, s.boneColor, s.gridBoneAvatar]} />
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
            <View style={[s.avatar, s.boneColor]} />
            <View style={[s.listBody, s.listBoneBody]}>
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

export function EmptyState({ searching }: { searching: boolean }) {
  return (
    <View style={s.empty}>
      <View style={s.emptyIcon}>
        <Ionicons name="chatbubbles-outline" size={32} color={C.accent} />
      </View>
      <Text style={s.emptyTitle}>
        {searching ? "No matches" : "No rooms yet"}
      </Text>
      <Text style={s.emptyBody}>
        {searching
          ? "Try another session, brand, venue or room ID."
          : "Rooms will appear here once they open."}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  toggle: {
    flexDirection: "row",
    padding: 4,
    gap: SEG_GAP,
    borderRadius: 16,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  thumb: {
    position: "absolute",
    top: 4,
    left: 4,
    width: SEG_WIDTH,
    height: 36,
    borderRadius: 12,
    backgroundColor: C.accent,
  },
  segment: {
    width: SEG_WIDTH,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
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
  listBoneBody: { gap: 9 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.accentSoft,
  },
  initial: { color: C.accent, fontSize: 20, fontWeight: "700" },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  brand: {
    flex: 1,
    color: C.accent,
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.4,
  },
  idPill: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  idText: { color: C.sub, fontSize: 10, fontWeight: "600" },
  name: { color: C.text, fontSize: 15, lineHeight: 20, fontWeight: "600" },
  meta: { flexDirection: "row", alignItems: "center", gap: 5 },
  metaText: { color: C.sub, fontSize: 12, flexShrink: 1 },
  gridCard: {
    height: 220,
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
  gridBoneAvatar: { marginBottom: 6 },
  initialSmall: { color: C.accent, fontSize: 16, fontWeight: "700" },
  gridName: { color: C.text, fontSize: 14, lineHeight: 19, fontWeight: "600" },
  gridFooter: { marginTop: "auto", gap: 4 },
  skeletonList: { gap: GAP },
  skeletonGrid: { flexDirection: "row", flexWrap: "wrap", gap: GAP },
  bone: { borderRadius: 6, backgroundColor: C.bone },
  boneColor: { backgroundColor: C.bone },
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
