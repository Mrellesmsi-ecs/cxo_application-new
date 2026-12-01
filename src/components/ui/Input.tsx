import React, { useState } from "react";
import { Text, TextInput, TextInputProps, View, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";

type Props = TextInputProps & {
  label: string;
  error?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  isPassword?: boolean;
};

export default function Input({ label, error, icon, isPassword, ...rest }: Props) {
  const [hidden, setHidden] = useState(!!isPassword);
  return (
    <View className="mb-4">
      <Text className="mb-1.5 text-sm font-medium text-ink">{label}</Text>
      <View
        className={`h-14 flex-row items-center rounded-2xl border bg-white px-4 ${
          error ? "border-red-500" : "border-slate-200"
        }`}
      >
        {icon && <Ionicons name={icon} size={20} color="#64748B" />}
        <TextInput
          className="ml-3 flex-1 text-base text-ink"
          placeholderTextColor="#94A3B8"
          secureTextEntry={hidden}
          autoCapitalize="none"
          {...rest}
        />
        {isPassword && (
          <Pressable onPress={() => setHidden((h) => !h)} hitSlop={10}>
            <Ionicons name={hidden ? "eye-off-outline" : "eye-outline"} size={20} color="#64748B" />
          </Pressable>
        )}
      </View>
      {!!error && <Text className="mt-1 text-xs text-red-600">{error}</Text>}
    </View>
  );
}
