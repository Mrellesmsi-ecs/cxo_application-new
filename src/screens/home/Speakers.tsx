import React from "react";
import { View } from "react-native";
import AsyncBoundary from "../../components/common/AsyncBoundary";
import SpeakersSkeleton from "../../components/ui/SpeakersSkeleton";
import SpeakersSlider from "../../components/ui/SpeakersSlider";
import { EVENT_ID } from "../../config/config";
import { useAsync } from "../../hooks/useAsync";
import { useAuth } from "../../hooks/useAuth";
import { getSpeakers } from "../../services/api";

export default function Speakers() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useAsync(
    () => getSpeakers(EVENT_ID, user?.token),
    [user?.token],
  );

  if (loading && !data?.length) return <SpeakersSkeleton />;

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
