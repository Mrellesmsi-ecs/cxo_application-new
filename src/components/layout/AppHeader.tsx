import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useNotifications } from "../../features/notifications/useNotifications";
import { AppDrawer } from "./AppDrawer";

const ACCENT = "#B974FF";
const APP_NAME = "CXO";

export default function AppHeader() {
  const insets = useSafeAreaInsets();
  const { unread } = useNotifications();
  const [open, setOpen] = useState<"menu" | "notifications" | null>(null);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.row}>
        <Pressable onPress={() => setOpen("menu")} hitSlop={10}>
          <Ionicons name="menu" size={28} color="#FFF" />
        </Pressable>

        <View style={styles.brand}>
          <Ionicons name="ticket" size={26} color={ACCENT} />
          <Text style={styles.title} numberOfLines={1}>
            {APP_NAME}
          </Text>
        </View>

        <Pressable onPress={() => setOpen("notifications")} hitSlop={10}>
          <Ionicons name="notifications-outline" size={24} color="#FFF" />
          {unread > 0 && <View style={styles.badge} />}
        </Pressable>
      </View>

      <AppDrawer
        visible={open !== null}
        initialPage={open === "notifications" ? "Notifications" : null}
        onClose={() => setOpen(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: "#0D0A14" },
  row: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  brand: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    marginLeft: 18,
  },
  title: {
    marginLeft: 8,
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: 1,
    color: "#FFF",
  },
  badge: {
    position: "absolute",
    top: 0,
    right: 1,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: ACCENT,
  },
});
