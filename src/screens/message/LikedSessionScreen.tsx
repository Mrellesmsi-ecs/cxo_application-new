// screens/message/LikedSessionsScreen.tsx
import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLikedRooms } from "../../hooks/useLikedRooms";
import { AllLikedRooms } from "./LikedRooms";

export default function LikedSessionsScreen({
  navigation,
}: {
  navigation: { goBack: () => void };
}) {
  const { top, bottom } = useSafeAreaInsets();
  const count = useLikedRooms().length;

  return (
    <View style={[s.screen, { paddingTop: top }]}>
      <View style={s.header}>
        <Pressable
          onPress={navigation.goBack}
          hitSlop={10}
          accessibilityLabel="Back"
        >
          <View style={s.back}>
            <Ionicons name="chevron-back" size={24} color="#FFF" />
          </View>
        </Pressable>
        <View style={s.headerText}>
          <Text style={s.title}>Featured Sessions</Text>
          <Text style={s.subtitle}>
            {count === 1 ? "1 liked session" : `${count} liked sessions`}
            {count > 1 ? " · Press and hold to rearrange" : ""}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[s.content, { paddingBottom: bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={count > 0 && s.list}>
          <AllLikedRooms />
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#0D0A14" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  back: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1A1524",
  },
  headerText: { flex: 1 },
  title: { color: "#FFF", fontSize: 19, fontFamily: "Poppins_700Bold" },
  subtitle: {
    color: "rgba(255,255,255,0.6)",
    fontSize: 11,
    fontFamily: "Poppins_500Medium",
  },
  content: { paddingTop: 6 },
  list: { paddingHorizontal: 16 },
});
