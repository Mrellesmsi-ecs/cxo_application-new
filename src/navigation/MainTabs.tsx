import React, { useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
} from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BlurView } from "expo-blur";
import { Ionicons } from "@expo/vector-icons";
import HomeScreen from "../screens/home/HomeScreen";
import SearchScreen from "../screens/search/SearchScreen";
import EventsScreen from "../screens/events/EventScreen";
import ProfileScreen from "../screens/profile/ProfileScreen";
import MessageScreen from "../screens/message/MessageScreen";
import type { MainTabParamList } from "../types";
import ChatRoomScreen from "@/screens/message/ChatRooScreen";
const Tab = createBottomTabNavigator<MainTabParamList>();
const ACTIVE = "#B974FF";
const INACTIVE = "#FFFFFF";
const ICONS = {
  Home: ["home", "home-outline"],
  Search: ["search", "search-outline"],
  Messages: ["chatbubble", "chatbubble-outline"],
  Events: ["ticket", "ticket-outline"],
  Profile: ["person", "person-outline"],
} as const;

function GlassTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const [rowWidth, setRowWidth] = useState(0);
  const position = useRef(new Animated.Value(state.index)).current;
  const tabWidth = rowWidth / state.routes.length;

  useEffect(() => {
    Animated.spring(position, {
      toValue: state.index,
      damping: 18,
      stiffness: 180,
      mass: 0.8,
      useNativeDriver: true,
    }).start();
  }, [state.index, position]);

  return (
    <View style={[styles.bar, { bottom: insets.bottom + 12 }]}>
      <BlurView intensity={40} tint="dark" style={styles.fill} />
      <View style={[styles.fill, styles.tint]} />

      <View
        style={styles.row}
        onLayout={(e) => setRowWidth(e.nativeEvent.layout.width)}
      >
        {rowWidth > 0 && (
          <Animated.View
            style={[
              styles.pill,
              {
                width: tabWidth,
                transform: [
                  { translateX: Animated.multiply(position, tabWidth) },
                ],
              },
            ]}
          />
        )}

        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const color = focused ? ACTIVE : INACTIVE;
          const [filled, outline] = ICONS[route.name as keyof MainTabParamList];

          const onPress = () => {
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              style={styles.tab}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={route.name}
            >
              <Ionicons
                name={focused ? filled : outline}
                size={23}
                color={color}
              />
              <Text style={[styles.label, { color }]} numberOfLines={1}>
                {route.name}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
      }}
      tabBar={(props) => <GlassTabBar {...props} />}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Search" component={SearchScreen} />
      <Tab.Screen name="Messages" component={MessageScreen} />
      <Tab.Screen name="Events" component={EventsScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
     
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    left: 16,
    right: 16,
    height: 66,
    padding: 5,
    borderRadius: 33,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
  },
  fill: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  tint: {
    backgroundColor: "rgba(35,35,45,0.7)",
  },
  row: {
    flex: 1,
    flexDirection: "row",
  },
  pill: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: 28,
    backgroundColor: "rgba(185,116,255,0.22)",
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: "600",
  },
});
