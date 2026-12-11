import React from "react";
import { Image, Linking, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Images } from "../../assets/images";
import { SESSIONS, formatStart } from "../../storage/Session";
import { PageName, IconName } from "../../constants/navigation";

const ACCENT = "#B974FF";
const MEDIUM = { fontFamily: "Poppins_500Medium" };
const BOLD = { fontFamily: "Poppins_700Bold" };

const SPONSORS = [
  { name: "Sample Sponsor A", tier: "Platinum" },
  { name: "Sample Sponsor B", tier: "Gold" },
];
const VENUE = "Shangri-La Boracay";

type CardProps = {
  icon?: IconName;
  image?: React.ComponentProps<typeof Image>["source"];
  title: string;
  subtitle: string;
  meta?: string;
  highlight?: boolean;
  onPress?: () => void;
};

function Card({
  icon,
  image,
  title,
  subtitle,
  meta,
  highlight,
  onPress,
}: CardProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      className={`flex-row items-center rounded-2xl border p-3 active:opacity-70 ${
        highlight
          ? "border-[#B974FF] bg-[#241640]"
          : "border-white/10 bg-[#1A1524]"
      }`}
    >
      {image ? (
        <Image
          source={image}
          style={{ width: 48, height: 48, borderRadius: 24 }}
        />
      ) : (
        <View className="h-12 w-12 items-center justify-center rounded-xl bg-[#3B1A6B]">
          <Ionicons name={icon ?? "ellipse"} size={22} color={ACCENT} />
        </View>
      )}
      <View className="ml-3 flex-1">
        <Text style={BOLD} className="text-sm text-white">
          {title}
        </Text>
        <Text style={MEDIUM} className="text-xs text-white/60">
          {subtitle}
        </Text>
        {meta && (
          <Text style={MEDIUM} className="mt-1 text-xs text-[#B974FF]">
            {meta}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

export function PageContent({
  page,
}: {
  page: Exclude<PageName, "Notifications">;
}) {
  switch (page) {
    // AGENDA: one card per session from the SESSIONS list in storage.
    // The meta line combines the formatted start time and the room/place.
    case "Agenda":
      return (
        <>
          {SESSIONS.map((s) => (
            <Card
              key={s.id}
              icon={s.icon}
              title={s.title}
              subtitle={s.subtitle}
              meta={`${formatStart(s)} · ${s.place}`}
            />
          ))}
        </>
      );

    // SPEAKERS: one card per entry in the Images map, where the key is the
    // speaker's name and the value is their photo. The subtitle is a static
    // "Speaker" label until real speaker data (role, company) is available.
    case "Speakers":
      return (
        <>
          {Object.entries(Images).map(([name, image]) => (
            <Card key={name} image={image} title={name} subtitle="Speaker" />
          ))}
        </>
      );

    // SPONSORS: one card per sponsor from the SPONSORS placeholder list,
    // with a ribbon icon and the sponsor's tier in the subtitle
    // (e.g. "Platinum sponsor"). Replace the sample data with real sponsors.
    case "Sponsors":
      return (
        <>
          {SPONSORS.map((s) => (
            <Card
              key={s.name}
              icon="ribbon-outline"
              title={s.name}
              subtitle={`${s.tier} sponsor`}
            />
          ))}
        </>
      );

    // VENUE: a single tappable card showing the venue name and event dates.
    // Tapping opens Google Maps with a search for the venue name;
    // encodeURIComponent keeps spaces and special characters URL-safe, and
    // .catch logs a warning if the device can't open the link.
    case "Venue":
      return (
        <Card
          icon="location-outline"
          title={VENUE}
          subtitle="October 20-23, 2027"
          meta="Open in maps"
          onPress={() =>
            Linking.openURL(
              `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(VENUE)}`,
            ).catch(console.warn)
          }
        />
      );

    case "Attendance":
      return (
        <Card
          icon="checkbox-outline"
          title="My Attendance"
          subtitle="Scan your QR code to time in or out."
        />
      );
    case "Agenda Builder":
      return (
        <Card
          icon="construct-outline"
          title="Build Your Agenda"
          subtitle="Pick the sessions you want to attend."
        />
      );
    case "Exhibit Booth":
      return (
        <Card
          icon="storefront-outline"
          title="Exhibit Booth"
          subtitle="Scan booths to collect points."
        />
      );
    default:
      return null;
  }
}
