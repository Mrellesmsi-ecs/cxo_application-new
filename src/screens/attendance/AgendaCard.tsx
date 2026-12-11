import React, { memo, useCallback, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { AgendaBuilderItem } from "@/services/api";
import { ACCENT, BOLD, MEDIUM } from "@/constants/theme";
import { SEMI } from "../../constants/notifications";
import { animateLayout } from "../../utils/layout";
import { HeartButton } from "./HeartButton";

type Props = {
  item: AgendaBuilderItem;
  selected: boolean;
  hasConflict: boolean;
  locked: boolean;
  onToggle: (id: string) => void;
};

const SHAKE_STEPS = [8, -8, 8, 0];

export const AgendaCard = memo(function AgendaCard({
  item,
  selected,
  hasConflict,
  locked,
  onToggle,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const shake = useRef(new Animated.Value(0)).current;

  const handleExpand = useCallback(() => {
    animateLayout();
    setExpanded((prev) => !prev);
  }, []);

  const handleToggle = useCallback(() => {
    if (locked) return;
    if (hasConflict) {
      // Replacing another pick in this slot: a small shake signals the swap
      Animated.sequence(
        SHAKE_STEPS.map((toValue) =>
          Animated.timing(shake, {
            toValue,
            duration: 50,
            useNativeDriver: true,
          }),
        ),
      ).start();
    }
    onToggle(item.id);
  }, [locked, hasConflict, onToggle, item.id, shake]);

  return (
    <Animated.View
      style={{ transform: [{ translateX: shake }] }}
      className="mb-3 px-5"
    >
      <Pressable
        onPress={handleExpand}
        style={selected ? styles.selected : styles.unselected}
      >
        <View className="flex-row items-stretch">
          <View
            className={`w-[72px] items-center justify-center border-r py-4 ${
              selected
                ? "border-[#B974FF]/20 bg-[#B974FF]/10"
                : "border-white/5 bg-black/20"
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

          <View className="flex-1 justify-center py-4 pl-4 pr-3">
            <Text
              style={SEMI}
              numberOfLines={expanded ? undefined : 2}
              className={`text-sm leading-5 ${selected ? "text-white" : "text-white/90"}`}
            >
              {item.title}
            </Text>

            {locked && (
              <View className="mt-1.5 flex-row items-center self-start rounded-full bg-[#B974FF]/15 px-2 py-0.5">
                <Ionicons name="lock-closed" size={10} color={ACCENT} />
                <Text
                  style={MEDIUM}
                  className="ml-1 text-[10px] text-[#B974FF]"
                >
                  Only session at this time
                </Text>
              </View>
            )}

            {expanded && (
              <View className="mt-3 gap-2">
                {!!item.location && (
                  <DetailLine icon="location-outline" text={item.location} />
                )}
                {!!item.type && (
                  <DetailLine
                    icon="pricetag-outline"
                    text={item.type}
                    capitalize
                  />
                )}
              </View>
            )}
          </View>

          <View className="justify-center pr-4">
            <HeartButton
              selected={selected}
              locked={locked}
              onPress={handleToggle}
            />
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
});

function DetailLine({
  icon,
  text,
  capitalize,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  text: string;
  capitalize?: boolean;
}) {
  return (
    <View className="flex-row items-center">
      <Ionicons name={icon} size={14} color={ACCENT} />
      <Text
        style={MEDIUM}
        className={`ml-1.5 text-[11px] text-white/60 ${capitalize ? "capitalize" : ""}`}
      >
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  selected: {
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
  unselected: {
    backgroundColor: "#1A1524",
    borderColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderRadius: 16,
    overflow: "hidden",
  },
});
