// screens/message/LikedRooms.tsx
import React, { memo, useRef } from "react";
import {
  Alert,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import SortableList from "../../components/common/SortableList";
import { PressScale } from "../../components/common/PressScale";
import {
  openChatRoom,
  openSessionDetail,
} from "../../navigation/navigationRef";
import { dateLine, initialOf } from "../../utils/sessionFormat";
import {
  reorderLikedRooms,
  toggleLike,
  useIsLiked,
  useLikedRooms,
  type LikedRoom,
  type LikedRoomInfo,
} from "../../hooks/useLikedRooms";
import { ParticipantStack } from "./ParticipantStack";

const ACCENT = "#B974FF";
const CARD_WIDTH = 238;
const CARD_HEIGHT = 256;
const ROW_HEIGHT = 132;

/* --------------------------------- like button --------------------------------- */

export const LikeButton = memo(function LikeButton({
  room,
  confirmUnlike,
}: {
  room: LikedRoomInfo;
  confirmUnlike?: boolean;
}) {
  const liked = useIsLiked(room.id);
  const scale = useRef(new Animated.Value(1)).current;

  const onPress = () => {
    if (liked && confirmUnlike) {
      Alert.alert("Remove from Featured Sessions?", room.name, [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => toggleLike(room),
        },
      ]);
      return;
    }
    toggleLike(room);
    scale.setValue(0.7);
    Animated.spring(scale, {
      toValue: 1,
      friction: 3,
      tension: 160,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={liked ? "Unlike session" : "Like session"}
    >
      <View style={[s.heart, liked && s.heartLiked]}>
        <Animated.View style={{ transform: [{ scale }] }}>
          <Ionicons
            name={liked ? "heart" : "heart-outline"}
            size={19}
            color={liked ? ACCENT : "#A39BB8"}
          />
        </Animated.View>
      </View>
    </Pressable>
  );
});

/* ----------------------------------- pieces ----------------------------------- */

const unreadLabel = (unread: number) => `${unread > 5 ? "5+" : unread} new`;

function VenueChip({ venue }: { venue: string }) {
  if (!venue) return null;
  return (
    <View style={s.venue}>
      <Ionicons name="location-outline" size={12} color="#A39BB8" />
      <Text style={s.venueText} numberOfLines={1}>
        {venue}
      </Text>
    </View>
  );
}

/* ------------------------------- home: carousel card ------------------------------- */

const LikedCard = memo(function LikedCard({ room }: { room: LikedRoom }) {
  return (
    <PressScale fill onPress={() => openSessionDetail(room.id)} style={s.fill}>
      <View style={s.card}>
        <LinearGradient colors={["#4C1D95", "#1A1524"]} style={s.banner}>
          <View style={s.bannerTop}>
            <View style={s.badge}>
              <Ionicons name="chatbubble-ellipses" size={12} color={ACCENT} />
              <Text style={s.badgeText}>
                {room.unread > 0 ? unreadLabel(room.unread) : "Liked"}
              </Text>
            </View>
            <LikeButton room={room} confirmUnlike />
          </View>
          <Text style={s.brand} numberOfLines={1}>
            {room.brand}
          </Text>
        </LinearGradient>

        <View style={s.body}>
          <Text style={s.dateLine} numberOfLines={1}>
            {dateLine(room)}
          </Text>
          <Text style={s.title} numberOfLines={2}>
            {room.name}
          </Text>
          <ParticipantStack room={room} />
          <Pressable
            style={s.ctaWrap}
            onPress={() => openChatRoom(room)}
            accessibilityRole="button"
          >
            <View style={s.cta}>
              <Text style={s.ctaText}>Open chat</Text>
              <Ionicons name="arrow-forward" size={14} color="#1A0B2E" />
            </View>
          </Pressable>
        </View>
      </View>
    </PressScale>
  );
});

/* ---------------------------------- list row ---------------------------------- */

const LikedRow = memo(function LikedRow({ room }: { room: LikedRoom }) {
  return (
    <PressScale fill onPress={() => openSessionDetail(room.id)} style={s.fill}>
      <View style={s.row}>
        <View style={s.avatar}>
          <Text style={s.initial}>{initialOf(room)}</Text>
        </View>
        <View style={s.rowBody}>
          <Text style={s.dateLine} numberOfLines={1}>
            {dateLine(room)}
          </Text>
          <Text style={s.title} numberOfLines={2}>
            {room.name}
          </Text>
          <View style={s.rowFooter}>
            <ParticipantStack room={room} />
            <VenueChip venue={room.venue} />
          </View>
        </View>
        <LikeButton room={room} confirmUnlike />
      </View>
    </PressScale>
  );
});

/* ------------------------------------ lists ------------------------------------ */

function EmptyLikes() {
  return (
    <View style={s.empty}>
      <Ionicons name="heart-outline" size={28} color={ACCENT} />
      <Text style={s.emptyText}>
        Tap the heart on a chat room and it will show up here.
      </Text>
    </View>
  );
}

/** Home screen carousel. Press and hold a card to move it. */
export function FeaturedLikedRooms() {
  const rooms = useLikedRooms();
  if (rooms.length === 0) return <EmptyLikes />;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={s.carousel}
    >
      <SortableList
        horizontal
        data={rooms}
        itemWidth={CARD_WIDTH}
        itemHeight={CARD_HEIGHT}
        onReorder={reorderLikedRooms}
        renderItem={(room: LikedRoom) => <LikedCard room={room} />}
      />
    </ScrollView>
  );
}

/** Full vertical list for "See All". Press and hold a row to move it. */
export function AllLikedRooms() {
  const rooms = useLikedRooms();
  if (rooms.length === 0) return <EmptyLikes />;

  return (
    <SortableList
      data={rooms}
      itemHeight={ROW_HEIGHT}
      onReorder={reorderLikedRooms}
      renderItem={(room: LikedRoom) => <LikedRow room={room} />}
    />
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  heart: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  heartLiked: { backgroundColor: "rgba(185,116,255,0.18)" },
  carousel: { paddingHorizontal: 16, paddingVertical: 6 },
  card: {
    flex: 1,
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: "#1A1524",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  banner: { height: 88, padding: 12, justifyContent: "space-between" },
  bannerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: "rgba(0,0,0,0.3)",
  },
  badgeText: { color: "#FFF", fontSize: 11, fontFamily: "Poppins_500Medium" },
  brand: { color: ACCENT, fontSize: 12, fontFamily: "Poppins_700Bold" },
  body: { flex: 1, padding: 12, gap: 6 },
  dateLine: { color: "#9C8FE0", fontSize: 11, fontFamily: "Poppins_500Medium" },
  title: {
    color: "#FFF",
    fontSize: 13,
    lineHeight: 18,
    fontFamily: "Poppins_700Bold",
  },
  ctaWrap: { marginTop: "auto" },
  cta: {
    height: 34,
    borderRadius: 17,
    backgroundColor: ACCENT,
    flexDirection: "row",
    gap: 7,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaText: { color: "#1A0B2E", fontSize: 12, fontFamily: "Poppins_700Bold" },
  row: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 12,
    borderRadius: 18,
    backgroundColor: "#1A1524",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  rowBody: { flex: 1, gap: 5 },
  rowFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#3B1A6B",
  },
  initial: { color: ACCENT, fontSize: 19, fontFamily: "Poppins_700Bold" },
  venue: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    maxWidth: 110,
    paddingHorizontal: 8,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.07)",
  },
  venueText: {
    color: "#A39BB8",
    fontSize: 11,
    flexShrink: 1,
    fontFamily: "Poppins_500Medium",
  },
  empty: {
    marginHorizontal: 16,
    padding: 22,
    borderRadius: 20,
    alignItems: "center",
    gap: 10,
    backgroundColor: "#1A1524",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  emptyText: {
    color: "rgba(255,255,255,0.6)",
    fontSize: 12,
    textAlign: "center",
    fontFamily: "Poppins_500Medium",
  },
});
