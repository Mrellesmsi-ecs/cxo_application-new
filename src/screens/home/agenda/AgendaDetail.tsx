import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { AgendaItemDto, SpeakerDto } from "../../../services/api/";
import { ACCENT, BOLD, MEDIUM } from "../../../constants/theme";
import { EASE_OUT } from "../../../constants/motion";
import { dayLabel, nameKey, timeRange } from "../../../utils/agendaFormat";
import type { SpeakerLookup } from "../../../hooks/useSpeakerLookup";
import {
  Avatar,
  IconBadge,
  InfoTile,
  Meta,
  Pill,
  Section,
  SheetCloseButton,
} from "../../../components/ui/ui";

function SpeakerCard({
  name,
  speaker,
}: {
  name: string;
  speaker?: SpeakerDto;
}) {
  const [expanded, setExpanded] = useState(false);
  const bio = speaker?.bio;

  return (
    <View className="rounded-2xl border border-white/10 bg-[#1A1524] p-3">
      <View className="flex-row items-center">
        <Avatar name={name} image={speaker?.image} />
        <View className="ml-3 flex-1">
          <Text style={BOLD} numberOfLines={1} className="text-base text-white">
            {name}
          </Text>
          <Text
            style={MEDIUM}
            numberOfLines={2}
            className="text-xs text-[#B974FF]"
          >
            {speaker?.title ?? "Speaker"}
          </Text>
        </View>
      </View>

      {bio ? (
        <View className="mt-3 border-t border-white/10 pt-3">
          <Text
            style={MEDIUM}
            numberOfLines={expanded ? undefined : 3}
            className="text-xs leading-5 text-white/70"
          >
            {bio}
          </Text>
          {bio.length > 130 ? (
            <Pressable
              onPress={() => setExpanded((v) => !v)}
              hitSlop={8}
              className="self-start"
            >
              <Text
                style={MEDIUM}
                className="mt-1 text-xs text-white underline"
              >
                {expanded ? "Show less" : "Read more"}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function TopicCard({
  item,
  onPress,
}: {
  item: AgendaItemDto;
  onPress: () => void;
}) {
  const { width } = useWindowDimensions();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={item.title}
      style={{ width: Math.min(width * 0.68, 300) }}
      className="rounded-3xl border border-white/10 bg-[#1A1524] p-2 active:opacity-80"
    >
      <LinearGradient
        colors={["#4C1D95", "#1A1524"]}
        style={{ height: 110, borderRadius: 16, padding: 12 }}
      >
        {item.type ? <Pill label={item.type} className="bg-white/15" /> : null}
        <View className="absolute bottom-3 right-3 opacity-30">
          <Ionicons name="calendar-outline" size={44} color={ACCENT} />
        </View>
      </LinearGradient>

      <View className="flex-row items-center px-2 pb-1 pt-3">
        <View className="mr-2 flex-1">
          <Text
            style={BOLD}
            numberOfLines={2}
            className="text-sm leading-5 text-white"
          >
            {item.title}
          </Text>
          <Meta icon="time-outline" label={timeRange(item)} />
          {item.location ? (
            <Meta icon="location-outline" label={item.location} />
          ) : null}
        </View>
        <View className="h-10 w-10 items-center justify-center rounded-full bg-[#B974FF]">
          <Ionicons name="arrow-forward" size={18} color="#1A0B2E" />
        </View>
      </View>
    </Pressable>
  );
}

type Props = {
  item: AgendaItemDto;
  speakers: SpeakerLookup;
  others: AgendaItemDto[];
  onSelect: (id: string) => void;
  onSeeAll: () => void;
  onClose: () => void;
};

export function AgendaDetail({
  item,
  speakers,
  others,
  onSelect,
  onSeeAll,
  onClose,
}: Props) {
  const insets = useSafeAreaInsets();
  const overview = item.description?.trim();
  const speakerNames = item.speakers ?? [];
  const hasSpeakers = speakerNames.length > 0;

  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    enter.setValue(0);
    Animated.timing(enter, {
      toValue: 1,
      duration: 280,
      easing: EASE_OUT,
      useNativeDriver: true,
    }).start();
  }, [item.id, enter]);

  return (
    <View className="flex-1 bg-[#0D0A14]">
      <Animated.View
        style={{
          flex: 1,
          opacity: enter,
          transform: [
            {
              translateY: enter.interpolate({
                inputRange: [0, 1],
                outputRange: [12, 0],
              }),
            },
          ],
        }}
      >
        <ScrollView
          key={item.id}
          showsVerticalScrollIndicator={false}
          bounces={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        >
          <LinearGradient
            colors={["#4C1D95", "#2A0F55", "#0D0A14"]}
            style={{
              paddingTop: insets.top + 64,
              paddingBottom: 48,
              paddingHorizontal: 20,
            }}
          >
            <View className="absolute -right-8 top-16 opacity-10">
              <Ionicons name="calendar" size={200} color="#FFFFFF" />
            </View>
            {item.type ? (
              <Pill label={item.type} className="mb-3 bg-white/15" />
            ) : null}
            <Text
              accessibilityRole="header"
              style={BOLD}
              className="text-2xl leading-8 text-white"
            >
              {item.title}
            </Text>
          </LinearGradient>

          <View className="-mt-6 rounded-t-[32px] bg-[#0D0A14] px-5 pt-3">
            <View className="h-1 w-12 self-center rounded-full bg-white/25" />

            <View className="mt-5 flex-row gap-3">
              <InfoTile
                icon="time-outline"
                label="Time"
                value={timeRange(item)}
              />
              <InfoTile
                icon="calendar-outline"
                label="Date"
                value={dayLabel(item.date) || `Day ${item.day}`}
              />
              {item.location ? (
                <InfoTile
                  icon="location-outline"
                  label="Venue"
                  value={item.location}
                />
              ) : null}
            </View>

            {overview ? (
              <Section title="Topic Overview">
                <Text
                  style={MEDIUM}
                  className="text-sm leading-6 text-white/70"
                >
                  {overview}
                </Text>
              </Section>
            ) : null}

            {hasSpeakers ? (
              <Section title={speakerNames.length > 1 ? "Speakers" : "Speaker"}>
                <View className="gap-3">
                  {speakerNames.map((name) => (
                    <SpeakerCard
                      key={name}
                      name={name}
                      speaker={speakers.get(nameKey(name))}
                    />
                  ))}
                </View>
              </Section>
            ) : null}

            {!overview && !hasSpeakers ? (
              <View className="mt-6 flex-row items-center rounded-2xl border border-white/10 bg-[#1A1524] p-4">
                <IconBadge icon="information-circle-outline" />
                <Text
                  style={MEDIUM}
                  className="ml-3 flex-1 text-sm text-white/70"
                >
                  Speakers and the topic overview will be announced soon.
                </Text>
              </View>
            ) : null}

            {others.length > 0 ? (
              <Section
                title="Other Topics"
                action="See All"
                onAction={onSeeAll}
              >
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={{ marginHorizontal: -20 }}
                  contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}
                >
                  {others.map((other) => (
                    <TopicCard
                      key={other.id}
                      item={other}
                      onPress={() => onSelect(other.id)}
                    />
                  ))}
                </ScrollView>
              </Section>
            ) : null}
          </View>
        </ScrollView>
      </Animated.View>

      <SheetCloseButton onPress={onClose} />
    </View>
  );
}
