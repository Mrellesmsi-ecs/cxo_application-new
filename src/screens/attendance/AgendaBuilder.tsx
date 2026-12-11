import React, { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, Platform, StyleSheet, View } from "react-native";
import {
  useFonts,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
} from "@expo-google-fonts/poppins";

import { AppDrawer } from "@/components/layout/AppDrawer";
import { addNotification } from "@/features/notifications/useNotifications";

import {
  NOTIFICATION_DELAY_MS,
  SKELETON_COUNT,
} from "../../constants/notifications";
import type { Row } from "../../constants/notifications_types";
import { useAgendaBuilder } from "../../hooks/useAgendabuilder";
import { AgendaCard } from "../attendance/AgendaCard";
import { AgendaHeader } from "../attendance/AgendaHeader";
import { AgendaEmpty } from "../attendance/EmptyStates";
import { DayHeader, TimeDivider } from "../attendance/RowHeaders";
import { SaveBar } from "../attendance/SaveBar";
import { SkeletonCard } from "../attendance/AgendaBuilderSkeletonCard";

const SKELETON_ROWS: Row[] = Array.from({ length: SKELETON_COUNT }, (_, i) => ({
  kind: "skeleton",
  id: `skeleton-${i}`,
}));

const keyExtractor = (row: Row) => row.id;

export default function AgendaBuilderScreen() {
  const [fontsLoaded] = useFonts({
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (drawerTimer.current) clearTimeout(drawerTimer.current);
    },
    [],
  );

  // After a save: log a notification (stamped with the current date/time), then open it
  const handleSaved = useCallback((count: number) => {
    addNotification({
      title: "Agenda saved",
      message: `You saved ${count} ${count === 1 ? "session" : "sessions"} to your agenda.`,
      category: "sessions",
    });
    drawerTimer.current = setTimeout(
      () => setDrawerOpen(true),
      NOTIFICATION_DELAY_MS,
    );
  }, []);

  const {
    rows,
    selectedCount,
    days,
    activeDay,
    setActiveDay,
    savedOnly,
    toggleSavedOnly,
    toggleItem,
    search,
    status,
    save,
  } = useAgendaBuilder(handleSaved);

  const showSkeleton = status.loading || !fontsLoaded;
  const showSaveBar =
    !showSkeleton &&
    (save.dirty || save.saving || save.success || save.missingCount > 0);

  const renderItem = useCallback(
    ({ item }: { item: Row }) => {
      switch (item.kind) {
        case "skeleton":
          return <SkeletonCard />;
        case "day":
          return <DayHeader day={item.day} />;
        case "divider":
          return (
            <TimeDivider label={item.label} hasSelection={item.hasSelection} />
          );
        case "item":
          return (
            <AgendaCard
              item={item.item}
              selected={item.selected}
              hasConflict={item.conflict}
              locked={item.locked}
              onToggle={toggleItem}
            />
          );
      }
    },
    [toggleItem],
  );

  return (
    <View className="mt-8 flex-1 bg-[#0D0714]">
      <FlatList
        data={showSkeleton ? SKELETON_ROWS : rows}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ListHeaderComponent={
          <AgendaHeader
            savedOnly={savedOnly}
            selectedCount={selectedCount}
            showControls={!showSkeleton}
            days={days}
            activeDay={activeDay}
            onChangeDay={setActiveDay}
            query={search.query}
            onChangeQuery={search.setQuery}
            onToggleSaved={toggleSavedOnly}
          />
        }
        ListEmptyComponent={
          <AgendaEmpty
            error={status.error}
            onRetry={status.reload}
            isSearching={search.isSearching}
            searchTerm={search.debouncedQuery}
            savedOnly={savedOnly}
          />
        }
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listContent}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={7}
        removeClippedSubviews={Platform.OS === "android"}
      />

      {showSaveBar && (
        <SaveBar
          saving={save.saving}
          success={save.success}
          canSave={save.canSave}
          missing={save.missingCount}
          error={save.error}
          onSave={save.onSave}
          onJump={save.onJump}
        />
      )}

      <AppDrawer
        visible={drawerOpen}
        initialPage="Notifications"
        onClose={() => setDrawerOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  listContent: { paddingBottom: 160 },
});
