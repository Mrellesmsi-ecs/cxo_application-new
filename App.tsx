import "./global.css";
import React, { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "./src/context/AuthContext";
import RootNavigator from "./src/navigation/RootNavigator";

/* const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "";
 */
export default function App() {
  /*  useEffect(() => {
    const probe = async () => {
      const url = `${API_URL}/api/agenda-builder/cxo-2026/selected-agendas`;
      console.log("PROBE url:", url);
      const t0 = Date.now();
      try {
        const res = await fetch(url, {
          headers: { Accept: "application/json" },
        });
        console.log("PROBE ok:", res.status, `${Date.now() - t0}ms`);
      } catch (e: any) {
        console.warn("PROBE failed:", e?.message, `${Date.now() - t0}ms`);
      }
    };
    probe();
  }, []); */
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
