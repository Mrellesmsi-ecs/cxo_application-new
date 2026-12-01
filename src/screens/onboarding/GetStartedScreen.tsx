import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { NavigationContainer } from "@react-navigation/native";
import AuthStack from "../../navigation/AuthStack";
import MainTabs from "../../navigation/MainTabs";
import GetStartedScreen from "../../screens/onboarding/GetStartedScreen";
import { useAuth } from "../../hooks/useAuth";

// Not removed on sign out, so Get Started only shows once
const ONBOARDED_KEY = "cxo_onboarded";

export default function RootNavigator() {
  const { user, loading } = useAuth();
  const [onboarded, setOnboarded] = useState<boolean | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(ONBOARDED_KEY)
      .then((value) => setOnboarded(value === "true"))
      .catch(() => setOnboarded(false));
  }, []);

  const finishOnboarding = useCallback(() => {
    setOnboarded(true);
    AsyncStorage.setItem(ONBOARDED_KEY, "true").catch((e) =>
      console.warn("Could not save onboarding state", e),
    );
  }, []);

  if (loading || onboarded === null) {
    return (
      <View className="flex-1 items-center justify-center bg-[#0D0A14]">
        <ActivityIndicator size="large" color="#B974FF" />
      </View>
    );
  }

  if (!user && !onboarded) {
    return <GetStartedScreen onDone={finishOnboarding} />;
  }

  return <NavigationContainer>{user ? <MainTabs /> : <AuthStack />}</NavigationContainer>;
}