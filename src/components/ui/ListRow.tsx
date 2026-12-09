import React, { memo } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ACCENT, BOLD, MEDIUM } from "../../constants/theme";

type Props = {
  title: string;
  subtitle?: string;
  leading: React.ReactNode;
  onPress: () => void;
};

export const ListRow = memo(function ListRow({
  title,
  subtitle,
  leading,
  onPress,
}: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      className="mx-5 mb-3 flex-row items-center rounded-2xl border border-white/10 bg-[#1A1524] p-3 active:opacity-80"
    >
      {leading}
      <View className="ml-3 flex-1">
        <Text
          style={BOLD}
          numberOfLines={2}
          className="text-sm leading-5 text-white"
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={MEDIUM}
            numberOfLines={1}
            className="mt-0.5 text-xs text-white/50"
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={16} color={ACCENT} />
    </Pressable>
  );
});
