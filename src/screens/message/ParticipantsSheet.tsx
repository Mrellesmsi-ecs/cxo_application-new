// screens/message/ParticipantsSheet.tsx
import React, { memo, useRef } from "react";
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colorFor, initials } from "../../utils/avatar";
import {
  closeParticipants,
  openParticipants,
  useParticipants,
  useParticipantsTarget,
  type Participant,
  type RoomRef,
} from "../../hooks/useParticipants";

const ACCENT = "#B974FF";

function Avatar({ person, size = 44 }: { person: Participant; size?: number }) {
  return (
    <View
      style={[
        s.avatar,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: colorFor(`${person.kind}:${person.id}`) },
      ]}
    >
      <Text style={[s.initials, { fontSize: size * 0.34 }]}>{initials(person.name)}</Text>
    </View>
  );
}

const Row = memo(function Row({ person }: { person: Participant }) {
  return (
    <View style={s.row}>
      <View>
        <Avatar person={person} />
        {person.online && <View style={s.onlineDot} />}
      </View>
      <View style={s.rowBody}>
        <Text style={s.name} numberOfLines={1}>{person.name}</Text>
        {!!person.company && <Text style={s.company} numberOfLines={1}>{person.company}</Text>}
      </View>
      {person.kind === "guest" && (
        <View style={s.guestTag}>
          <Text style={s.guestText}>Guest</Text>
        </View>
      )}
    </View>
  );
});

const renderRow = ({ item }: { item: Participant }) => <Row person={item} />;
const keyOf = (p: Participant) => `${p.kind}:${p.id}`;

function Placeholder({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View style={s.placeholder}>
      <Ionicons name={icon} size={30} color={ACCENT} />
      <Text style={s.placeholderText}>{text}</Text>
    </View>
  );
}

function SheetBody({ room }: { room: RoomRef }) {
  const state = useParticipants(room.id, true);
  const { participants } = state;
  const online = participants.filter((p) => p.online).length;
  const guests = participants.filter((p) => p.kind === "guest").length;

  return (
    <>
      <View style={s.summary}>
        <View style={s.stack}>
          {participants.slice(0, 4).map((p, i) => (
            <View key={keyOf(p)} style={[s.stackItem, i > 0 && s.stackOverlap]}>
              <Avatar person={p} size={34} />
            </View>
          ))}
        </View>
        <Text style={s.summaryText}>
          {state.status === "ready"
            ? `${participants.length} ${participants.length === 1 ? "person" : "people"}${online ? ` · ${online} online` : ""}${guests ? ` · ${guests} ${guests === 1 ? "guest" : "guests"}` : ""}`
            : state.status === "loading"
              ? "Loading…"
              : ""}
        </Text>
      </View>

      <FlatList
        data={participants}
        renderItem={renderRow}
        keyExtractor={keyOf}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.list}
        ListEmptyComponent={
          state.status === "loading" ? (
            <View>{[0, 1, 2, 3].map((i) => <View key={i} style={s.skeleton} />)}</View>
          ) : state.status === "error" ? (
            <Placeholder icon="alert-circle-outline" text={state.message ?? "Something went wrong."} />
          ) : (
            <Placeholder icon="people-outline" text="No one has joined yet." />
          )
        }
      />
    </>
  );
}

/** Mount once near the app root. */
export default function ParticipantsSheet() {
  const target = useParticipantsTarget();
  const last = useRef<RoomRef | null>(null);
  if (target) last.current = target;
  const { bottom } = useSafeAreaInsets();

  return (
    <Modal visible={!!target} transparent animationType="slide" statusBarTranslucent onRequestClose={closeParticipants}>
      <View style={s.root}>
        <Pressable style={s.backdrop} onPress={closeParticipants} accessibilityLabel="Close" />
        <View style={[s.sheet, { paddingBottom: bottom + 12 }]}>
          <View style={s.handle} />
          <View style={s.header}>
            <View style={s.headerText}>
              <Text style={s.title}>Participants</Text>
              <Text style={s.subtitle} numberOfLines={1}>{last.current?.name}</Text>
            </View>
            <Pressable onPress={closeParticipants} hitSlop={10} accessibilityLabel="Close">
              <View style={s.close}>
                <Ionicons name="close" size={20} color="#FFF" />
              </View>
            </Pressable>
          </View>
          {target && <SheetBody key={target.id} room={target} />}
        </View>
      </View>
    </Modal>
  );
}

/** Small pill for cards. Opens the sheet for that room. */
export const ParticipantsButton = memo(function ParticipantsButton({
  room,
  compact,
}: {
  room: RoomRef;
  compact?: boolean;
}) {
  return (
    <Pressable onPress={() => openParticipants({ id: room.id, name: room.name })} hitSlop={6} accessibilityLabel="View participants">
      <View style={[s.pill, compact && s.pillCompact]}>
        <Ionicons name="people" size={14} color={ACCENT} />
        {!compact && <Text style={s.pillText}>Participants</Text>}
      </View>
    </Pressable>
  );
});

const s = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  backdrop: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "rgba(0,0,0,0.55)" },
  sheet: {
    maxHeight: "82%", minHeight: "45%", backgroundColor: "#15101F",
    borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 18, paddingTop: 10,
  },
  handle: { alignSelf: "center", width: 38, height: 5, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.2)" },
  header: { flexDirection: "row", alignItems: "center", marginTop: 14 },
  headerText: { flex: 1 },
  title: { color: "#FFF", fontSize: 19, fontFamily: "Poppins_700Bold" },
  subtitle: { color: "rgba(255,255,255,0.6)", fontSize: 12, fontFamily: "Poppins_500Medium" },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.08)" },
  summary: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 16, marginBottom: 6 },
  stack: { flexDirection: "row" },
  stackItem: { borderRadius: 20, borderWidth: 2, borderColor: "#15101F" },
  stackOverlap: { marginLeft: -10 },
  summaryText: { flex: 1, color: "rgba(255,255,255,0.75)", fontSize: 13, fontFamily: "Poppins_500Medium" },
  list: { paddingVertical: 6, flexGrow: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  rowBody: { flex: 1 },
  avatar: { alignItems: "center", justifyContent: "center" },
  initials: { color: "#FFF", fontWeight: "700" },
  onlineDot: {
    position: "absolute", right: 0, bottom: 0, width: 12, height: 12, borderRadius: 6,
    backgroundColor: "#4ADE80", borderWidth: 2, borderColor: "#15101F",
  },
  name: { color: "#FFF", fontSize: 14, fontFamily: "Poppins_500Medium" },
  company: { color: "rgba(255,255,255,0.55)", fontSize: 12, fontFamily: "Poppins_500Medium" },
  guestTag: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10, backgroundColor: "rgba(185,116,255,0.18)" },
  guestText: { color: ACCENT, fontSize: 11, fontFamily: "Poppins_500Medium" },
  skeleton: { height: 44, borderRadius: 14, marginVertical: 8, backgroundColor: "rgba(255,255,255,0.07)" },
  placeholder: { alignItems: "center", gap: 10, paddingTop: 40 },
  placeholderText: { color: "rgba(255,255,255,0.6)", fontSize: 13, textAlign: "center" },
  pill: {
    flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start",
    paddingHorizontal: 10, height: 28, borderRadius: 14, marginTop: 2,
    backgroundColor: "rgba(185,116,255,0.14)",
  },
  pillCompact: { width: 36, height: 36, borderRadius: 18, justifyContent: "center", paddingHorizontal: 0, marginTop: 0, alignSelf: "auto" },
  pillText: { color: ACCENT, fontSize: 11, fontWeight: "600" },
});
