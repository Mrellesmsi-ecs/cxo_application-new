import React from "react";
import { View } from "react-native";
import SpeakersSlider, { Speaker } from "../../components/ui/SpeakersSlider";
import { Images } from "../../assets/images";

// Optional: add details by filename (without .png)
const DETAILS: Record<string, { title?: string; bio?: string }> = {
  // "David Abat": { title: "Role, Company", bio: "Biography here." },
};

// One speaker per image
const speakers: Speaker[] = Object.entries(Images).map(([name, image]) => ({
  id: name,
  name,
  image,
  ...DETAILS[name],
}));

export default function Speakers() {
  return (
    <View className="px-4">
      <SpeakersSlider speakers={speakers} />
    </View>
  );
}