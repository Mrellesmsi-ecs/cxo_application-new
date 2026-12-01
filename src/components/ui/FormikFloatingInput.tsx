import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Pressable,
  Text,
  TextInput,
  TextInputProps,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useField } from "formik";

type Props = TextInputProps & {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  isPassword?: boolean;
  error?: string;
};

const PRIMARY = "#4F46E5"; // swap for your theme's primary color
const MUTED = "#6B7280";
const ERROR = "#DC2626";
const BORDER = "#D1D5DB";

export function FloatingInput({
  label,
  icon,
  isPassword,
  error,
  value,
  placeholder,
  onFocus,
  onBlur,
  ...rest
}: Props) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(!!isPassword);
  const floated = focused || !!value;
  const anim = useRef(new Animated.Value(floated ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: floated ? 1 : 0,
      duration: 150,
      useNativeDriver: false, // top/fontSize can't use the native driver
    }).start();
  }, [floated, anim]);

  const borderColor = error ? ERROR : focused ? PRIMARY : BORDER;
  const labelColor = error ? ERROR : focused ? PRIMARY : MUTED;
  const left = icon ? 44 : 16;

  return (
    <View className="mb-4">
      <View
        style={{ borderColor, borderWidth: 1.5, borderRadius: 14, height: 60 }}
        className="flex-row items-center bg-white px-4"
      >
        {icon && (
          <Ionicons
            name={icon}
            size={20}
            color={labelColor}
            style={{ marginRight: 10 }}
          />
        )}

        <Animated.Text
          pointerEvents="none"
          style={{
            position: "absolute",
            left,
            color: labelColor,
            top: anim.interpolate({ inputRange: [0, 1], outputRange: [19, 7] }),
            fontSize: anim.interpolate({
              inputRange: [0, 1],
              outputRange: [16, 12],
            }),
          }}
        >
          {label}
        </Animated.Text>

        <TextInput
          {...rest}
          value={value}
          secureTextEntry={hidden}
          placeholder={focused ? placeholder : undefined}
          placeholderTextColor="#9CA3AF"
          autoCapitalize="none"
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={{ flex: 1, paddingTop: 22, fontSize: 16, color: "#111827" }}
        />

        {isPassword && (
          <Pressable onPress={() => setHidden((h) => !h)} hitSlop={10}>
            <Ionicons
              name={hidden ? "eye-off-outline" : "eye-outline"}
              size={20}
              color={MUTED}
            />
          </Pressable>
        )}
      </View>
      {!!error && (
        <Text className="mt-1 ml-1 text-sm text-red-600">{error}</Text>
      )}
    </View>
  );
}

type FormikProps = Omit<Props, "value" | "error" | "onChangeText"> & {
  name: string;
};

export function FormikFloatingInput({ name, onBlur, ...props }: FormikProps) {
  const [field, meta, helpers] = useField<string>(name);
  return (
    <FloatingInput
      {...props}
      value={field.value}
      onChangeText={helpers.setValue}
      onBlur={(e) => {
        helpers.setTouched(true);
        onBlur?.(e);
      }}
      error={meta.touched ? meta.error : undefined}
    />
  );
}
