import React from "react";
import { ActivityIndicator, View } from "react-native";
import { DarkTheme, NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { useAuth } from "../hooks/useAuth";
import { useRoomWatcher } from "../hooks/useRoomWatcher";
import { navigationRef } from "./navigationRef";
import AuthStack from "./AuthStack";
import MainTabs from "./MainTabs";
import AppHeader from "../components/layout/AppHeader";
import AgendaBuilder from "../screens/attendance/AgendaBuilder";
import ChatRoomScreen from "../screens/message/ChatRoomScreen";
import SessionDetailScreen from "../screens/message/SessionDetailScreen";
import ParticipantsSheet from "../screens/message/ParticipantsSheet";
import LikedSessionsScreen from "../screens/message/LikedSessionScreen";

const RootStack = createNativeStackNavigator();

// Without this, React Navigation paints its default white behind transitions.
const BACKGROUND = "#0D0A14";
const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: BACKGROUND, card: BACKGROUND },
};
const screenOptions = {
  headerShown: false,
  animation: "slide_from_right",
  contentStyle: { backgroundColor: BACKGROUND },
} as const;

function WithHeader({ children }: { children: React.ReactNode }) {
  return (
    <View className="flex-1 bg-[#0D0A14]">
      <AppHeader />
      <View className="flex-1">{children}</View>
    </View>
  );
}

function TabsWithHeader() {
  return (
    <WithHeader>
      <MainTabs />
    </WithHeader>
  );
}

function AgendaBuilderWithHeader() {
  return (
    <WithHeader>
      <AgendaBuilder />
    </WithHeader>
  );
}

export default function RootNavigator() {
  const { user, loading } = useAuth();
  useRoomWatcher(!!user);

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-[#0D0A14]">
        <ActivityIndicator size="large" color="#B974FF" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <NavigationContainer ref={navigationRef} theme={theme}>
        {user ? (
          <RootStack.Navigator screenOptions={screenOptions}>
            <RootStack.Screen name="MainTabs" component={TabsWithHeader} />
            <RootStack.Screen
              name="AgendaBuilder"
              component={AgendaBuilderWithHeader}
            />
            <RootStack.Screen name="ChatRoom" component={ChatRoomScreen} />
            <RootStack.Screen
              name="SessionDetail"
              component={SessionDetailScreen}
              options={{ animation: "slide_from_bottom" }}
            />
            <RootStack.Screen
              name="LikedSessions"
              component={LikedSessionsScreen}
            />
          </RootStack.Navigator>
        ) : (
          <AuthStack />
        )}
      </NavigationContainer>
      {user && <ParticipantsSheet />}
    </SafeAreaProvider>
  );
}
