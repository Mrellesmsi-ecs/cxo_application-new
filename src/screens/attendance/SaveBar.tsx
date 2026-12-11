import React, { memo, useEffect, useRef } from "react";
import { ActivityIndicator, Animated, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { BOLD, MEDIUM } from "@/constants/theme";

type Props = {
  saving: boolean;
  success: boolean;
  canSave: boolean;
  missing: number; // time slots that still need a session
  error: string | null;
  onSave: () => void;
  onJump: () => void;
};

export const SaveBar = memo(function SaveBar({
  saving,
  success,
  canSave,
  missing,
  error,
  onSave,
  onJump,
}: Props) {
  const pop = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!success) return;
    pop.setValue(0);
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 40, useNativeDriver: true }).start();
  }, [success, pop]);

  const dimmed = !canSave && !saving && !success;

  return (
    <View style={styles.bar} pointerEvents="box-none">
      {/* Soft fade so the list dissolves behind the bar */}
      <LinearGradient
        pointerEvents="none"
        colors={["rgba(13,7,20,0)", "rgba(13,7,20,0.92)", "#0D0714"]}
        locations={[0, 0.35, 1]}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        pointerEvents="none"
        colors={["rgba(185,116,255,0)", "rgba(185,116,255,0.14)"]}
        style={styles.glow}
      />

      {!!error && (
        <Text style={MEDIUM} className="mb-3 text-center text-xs text-[#F87171]">
          {error}
        </Text>
      )}

      {missing > 0 && (
        <Pressable
          onPress={onJump}
          accessibilityRole="button"
          className="mb-3 flex-row items-center justify-center self-center rounded-full border border-[#FBBF24]/30 bg-[#FBBF24]/10 px-4 py-2"
        >
          <Ionicons name="alert-circle-outline" size={16} color="#FBBF24" />
          <Text style={MEDIUM} className="ml-2 text-xs text-[#FBBF24]">
            {missing} time {missing === 1 ? "slot needs" : "slots need"} a session
          </Text>
          <Text style={BOLD} className="ml-2 text-xs text-white underline">
            Show me
          </Text>
        </Pressable>
      )}

      <Pressable
        onPress={onSave}
        disabled={!canSave}
        accessibilityRole="button"
        accessibilityLabel="Save changes"
        accessibilityState={{ disabled: !canSave }}
        style={({ pressed }) => [
          styles.button,
          dimmed && { opacity: 0.4 },
          pressed && { transform: [{ scale: 0.98 }] },
        ]}
      >
        <LinearGradient
          colors={success ? ["#34D399", "#10B981"] : ["#C98BFF", "#8B3FE8"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.buttonGradient}
        >
          {saving ? (
            <ActivityIndicator color="#1A0B2E" size="small" />
          ) : success ? (
            <Animated.View style={{ transform: [{ scale: pop }] }} className="flex-row items-center">
              <Ionicons name="checkmark-circle" size={20} color="#1A0B2E" />
              <Text style={BOLD} className="ml-2 text-sm text-[#1A0B2E]">
                Saved Successfully!
              </Text>
            </Animated.View>
          ) : (
            <Text style={BOLD} className="text-sm text-[#1A0B2E]">
              Save Changes
            </Text>
          )}
        </LinearGradient>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 48,
    paddingBottom: 30,
    justifyContent: "flex-end",
  },
  glow: { position: "absolute", left: 0, right: 0, bottom: 0, height: 120 },
  button: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    overflow: Platform.OS === "android" ? "hidden" : "visible",
    backgroundColor: "#8B3FE8",
    shadowColor: "#B974FF",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 10,
  },
  buttonGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 17,
  },
});