import React from "react";
import { ActivityIndicator, View } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { useAuth } from "../hooks/useAuth";
import AuthStack from "./AuthStack";
import MainTabs from "./MainTabs";
import AppHeader from "../components/layout/AppHeader";

export default function RootNavigator() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-[#0D0A14]">
        <ActivityIndicator size="large" color="#B974FF" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <NavigationContainer>
        {user ? (
          <View className="flex-1 bg-[#0D0A14]">
            {/* Header lives here, outside the tabs, so it never unmounts */}
            <AppHeader />
            <View className="flex-1">
              <MainTabs />
            </View>
          </View>
        ) : (
          <AuthStack />
        )}
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
