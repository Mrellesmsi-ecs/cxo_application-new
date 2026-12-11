import React, { useState, useEffect } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Formik } from "formik";
import AsyncStorage from "@react-native-async-storage/async-storage";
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

const REMEMBER_KEY = "@remembered_credentials";

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary";
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  loading?: boolean;
  disabled?: boolean;
};

function AuthButton({
  label,
  onPress,
  variant = "primary",
  icon,
  loading,
  disabled,
}: ButtonProps) {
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
          <Text
            style={[SEMIBOLD, { color }]}
            className={`text-base ${icon ? "ml-3" : ""}`}
          >
            {label}
          </Text>
        </>
      )}
    </Pressable>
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

function RememberMeToggle({
  value,
  onToggle,
}: {
  value: boolean;
  onToggle: () => void;
}) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value }}
      accessibilityLabel="Remember me"
      className="mb-4 flex-row items-center active:opacity-70"
    >
      <View
        className={`mr-2 h-5 w-5 items-center justify-center rounded-md border ${
          value
            ? "border-[#B974FF] bg-[#B974FF]"
            : "border-white/30 bg-transparent"
        }`}
      >
        {value ? <Ionicons name="checkmark" size={14} color="#1A0B2E" /> : null}
      </View>
      <Text style={REGULAR} className="text-sm text-white/70">
        Remember me
      </Text>
    </Pressable>
  );
}

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [error, setError] = useState("");
  const [remember, setRemember] = useState(false);
  const [initialValues, setInitialValues] =
    useState<LoginValues>(INITIAL_VALUES);
  const [ready, setReady] = useState(false);

  const [fontsLoaded, fontError] = useFonts({
    Poppins_400Regular,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });

  // Load saved credentials once on mount
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(REMEMBER_KEY);
        if (raw) {
          const saved = JSON.parse(raw) as LoginValues;
          setInitialValues({
            email: saved.email ?? "",
            password: saved.password ?? "",
          });
          setRemember(true);
        }
      } catch {
        // ignore corrupted storage
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const persistCredentials = async (values: LoginValues) => {
    try {
      if (remember) {
        await AsyncStorage.setItem(REMEMBER_KEY, JSON.stringify(values));
      } else {
        await AsyncStorage.removeItem(REMEMBER_KEY);
      }
    } catch {
      // non-fatal
    }
  };

  const handleLogin = async (values: LoginValues) => {
    setError("");
    try {
      await signIn(values.email.trim(), values.password);
      await persistCredentials({
        email: values.email.trim(),
        password: values.password,
      });
    } catch (e) {
      setError(
        (e as { message?: string })?.message ??
          "Something went wrong. Please try again.",
      );
    }
  };

  const loading = (!fontsLoaded && !fontError) || !ready;

  return (
    <Layout
      scroll
      keyboardAvoiding
      refreshable={false}
      padded={false}
      loading={loading}
      skeletonTone="dark"
      statusBarStyle="light"
      className="bg-[#0D0A14]"
      contentClassName="justify-center px-6 py-8"
    >
      <View className="w-full max-w-[420px] self-center">
        <Text
          accessibilityRole="header"
          style={BOLD}
          className="mb-8 text-3xl text-white"
        >
          Sign in
        </Text>

        <Formik
          initialValues={initialValues}
          enableReinitialize
          validationSchema={loginSchema}
          onSubmit={handleLogin}
        >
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

              <RememberMeToggle
                value={remember}
                onToggle={() => setRemember((v) => !v)}
              />

              {error ? <ErrorBanner message={error} /> : null}

              <View className="mt-2">
                <AuthButton
                  label="Sign In"
                  loading={isSubmitting}
                  onPress={() => handleSubmit()}
                />
              </View>
            </>
          )}
        </Formik>
      </View>
    </Layout>
  );
}
