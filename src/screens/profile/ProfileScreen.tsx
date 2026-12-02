import React, { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import QRCode from "react-native-qrcode-svg";
import Layout from "../../components/layout/Layout";
import FadeInView from "../../components/common/FadeInView";
import { useAuth } from "../../hooks/useAuth";
import { SESSIONS, formatStart } from "../../storage/Session";

import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Pressable,
  Text,
  View,
} from "react-native";
import { getEventPass } from "../../services/api";

const ACCENT = "#B974FF";
const DANGER = "#F87171";
const MEDIUM = { fontFamily: "Poppins_500Medium" };
const BOLD = { fontFamily: "Poppins_700Bold" };
// Must match STORAGE_KEY in HomeScreen
const STORAGE_KEY = "home.sessions.v1";
const VENUE = "Shangri-La Boracay";
// Sample only: replace with the attendee's real ticket code from your backend
const SAMPLE_QR = "SAMPLE-EVENT-PASS-0001";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

function getInitials(name?: string) {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (first + last).toUpperCase() || "?";
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View className="mt-6 px-4">
      <Text style={MEDIUM} className="mb-2 px-1 text-sm text-white/60">
        {title}
      </Text>
      <View className="overflow-hidden rounded-2xl border border-white/10 bg-[#1A1524]">
        {children}
      </View>
    </View>
  );
}

type RowProps = {
  icon: IconName;
  label: string;
  value?: string;
  onPress?: () => void;
  first?: boolean;
};

function Row({ icon, label, value, onPress, first }: RowProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      className={`min-h-[56px] flex-row items-center px-4 py-3 active:bg-white/5 ${
        first ? "" : "border-t border-white/10"
      }`}
    >
      <Ionicons name={icon} size={20} color={ACCENT} />
      <View className="mx-3 flex-1">
        <Text style={MEDIUM} className="text-sm text-white">
          {label}
        </Text>
        {value ? (
          <Text
            style={MEDIUM}
            numberOfLines={1}
            className="text-xs text-white/50"
          >
            {value}
          </Text>
        ) : null}
      </View>
      {onPress ? (
        <Ionicons name="chevron-forward" size={16} color="#6B7280" />
      ) : null}
    </Pressable>
  );
}

type ConfirmProps = {
  visible: boolean;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
};

