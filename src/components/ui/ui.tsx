import React from "react";
import { Image, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { SpeakerDto } from "../../services/api/";
import { ACCENT, BOLD, MEDIUM } from "../../constants/theme";
import { getInitials } from "../../utils/agendaFormat";

export type IconName = React.ComponentProps<typeof Ionicons>["name"];

export function Pill({
  label,
  className = "",
}: {
  label: string;
  className?: string;
}) {
  return (
    <View className={`self-start rounded-full px-2.5 py-0.5 ${className}`}>
      <Text style={MEDIUM} className="text-[10px] uppercase text-[#B974FF]">
        {label}
      </Text>
    </View>
  );
}

export function IconBadge({
  icon,
  size = 32,
}: {
  icon: IconName;
  size?: number;
}) {
  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2 }}
      className="items-center justify-center bg-[#3B1A6B]"
    >
      <Ionicons name={icon} size={size / 2} color={ACCENT} />
    </View>
  );
}

export function Avatar({
  name,
  image,
  size = 56,
}: {
  name: string;
  image?: SpeakerDto["image"];
  size?: number;
}) {
  const round = { width: size, height: size, borderRadius: size / 2 };
  return image ? (
    <Image source={image} resizeMode="cover" style={round} />
  ) : (
    <View style={round} className="items-center justify-center bg-[#3B1A6B]">
      <Text style={BOLD} className="text-lg text-[#B974FF]">
        {getInitials(name)}
      </Text>
    </View>
  );
}

export function Meta({ icon, label }: { icon: IconName; label: string }) {
  return (
    <View className="mt-1.5 flex-row items-center">
      <Ionicons name={icon} size={13} color={ACCENT} />
      <Text
        style={MEDIUM}
        numberOfLines={1}
        className="ml-2 flex-1 text-xs text-white/70"
      >
        {label}
      </Text>
    </View>
  );
}

export function Section({
  title,
  action,
  onAction,
  children,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
  children: React.ReactNode;
}) {
  return (
    <View className="mt-6">
      <View className="mb-2 flex-row items-center justify-between">
        <Text style={BOLD} className="text-base text-white">
          {title}
        </Text>
        {action ? (
          <Pressable
            onPress={onAction}
            hitSlop={10}
            className="flex-row items-center"
          >
            <Text style={MEDIUM} className="mr-1 text-sm text-[#B974FF]">
              {action}
            </Text>
            <Ionicons name="chevron-forward" size={14} color={ACCENT} />
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

export function RoundButton({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-[#1A1524] active:opacity-70"
    >
      <Ionicons name={icon} size={22} color="#FFFFFF" />
    </Pressable>
  );
}

/** Floating close button shared by every sheet. */
export function SheetCloseButton({ onPress }: { onPress: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ position: "absolute", top: insets.top + 8, left: 16 }}>
      <RoundButton icon="chevron-down" label="Close" onPress={onPress} />
    </View>
  );
}

export function InfoTile({
  icon,
  label,
  value,
}: {
  icon: IconName;
  label: string;
  value: string;
}) {
  return (
    <View className="flex-1 rounded-2xl border border-white/10 bg-[#1A1524] p-3">
      <IconBadge icon={icon} />
      <Text style={MEDIUM} className="mt-2 text-[11px] text-white/50">
        {label}
      </Text>
      <Text
        style={BOLD}
        numberOfLines={2}
        className="text-xs leading-4 text-white"
      >
        {value}
      </Text>
    </View>
  );
}
