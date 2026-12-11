import React, { memo, useCallback, useEffect, useRef } from "react";
import { Animated, Pressable, StyleSheet, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { MEDIUM } from "@/constants/theme";
import { useBounce } from "../../hooks/useBounce";

type SavedButtonProps = { active: boolean; count: number; onPress: () => void };

/** Bookmark toggle beside the search bar. Bumps when a session is added. */
const SavedButton = memo(function SavedButton({
  active,
  count,
  onPress,
}: SavedButtonProps) {
  const { scale, bounce } = useBounce();
  const prevCount = useRef(count);

  useEffect(() => {
    if (count > prevCount.current) bounce(1.2);
    prevCount.current = count;
  }, [count, bounce]);

  const handlePress = useCallback(() => {
    bounce(0.8);
    onPress();
  }, [bounce, onPress]);

  return (
    <Animated.View style={[styles.savedWrap, { transform: [{ scale }] }]}>
      <Pressable
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel={
          active ? "Show all sessions" : "Show saved sessions"
        }
        accessibilityState={{ selected: active }}
        style={[styles.savedButton, active && styles.savedButtonActive]}
      >
        <Ionicons
          name={active ? "bookmark" : "bookmark-outline"}
          size={22}
          color={active ? "#1A0B2E" : "rgba(255,255,255,0.7)"}
        />
      </Pressable>
    </Animated.View>
  );
});

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  savedOnly: boolean;
  savedCount: number;
  onToggleSaved: () => void;
};

export const SearchBar = memo(function SearchBar({
  value,
  onChangeText,
  savedOnly,
  savedCount,
  onToggleSaved,
}: Props) {
  return (
    <View className="mb-5 flex-row items-center px-5">
      <View className="flex-1 flex-row items-center rounded-2xl border border-white/10 bg-[#1A1524] px-4 py-3">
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
          style={styles.input}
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

      <SavedButton
        active={savedOnly}
        count={savedCount}
        onPress={onToggleSaved}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  input: { ...MEDIUM, flex: 1, marginLeft: 10, color: "#FFF", fontSize: 14 },
  savedWrap: { marginLeft: 10 },
  savedButton: {
    height: 50,
    width: 50,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "#1A1524",
  },
  savedButtonActive: {
    backgroundColor: "#B974FF",
    borderColor: "#D9B3FF",
    shadowColor: "#B974FF",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 10,
    elevation: 6,
  },
});