function SignOutDialog({
  visible,
  busy,
  error,
  onCancel,
  onConfirm,
}: ConfirmProps) {
  const cancel = busy ? () => {} : onCancel;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={cancel}
    >
      <View className="flex-1 items-center justify-center px-8">
        <Pressable
          onPress={cancel}
          accessibilityLabel="Close"
          style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
          className="bg-black/70"
        />
        <View
          accessibilityViewIsModal
          className="w-full max-w-[360px] rounded-3xl border border-white/10 bg-[#1A1524] p-5"
        >
          <Text style={BOLD} className="text-lg text-white">
            Sign out?
          </Text>
          <Text style={MEDIUM} className="mt-1 text-sm leading-6 text-white/60">
            You'll need to sign in again. Your saved sessions stay on this
            phone.
          </Text>
          {error ? (
            <Text style={MEDIUM} className="mt-2 text-sm text-[#F87171]">
              {error}
            </Text>
          ) : null}

          <View className="mt-5 flex-row gap-3">
            <Pressable
              onPress={cancel}
              disabled={busy}
              accessibilityRole="button"
              className="h-12 flex-1 items-center justify-center rounded-full border border-white/15 active:opacity-70"
            >
              <Text style={BOLD} className="text-sm text-white">
                Cancel
              </Text>
            </Pressable>
            <Pressable
              onPress={onConfirm}
              disabled={busy}
              accessibilityRole="button"
              className="h-12 flex-1 items-center justify-center rounded-full bg-[#DC2626] active:opacity-70"
            >
              {busy ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={BOLD} className="text-sm text-white">
                  Sign Out
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const navigation = useNavigation<any>();
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pass, setPass] = useState<string | undefined>(user?.qrCode);
  const [passLoading, setPassLoading] = useState(false);
  const [passError, setPassError] = useState<string | null>(null);
  // Re-read saved sessions every time this tab is opened

  useEffect(() => {
    if (user?.qrCode) setPass(user.qrCode);
  }, [user?.qrCode]);

  // Use the QR from login whenever it's available
  const loadPass = useCallback(async () => {
    if (!user?.token || !user?.id) return;
    setPassLoading(true);
    setPassError(null);
    try {
      setPass(await getEventPass(user.token, user.id));
    } catch (e) {
      setPassError((e as Error).message);
    } finally {
      setPassLoading(false);
    }
  }, [user?.token, user?.id]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      AsyncStorage.getItem(STORAGE_KEY)
        .then((raw) => {
          if (active) setSavedIds(raw ? (JSON.parse(raw).saved ?? []) : []);
        })
        .catch((e) => console.warn("Could not load saved sessions", e));
      loadPass();
      return () => {
        active = false;
      };
    }, [loadPass]),
  );
  const saved = SESSIONS.filter((s) => savedIds.includes(s.id)).sort(
    (a, b) => Date.parse(a.start) - Date.parse(b.start),
  );

  const closeDialog = () => {
    setConfirming(false);
    setError(null);
  };

  const confirmSignOut = async () => {
    setBusy(true);
    setError(null);
    try {
      // On success this screen is replaced by the sign-in screen
      await signOut();
    } catch {
      setError("Couldn't sign out. Please try again.");
      setBusy(false);
    }
  };

  return (
    <Layout
      scroll
      edges={["top", "left", "right"]}
      padded={false}
      className="bg-[#0D0A14]"
      statusBarStyle="light"
      skeletonTone="dark"
      // Room for the floating tab bar
      contentClassName="pb-32"
    >
      <FadeInView>
        {/* Identity */}
        <View className="flex-row items-center px-5 pt-4">
          <View className="h-16 w-16 items-center justify-center rounded-full bg-[#3B1A6B]">
            <Text style={BOLD} className="text-xl text-[#B974FF]">
              {getInitials(user?.name)}
            </Text>
          </View>
          <View className="ml-4 flex-1">
            <Text style={BOLD} numberOfLines={2} className="text-xl text-white">
              {user?.name}
            </Text>
            {user?.role ? (
              <Text style={MEDIUM} className="text-sm capitalize text-white/60">
                {user.role}
              </Text>
            ) : null}
          </View>
        </View>

        <Section title="Event pass">
          <View className="items-center px-4 py-5">
            {user?.qrCode || user?.id ? (
              <View
                accessible
                accessibilityLabel="Your event pass QR code"
                className="rounded-2xl bg-white p-4"
              >
                {user?.qrCode ? (
                  <Image
                    source={{ uri: user.qrCode }}
                    style={{ width: 180, height: 180 }}
                    resizeMode="contain"
                  />
                ) : (
                  <QRCode
                    value={user!.id}
                    size={180}
                    color="#000000"
                    backgroundColor="#FFFFFF"
                  />
                )}
              </View>
            ) : (
              <View className="h-[212px] w-[212px] items-center justify-center rounded-2xl bg-white/5">
                <Text style={MEDIUM} className="text-sm text-white/50">
                  Pass unavailable
                </Text>
              </View>
            )}
            <Text style={BOLD} className="mt-3 text-sm text-white">
              {user?.name}
            </Text>
            <Text style={MEDIUM} className="text-xs text-white/50">
              Show this at check-in
            </Text>
          </View>
        </Section>
        <Section title="Account">
          <Row
            first
            icon="mail-outline"
            label="Email"
            value={user?.email ?? "Not provided"}
          />
        </Section>

        <Section title={`My schedule (${saved.length})`}>
          {saved.length === 0 ? (
            <Row
              first
              icon="heart-outline"
              label="No saved sessions"
              value="Browse sessions on Home"
              onPress={() => navigation.navigate("Home")}
            />
          ) : (
            saved.map((session, index) => (
              <Row
                key={session.id}
                first={index === 0}
                icon="calendar-outline"
                label={session.title}
                value={`${formatStart(session)} · ${session.place}`}
                onPress={() => navigation.navigate("Home")}
              />
            ))
          )}
        </Section>

        <Section title="Event">
          <Row first icon="time-outline" label="October 20-23, 2027" />
          <Row
            icon="location-outline"
            label={VENUE}
            value="Open in maps"
            onPress={() =>
              Linking.openURL(
                `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(VENUE)}`,
              ).catch((e) => console.warn("Could not open maps", e))
            }
          />
        </Section>

        <View className="mt-8 px-4">
          <Pressable
            onPress={() => setConfirming(true)}
            accessibilityRole="button"
            className="h-12 flex-row items-center justify-center rounded-2xl border border-white/10 bg-[#1A1524] active:opacity-70"
          >
            <Ionicons name="log-out-outline" size={20} color={DANGER} />
            <Text style={BOLD} className="ml-2 text-sm text-[#F87171]">
              Sign Out
            </Text>
          </Pressable>
        </View>
      </FadeInView>

      <SignOutDialog
        visible={confirming}
        busy={busy}
        error={error}
        onCancel={closeDialog}
        onConfirm={confirmSignOut}
      />
    </Layout>
  );
}
