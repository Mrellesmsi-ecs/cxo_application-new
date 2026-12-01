import React, { useState } from "react";
import { ActivityIndicator, Alert, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Formik } from "formik";
import {
  useFonts,
  Poppins_400Regular,
  Poppins_600SemiBold,
  Poppins_700Bold,
} from "@expo-google-fonts/poppins";
import Layout from "../../components/layout/Layout";
import { FormikFloatingInput } from "../../components/ui/FormikFloatingInput";
import { useAuth } from "../../hooks/useAuth";
import { loginSchema } from "../../utils/validation";

type LoginValues = { email: string; password: string };

const INITIAL_VALUES: LoginValues = { email: "", password: "" };

const REGULAR = { fontFamily: "Poppins_400Regular" };
const SEMIBOLD = { fontFamily: "Poppins_600SemiBold" };
const BOLD = { fontFamily: "Poppins_700Bold" };

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary";
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  loading?: boolean;
  disabled?: boolean;
};

function AuthButton({ label, onPress, variant = "primary", icon, loading, disabled }: ButtonProps) {
  const primary = variant === "primary";
  const color = primary ? "#1A0B2E" : "#FFFFFF";
  const inactive = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      className={`h-14 flex-row items-center justify-center rounded-2xl active:opacity-80 ${
        primary ? "bg-[#B974FF]" : "border border-white/15 bg-[#1A1524]"
      } ${disabled && !loading ? "opacity-50" : ""}`}
    >
      {loading ? (
        <ActivityIndicator color={color} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={20} color={color} /> : null}
          <Text style={[SEMIBOLD, { color }]} className={`text-base ${icon ? "ml-3" : ""}`}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

function Divider() {
  return (
    <View className="my-6 flex-row items-center">
      <View className="h-px flex-1 bg-white/10" />
      <Text style={REGULAR} className="mx-4 text-sm text-white/50">
        or
      </Text>
      <View className="h-px flex-1 bg-white/10" />
    </View>
  );
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <View
      accessibilityRole="alert"
      className="mb-4 flex-row items-center rounded-xl bg-red-500/10 px-4 py-3"
    >
      <Ionicons name="alert-circle-outline" size={18} color="#FCA5A5" />
      <Text style={REGULAR} className="ml-2 flex-1 text-sm text-[#FCA5A5]">
        {message}
      </Text>
    </View>
  );
}

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [error, setError] = useState("");
  const [fontsLoaded, fontError] = useFonts({
    Poppins_400Regular,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });

  // Formik resets isSubmitting once this promise settles
  const handleLogin = async ({ email, password }: LoginValues) => {
    setError("");
    try {
      await signIn(email.trim(), password);
    } catch (e) {
      setError((e as { message?: string })?.message ?? "Something went wrong. Please try again.");
    }
  };

  // TODO: connect Microsoft Entra ID (Azure AD) sign-in
  const handleMicrosoftLogin = () =>
    Alert.alert("Not available yet", "Microsoft sign-in hasn't been set up.");

  return (
    <Layout
      scroll
      keyboardAvoiding
      refreshable={false}
      padded={false}
      loading={!fontsLoaded && !fontError}
      skeletonTone="dark"
      statusBarStyle="light"
      className="bg-[#0D0A14]"
      contentClassName="justify-center px-6 py-8"
    >
      {/* Capped width keeps the form readable on tablets */}
      <View className="w-full max-w-[420px] self-center">
        <Text accessibilityRole="header" style={BOLD} className="mb-8 text-3xl text-white">
          Sign in
        </Text>

        <Formik initialValues={INITIAL_VALUES} validationSchema={loginSchema} onSubmit={handleLogin}>
          {({ handleSubmit, isSubmitting }) => (
            <>
              <FormikFloatingInput
                name="email"
                label="Email"
                icon="mail-outline"
                keyboardType="email-address"
                autoComplete="email"
              />
              <FormikFloatingInput
                name="password"
                label="Password"
                icon="lock-closed-outline"
                isPassword
                autoComplete="password"
              />

              {error ? <ErrorBanner message={error} /> : null}

              <View className="mt-2">
                <AuthButton label="Sign In" loading={isSubmitting} onPress={() => handleSubmit()} />
              </View>

              <Divider />

              <AuthButton
                variant="secondary"
                icon="logo-microsoft"
                label="Sign in with Microsoft"
                disabled={isSubmitting}
                onPress={handleMicrosoftLogin}
              />
            </>
          )}
        </Formik>
      </View>
    </Layout>
  );
}