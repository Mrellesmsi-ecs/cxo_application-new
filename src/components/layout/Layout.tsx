import React, { useMemo, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSharedValue } from "react-native-reanimated";
import PullToRefresh, { useRestartScreen } from "./PullTabRefresh";
import Skeleton from "../ui/Skeleton";
export type Edge = "top" | "bottom" | "left" | "right";
import {
  ScrollApi,
  ScrollContext,
  ScrollListener,
} from "../../context/ScrollContext";

type Props = {
  children: React.ReactNode;
  /** Wrap content in a ScrollView. */
  scroll?: boolean;
  /** Push content above the keyboard (use for screens with inputs). */
  keyboardAvoiding?: boolean;
  /** Which sides get safe-area padding. Defaults to all four. */
  edges?: Edge[];
  /** Horizontal padding (px-5) around content. Set false for full-bleed sections. */
  padded?: boolean;
  statusBarStyle?: "dark" | "light" | "auto";
  /** Classes for the outer container (background etc.). */
  className?: string;
  /** Classes for the inner content area (padding, alignment, etc.). */
  contentClassName?: string;
  loading?: boolean;
  skeleton?: React.ReactNode;
  skeletonTone?: "light" | "dark";
  /** Pull down to refresh. Works on scrolling screens. */
  refreshable?: boolean;
  /** Optional work to finish (e.g. refetch) before the screen restarts. */
  onRefresh?: () => void | Promise<void>;
};
function DefaultSkeleton({ tone }: { tone: "light" | "dark" }) {
  return (
    <View className="w-full px-6 pt-6">
      <Skeleton tone={tone} width="55%" height={28} radius={10} />
      <Skeleton tone={tone} height={14} style={{ marginTop: 20 }} />
      <Skeleton tone={tone} height={14} style={{ marginTop: 10 }} />
      <Skeleton tone={tone} width="80%" height={14} style={{ marginTop: 10 }} />
      <Skeleton
        tone={tone}
        height={180}
        radius={14}
        style={{ marginTop: 28 }}
      />
      <Skeleton
        tone={tone}
        width="55%"
        height={28}
        radius={10}
        style={{ marginTop: 20 }}
      />
      <Skeleton tone={tone} height={14} style={{ marginTop: 20 }} />
      <Skeleton tone={tone} height={14} style={{ marginTop: 10 }} />
      <Skeleton tone={tone} height={14} style={{ marginTop: 10 }} />
      <Skeleton tone={tone} height={14} style={{ marginTop: 10 }} />
      <Skeleton tone={tone} height={50} style={{ marginTop: 10 }} />
      <Skeleton tone={tone} height={14} style={{ marginTop: 10 }} />
      <Skeleton tone={tone} height={14} style={{ marginTop: 10 }} />
      <Skeleton tone={tone} height={14} style={{ marginTop: 10 }} />
      <Skeleton tone={tone} height={14} style={{ marginTop: 10 }} />
      <Skeleton tone={tone} height={14} style={{ marginTop: 10 }} />
      <Skeleton tone={tone} height={14} style={{ marginTop: 10 }} />
    </View>
  );
}

const ALL_EDGES: Edge[] = ["top"];
const SKELETON_MS = 900; // minimum time the skeleton shows during a refresh

export default function Layout({
  children,
  scroll = false,
  keyboardAvoiding = false,
  refreshable = !keyboardAvoiding,
  edges = ALL_EDGES,
  padded = true,
  statusBarStyle = "dark",
  className = "bg-slate-50",
  contentClassName = "",
  loading = false,
  skeleton,
  skeletonTone = "light",
  
  onRefresh,
}: Props) {
  const insets = useSafeAreaInsets();
  const restart = useRestartScreen();
  const scrollY = useSharedValue(0);
  const [refreshing, setRefreshing] = useState(false);
  const busy = loading || refreshing;
  const canRefresh = refreshable && !loading;
  const [overlay, setOverlay] = useState<React.ReactNode>(null);
  const scrollState = useRef({ y: 0, height: 0 });
  const listeners = useRef(new Set<ScrollListener>());

  const scrollApi = useMemo<ScrollApi>(
    () => ({
      subscribe: (fn) => {
        listeners.current.add(fn);
        return () => {
          listeners.current.delete(fn);
        };
      },
      getScroll: () => scrollState.current,
      setOverlay,
    }),
    [setOverlay],
  );

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, layoutMeasurement } = e.nativeEvent;
    scrollY.value = contentOffset.y;
    scrollState.current = {
      y: contentOffset.y,
      height: layoutMeasurement.height,
    };
    listeners.current.forEach((fn) =>
      fn(contentOffset.y, layoutMeasurement.height),
    );
  };

  const inner = busy
    ? (skeleton ?? <DefaultSkeleton tone={skeletonTone} />)
    : children;

  const safePadding = {
    paddingTop: edges.includes("top") ? insets.top : 0,
    paddingBottom: edges.includes("bottom") ? insets.bottom : 0,
    paddingLeft: edges.includes("left") ? insets.left : 0,
    paddingRight: edges.includes("right") ? insets.right : 0,
  };

  const gutter = padded ? "px-5" : "";

  // Show the skeleton, load, then restart the screen
  const handleRefresh = async () => {
    setRefreshing(true);
    scrollY.value = 0;
    try {
      await Promise.all([
        new Promise((resolve) => setTimeout(resolve, SKELETON_MS)),
        onRefresh?.(),
      ]);
    } finally {
      // Without a RefreshBoundary, only the content below remounts
      setRefreshing(false);
      restart?.();
    }
  };

  const scroller = (
    <ScrollView
      className="flex-1"
      contentContainerClassName={`flex-grow ${gutter} ${contentClassName}`}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      scrollEnabled={!busy}
      onScroll={handleScroll}
      onLayout={(e) => {
        scrollState.current.height = e.nativeEvent.layout.height;
      }}
      // --- smooth scrolling ---
      scrollEventThrottle={16} // report scroll at 60fps (helps any scroll-linked animation)
      decelerationRate="normal" // natural momentum on iOS
      // Turned off at the edges while pull-to-refresh handles the drag
      bounces={!canRefresh}
      alwaysBounceVertical={!canRefresh}
      overScrollMode={canRefresh ? "never" : "always"}
      nestedScrollEnabled // lets the video WebView and the page scroll together
      automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
    >
      {inner}
    </ScrollView>
  );

  const body = scroll ? (
    <PullToRefresh scrollY={scrollY} enabled={canRefresh} onRefresh={handleRefresh}>
      {scroller}
    </PullToRefresh>
  ) : (
    <View className={`flex-1 ${gutter} ${contentClassName}`}>{inner}</View>
  );

  // iOS needs "padding"; Android already resizes the window for the keyboard.
  const content = keyboardAvoiding ? (
    <KeyboardAvoidingView
      className="flex-1"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {body}
    </KeyboardAvoidingView>
  ) : (
    body
  );
  return (
    <ScrollContext.Provider value={scrollApi}>
      <View className={`flex-1 ${className}`} style={safePadding}>
        <StatusBar style={statusBarStyle} />
        {content}
        {overlay}
      </View>
    </ScrollContext.Provider>
  );
}