// screens/message/MessageScreen.tsx
import React from "react";
import { StyleSheet, Text, View } from "react-native";

export default function MessageScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>Messages</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0E0E12",
  },
  text: { color: "#FFF", fontSize: 18, fontWeight: "600" },
});
