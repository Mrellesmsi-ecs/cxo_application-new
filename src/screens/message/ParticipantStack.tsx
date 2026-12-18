// screens/message/ParticipantStack.tsx
import React, { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colorFor, initials } from "../../utils/avatar";
import {
  openParticipants,
  useParticipants,
  type RoomRef,
} from "../../hooks/useParticipants";

const MAX_SHOWN = 4;

function Bubble({
  label, color, size, ring, overlap,
}: {
  label: string; color: string; size: number; ring: string; overlap: boolean;
}) {
  return (
    <View
      style={[
        s.bubble,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: color, borderColor: ring },
        overlap && { marginLeft: -size * 0.32 },
      ]}
    >
      <Text style={[s.initials, { fontSize: size * 0.36 }]}>{label}</Text>
    </View>
  );
}

type Props = { room: RoomRef; size?: number; ring?: string };

/** Initials of the people who joined, plus "N joined". Tap to see everyone. */
export const ParticipantStack = memo(function ParticipantStack({
  room,
  size = 26,
  ring = "#1A1524",
}: Props) {
  const { status, participants } = useParticipants(room.id);
  if (status === "error") return null;

  const shown = participants.slice(0, MAX_SHOWN);
  const extra = participants.length - shown.length;

  return (
    <Pressable
      onPress={() => openParticipants(room)}
      hitSlop={6}
      accessibilityLabel="View participants"
      style={s.row}
    >
      <View style={s.stack}>
        {status === "loading"
          ? [0, 1, 2].map((i) => (
              <Bubble key={i} label="" color="rgba(255,255,255,0.1)" size={size} ring={ring} overlap={i > 0} />
            ))
          : shown.map((p, i) => (
              <Bubble
                key={`${p.kind}:${p.id}`}
                label={initials(p.name)}
                color={colorFor(`${p.kind}:${p.id}`)}
                size={size}
                ring={ring}
                overlap={i > 0}
              />
            ))}
        {extra > 0 && (
          <Bubble label={`+${extra}`} color="#565463" size={size} ring={ring} overlap />
        )}
      </View>
      <Text style={s.text} numberOfLines={1}>
        {status === "loading"
          ? "…"
          : participants.length === 0
            ? "Be the first to join"
            : `${participants.length} joined`}
      </Text>
    </Pressable>
  );
});

const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1 },
  stack: { flexDirection: "row" },
  bubble: { alignItems: "center", justifyContent: "center", borderWidth: 2 },
  initials: { color: "#FFF", fontWeight: "700" },
  text: {
    color: "rgba(255,255,255,0.75)", fontSize: 12, flexShrink: 1,
    fontFamily: "Poppins_500Medium",
  },
});
