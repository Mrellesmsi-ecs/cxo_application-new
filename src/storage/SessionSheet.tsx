import React, { useEffect, useRef } from "react";
import { Animated, Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Session, Status, VENUE, formatRange, formatStart, getStatus } from "./Session";

const ACCENT = "#B974FF";
const MEDIUM = { fontFamily: "Poppins_500Medium" };
const BOLD = { fontFamily: "Poppins_700Bold" };

const STATUS: Record<Status, { label: string; color: string }> = {
  ongoing: { label: "Ongoing", color: "#22C55E" },
  upcoming: { label: "Upcoming", color: ACCENT },
  ended: { label: "Ended", color: "#9CA3AF" },
};

export function StatusBadge({ status }: { status: Status }) {
  const { label, color } = STATUS[status];
  return (
    <View className="flex-row items-center self-start rounded-full bg-black/50 px-3 py-1">
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
      <Text style={MEDIUM} className="ml-2 text-xs text-white">
        {label}
      </Text>
    </View>
  );
}

export type SheetContent =
  | { type: "list"; list: "all" | "saved" }
  | { type: "detail"; id: string; from?: "all" | "saved" };

type Props = {
  content: SheetContent | null;
  sessions: Session[];
  savedIds: string[];
  now: number;
  onToggleSaved: (id: string) => void;
  onChange: (content: SheetContent | null) => void;
};

function RoundButton({ icon, label, onPress, color = "#FFFFFF" }: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  onPress: () => void;
  color?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-[#1A1524]"
    >
      <Ionicons name={icon} size={22} color={color} />
    </Pressable>
  );
}

export default function SessionSheet({ content, sessions, savedIds, now, onToggleSaved, onChange }: Props) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const progress = useRef(new Animated.Value(0)).current;
  const visible = content !== null;

  // Slide up when opened
  useEffect(() => {
    if (!visible) return;
    Animated.spring(progress, {
      toValue: 1,
      damping: 22,
      stiffness: 200,
      mass: 0.9,
      overshootClamping: true,
      useNativeDriver: true,
    }).start();
  }, [visible, progress]);

  if (!content) return null;

  // Slide down first, then remove
  const close = () => {
    Animated.timing(progress, { toValue: 0, duration: 220, useNativeDriver: true }).start(
      ({ finished }) => {
        if (finished) onChange(null);
      },
    );
  };

  const goBack = () => {
    if (content.type === "detail" && content.from) onChange({ type: "list", list: content.from });
    else close();
  };

  const session = content.type === "detail" ? sessions.find((s) => s.id === content.id) : undefined;
  const list =
    content.type === "list" && content.list === "saved"
      ? savedIds.flatMap((id) => sessions.filter((s) => s.id === id))
      : sessions;
  const saved = session ? savedIds.includes(session.id) : false;

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [height, 0] });

  return (
    <Modal transparent visible statusBarTranslucent animationType="none" onRequestClose={goBack}>
      <Animated.View style={{ flex: 1, transform: [{ translateY }] }}>
        <View className="flex-1 bg-[#0D0A14]" style={{ paddingTop: insets.top + 8 }}>
          <View className="flex-row items-center justify-between px-4 pb-3">
            <RoundButton icon="chevron-back" label="Back" onPress={goBack} />
            <Text style={BOLD} className="text-lg text-white">
              {content.type === "detail" ? "Session" : content.list === "saved" ? "Saved Sessions" : "All Sessions"}
            </Text>
            {session ? (
              <RoundButton
                icon={saved ? "heart" : "heart-outline"}
                color={saved ? ACCENT : "#FFFFFF"}
                label={saved ? "Remove from saved" : "Save session"}
                onPress={() => onToggleSaved(session.id)}
              />
            ) : (
              <View style={{ width: 44 }} />
            )}
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, gap: 12 }}>
            {session ? (
              <>
                <StatusBadge status={getStatus(session, now)} />
                <View>
                  <Text style={BOLD} className="text-2xl text-white">
                    {session.title}
                  </Text>
                  <Text style={MEDIUM} className="mt-1 text-sm text-white/60">
                    {session.subtitle}
                  </Text>
                </View>

                <View className="flex-row items-center rounded-2xl border border-white/10 bg-[#1A1524] p-4">
                  <Ionicons name="time-outline" size={20} color={ACCENT} />
                  <Text style={MEDIUM} className="ml-3 flex-1 text-sm text-white">
                    {formatRange(session)}
                  </Text>
                </View>

                <View className="flex-row items-center rounded-2xl border border-white/10 bg-[#1A1524] p-4">
                  <Ionicons name="location-outline" size={20} color={ACCENT} />
                  <View className="ml-3 flex-1">
                    <Text style={MEDIUM} className="text-sm text-white">
                      {session.place}
                    </Text>
                    <Text style={MEDIUM} className="text-xs text-white/60">
                      {VENUE}
                    </Text>
                  </View>
                </View>

                <Text style={BOLD} className="mt-2 text-base text-white">
                  Joining ({session.attendees.length})
                </Text>
                {session.attendees.map((name, index) => (
                  <View
                    key={`${name}-${index}`}
                    className="flex-row items-center rounded-2xl border border-white/10 bg-[#1A1524] p-3"
                  >
                    <View className="h-10 w-10 items-center justify-center rounded-full bg-[#3B1A6B]">
                      <Ionicons name="person" size={18} color={ACCENT} />
                    </View>
                    <Text style={MEDIUM} className="ml-3 text-sm text-white">
                      {name}
                    </Text>
                  </View>
                ))}
              </>
            ) : list.length === 0 ? (
              <Text style={MEDIUM} className="text-center text-sm text-white/60">
                No saved sessions yet.
              </Text>
            ) : (
              list.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() =>
                    content.type === "list" &&
                    onChange({ type: "detail", id: item.id, from: content.list })
                  }
                  accessibilityRole="button"
                  className="rounded-2xl border border-white/10 bg-[#1A1524] p-4 active:opacity-70"
                >
                  <StatusBadge status={getStatus(item, now)} />
                  <Text style={BOLD} className="mt-2 text-base text-white">
                    {item.title}
                  </Text>
                  <Text style={MEDIUM} className="text-xs text-white/60">
                    {item.subtitle}
                  </Text>
                  <Text style={MEDIUM} className="mt-1 text-xs text-[#B974FF]">
                    {formatStart(item)} · {item.place}
                  </Text>
                </Pressable>
              ))
            )}
          </ScrollView>
        </View>
      </Animated.View>
    </Modal>
  );
}