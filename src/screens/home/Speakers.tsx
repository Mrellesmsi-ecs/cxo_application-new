/* import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import SpeakersSlider, { Speaker } from "../../components/ui/SpeakersSlider";
import { useAuth } from "../../hooks/useAuth";
import { getSpeakers } from "../../services/api";

// ASSUMPTION: replace with the real event id (from your event data or config)
const EVENT_ID = "cxo-2026";

export default function Speakers() {
  const { user } = useAuth();
  const [speakers, setSpeakers] = useState<Speaker[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSpeakers(await getSpeakers(EVENT_ID, user?.token));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [user?.token]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <View className="h-[260px] items-center justify-center">
        <ActivityIndicator color="#B974FF" />
      </View>
    );
  }

  if (error) {
    return (
      <View className="items-center px-4 py-8">
        <Text
          style={{ fontFamily: "Poppins_500Medium" }}
          className="text-center text-sm text-white/60"
        >
          {error}
        </Text>
        <Pressable
          onPress={load}
          accessibilityRole="button"
          className="mt-3 rounded-full border border-white/15 px-4 py-2 active:opacity-70"
        >
          <Text
            style={{ fontFamily: "Poppins_700Bold" }}
            className="text-xs text-white"
          >
            Try again
          </Text>
        </Pressable>
      </View>
    );
  }
  if (speakers.length === 0) {
    return (
      <View className="items-center px-4 py-8">
        <Text
          style={{ fontFamily: "Poppins_500Medium" }}
          className="text-sm text-white/60"
        >
          No speakers found for event {EVENT_ID}.
        </Text>
      </View>
    );
  }

  return (
    <View className="px-4">
      <SpeakersSlider speakers={speakers} />
    </View>
  );
}
 */

import React from "react";
import { View } from "react-native";
import AsyncBoundary from "../../components/common/AsyncBoundary";
import SpeakersSlider from "../../components/ui/SpeakersSlider";
import { useAuth } from "../../hooks/useAuth";
import { useAsync } from "../../hooks/useAsync";
import { getSpeakers } from "../../services/api";
import { EVENT_ID } from "../../config/config";

export default function Speakers() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useAsync(
    () => getSpeakers(EVENT_ID, user?.token),
    [user?.token],
  );

  return (
    <AsyncBoundary
      loading={loading}
      error={error}
      isEmpty={!data?.length}
      emptyText={`No speakers found for event ${EVENT_ID}.`}
      onRetry={reload}
    >
      <View className="px-4">
        <SpeakersSlider speakers={data ?? []} />
      </View>
    </AsyncBoundary>
  );
}
