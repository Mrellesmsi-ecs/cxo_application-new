import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

type Props = {
  onDone: () => void;
};

export default function GetStartedScreen({ onDone }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.icon}>
        <Ionicons name="ticket" size={40} color="#B974FF" />
      </View>
      <Text style={styles.title}>Welcome to CXO</Text>
      <Text style={styles.subtitle}>
        Explore conference sessions, speakers, and sponsors.
      </Text>
      <Pressable
        onPress={onDone}
        accessibilityRole="button"
        style={styles.button}
      >
        <Text style={styles.buttonText}>Get Started</Text>
        <Ionicons name="arrow-forward" size={18} color="#1A0B2E" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 32,
    backgroundColor: "#0D0A14",
  },
  icon: {
    width: 76,
    height: 76,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 38,
    backgroundColor: "#3B1A6B",
  },
  title: {
    marginTop: 28,
    color: "#FFFFFF",
    fontSize: 30,
    fontWeight: "700",
  },
  subtitle: {
    marginTop: 10,
    color: "rgba(255,255,255,0.7)",
    fontSize: 16,
    lineHeight: 24,
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginTop: 32,
    paddingVertical: 15,
    borderRadius: 28,
    backgroundColor: "#B974FF",
  },
  buttonText: {
    color: "#1A0B2E",
    fontSize: 16,
    fontWeight: "700",
  },
});
