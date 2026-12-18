// screens/message/SessionDetailScreen.tsx
import React, { useRef } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import FadeInView from "../../components/common/FadeInView";
import { PressScale } from "../../components/common/PressScale";
import { openChatRoom } from "../../navigation/navigationRef";
import { dateLine, initialOf } from "../../utils/sessionFormat";
import {
  setGoing,
  useLikedRoom,
  type Going,
  type LikedRoom,
} from "../../hooks/useLikedRooms";
import { LikeButton } from "./LikedRooms";
import { ParticipantStack } from "./ParticipantStack";

const ACCENT = "#B974FF";
const STEP_MS = 70;

type Props = {
  navigation?: { goBack: () => void };
  route?: { params?: { roomId?: string } };
};

const CHOICES: { value: Going; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: "yes", label: "Yes", icon: "checkmark-circle" },
  { value: "no", label: "No", icon: "close-circle-outline" },
  { value: "maybe", label: "Maybe", icon: "remove-circle-outline" },
];

function DetailRow({ icon, children }: { icon: keyof typeof Ionicons.glyphMap; children: React.ReactNode }) {
  return (
    <View style={s.detailRow}>
      <View style={s.iconCol}>
        <Ionicons name={icon} size={22} color="#A39BB8" />
      </View>
      <View style={s.detailBody}>{children}</View>
    </View>
  );
}

function GoingPicker({ room }: { room: LikedRoom }) {
  return (
    <View style={s.choices}>
      {CHOICES.map(({ value, label, icon }) => {
        const selected = room.going === value;
        return (
          <PressScale
            key={value}
            style={s.choiceWrap}
            onPress={() => setGoing(room.id, selected ? undefined : value)}
            accessibilityLabel={`Going: ${label}`}
          >
            <View style={[s.choice, selected && (value === "yes" ? s.choiceYes : s.choiceOn)]}>
              <Ionicons name={icon} size={18} color={selected ? "#FFF" : "#A39BB8"} />
              <Text style={[s.choiceText, selected && s.choiceTextOn]}>{label}</Text>
            </View>
          </PressScale>
        );
      })}
    </View>
  );
}

export default function SessionDetailScreen({ navigation, route }: Props) {
  const { top, bottom } = useSafeAreaInsets();
  const liked = useLikedRoom(String(route?.params?.roomId ?? ""));

  // Keep showing the session if it is unliked while open, so it can be liked again.
  const snapshot = useRef(liked);
  if (liked) snapshot.current = liked;
  const room = snapshot.current;

  if (!room) {
    return (
      <View style={[s.screen, s.center]}>
        <Text style={s.muted}>This session is no longer in your Featured Sessions.</Text>
      </View>
    );
  }

  let step = 0;
  const next = () => step++ * STEP_MS;

  return (
    <View style={[s.screen, { paddingTop: top }]}>
      <View style={s.header}>
        <Pressable onPress={() => navigation?.goBack()} hitSlop={10} accessibilityLabel="Back">
          <View style={s.iconButton}>
            <Ionicons name="chevron-back" size={24} color="#FFF" />
          </View>
        </Pressable>
        <LikeButton room={room} />
      </View>

      <ScrollView contentContainerStyle={[s.content, { paddingBottom: bottom + 24 }]} showsVerticalScrollIndicator={false}>
        <FadeInView delay={next()}>
          <Text style={s.title}>{room.name}</Text>
        </FadeInView>

        <FadeInView delay={next()}>
          <DetailRow icon="calendar-outline">
            <Text style={s.value}>{dateLine(room) || "Schedule to be announced"}</Text>
          </DetailRow>
        </FadeInView>

        <FadeInView delay={next()}>
          <View style={s.joinRow}>
            <ParticipantStack room={room} size={34} ring="#0D0A14" />
            <PressScale onPress={() => openChatRoom(room)} accessibilityLabel="Join chat">
              <View style={s.joinButton}>
                <Ionicons name="chatbubble-ellipses-outline" size={18} color={ACCENT} />
                <Text style={s.joinText}>Join chat</Text>
              </View>
            </PressScale>
          </View>
        </FadeInView>

        {!!room.venue && (
          <FadeInView delay={next()}>
            <DetailRow icon="location-outline">
              <Text style={s.value}>{room.venue}</Text>
              <Text style={s.sub}>Room ID: {room.id}</Text>
            </DetailRow>
          </FadeInView>
        )}

        {!!room.brand && (
          <FadeInView delay={next()}>
            <DetailRow icon="ribbon-outline">
              <View style={s.brandRow}>
                <View style={s.brandBadge}>
                  <Text style={s.brandInitial}>{initialOf(room)}</Text>
                </View>
                <Text style={s.value}>{room.brand}</Text>
              </View>
            </DetailRow>
          </FadeInView>
        )}

        {!!room.description && (
          <FadeInView delay={next()}>
            <DetailRow icon="reorder-three-outline">
              <Text style={s.body}>{room.description}</Text>
            </DetailRow>
          </FadeInView>
        )}

        <FadeInView delay={next()}>
          <View style={s.divider} />
          <Text style={s.going}>Going?</Text>
          <GoingPicker room={room} />
        </FadeInView>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#0D0A14" },
  center: { alignItems: "center", justifyContent: "center", padding: 32 },
  muted: { color: "rgba(255,255,255,0.6)", textAlign: "center", fontFamily: "Poppins_500Medium" },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingVertical: 10,
  },
  iconButton: {
    width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center",
    backgroundColor: "#1A1524",
  },
  content: { paddingHorizontal: 20, paddingTop: 6, gap: 20 },
  title: { color: "#FFF", fontSize: 24, lineHeight: 32, fontFamily: "Poppins_700Bold" },
  detailRow: { flexDirection: "row", gap: 14 },
  iconCol: { width: 28, alignItems: "center", paddingTop: 2 },
  detailBody: { flex: 1, gap: 3 },
  value: { color: "#FFF", fontSize: 15, lineHeight: 21, fontFamily: "Poppins_500Medium" },
  sub: { color: "rgba(255,255,255,0.6)", fontSize: 13, fontFamily: "Poppins_500Medium" },
  body: { color: "rgba(255,255,255,0.85)", fontSize: 14, lineHeight: 21, fontFamily: "Poppins_500Medium" },
  joinRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  joinButton: {
    flexDirection: "row", alignItems: "center", gap: 8, height: 44, paddingHorizontal: 16,
    borderRadius: 14, borderWidth: 1, borderColor: "rgba(185,116,255,0.5)",
    backgroundColor: "rgba(185,116,255,0.1)",
  },
  joinText: { color: "#FFF", fontSize: 14, fontFamily: "Poppins_500Medium" },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandBadge: {
    width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(185,116,255,0.18)",
  },
  brandInitial: { color: ACCENT, fontSize: 14, fontFamily: "Poppins_700Bold" },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: "rgba(255,255,255,0.12)", marginBottom: 16 },
  going: { color: "#FFF", fontSize: 15, marginBottom: 12, fontFamily: "Poppins_500Medium" },
  choices: { flexDirection: "row", gap: 10 },
  choiceWrap: { flex: 1 },
  choice: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7,
    height: 46, borderRadius: 14, backgroundColor: "#1A1524",
  },
  choiceYes: { backgroundColor: "#6D3FD1" },
  choiceOn: { backgroundColor: "#3A3346" },
  choiceText: { color: "#A39BB8", fontSize: 14, fontFamily: "Poppins_500Medium" },
  choiceTextOn: { color: "#FFF" },
});
