import React from "react";
import { ActivityIndicator, View } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "../hooks/useAuth";
import AuthStack from "./AuthStack";
import MainTabs from "./MainTabs";
import AppHeader from "../components/layout/AppHeader";
import AgendaBuilder from "../screens/attendance/AgendaBuilder";
import ChatRoomScreen from "@/screens/message/ChatRooScreen";

const RootStack = createNativeStackNavigator();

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

function ChatRoomWithSafeArea(
  props: React.ComponentProps<typeof ChatRoomScreen>,
) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#0E0E12" }}>
      <ChatRoomScreen {...props} />
    </SafeAreaView>
  );
}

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
          <RootStack.Navigator screenOptions={{ headerShown: false }}>
            <RootStack.Screen name="MainTabs" component={TabsWithHeader} />
            <RootStack.Screen
              name="AgendaBuilder"
              component={AgendaBuilderWithHeader}
            />
            <RootStack.Screen
              name="ChatRoom"
              component={ChatRoomWithSafeArea}
            />
          </RootStack.Navigator>
        ) : (
          <AuthStack />
        )}
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
