import React from "react";
import { ActivityIndicator, Pressable, Text } from "react-native";

type Props = {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "outline";
};

export default function Button({ title, onPress, loading, disabled, variant = "primary" }: Props) {
  const isPrimary = variant === "primary";
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      className={`h-14 items-center justify-center rounded-2xl active:opacity-80 ${
        isPrimary ? "bg-primary" : "border border-primary bg-transparent"
      } ${disabled || loading ? "opacity-60" : ""}`}
    >
      {loading ? (
        <ActivityIndicator color={isPrimary ? "#fff" : "#4F46E5"} />
      ) : (
        <Text className={`text-base font-semibold ${isPrimary ? "text-white" : "text-primary"}`}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}
