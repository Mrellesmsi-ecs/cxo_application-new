import type { ImageSourcePropType } from "react-native";
import { endpoint, fetchList } from "./client";
import { API_URL } from "./config";
import { personName, pick, pickOptional, type RawRecord } from "./parse";

export type SpeakerDto = {
  id: string | number;
  name: string;
  title?: string;
  bio?: string;
  image: ImageSourcePropType;
};

function resolvePhoto(path: string): string {
  if (/^(https?:|data:)/i.test(path)) return path;
  const clean = path.replace(/^\/+/, "").replace(/^storage\//, "");
  return `${API_URL}/storage/${clean}`;
}

function mapSpeaker(raw: RawRecord, index: number): SpeakerDto | null {
  const name = personName(raw);
  if (!name) return null;

  const role = pick(raw, ["title", "designation", "position"]);
  const company = pick(raw, ["company", "organization"]);
  const photo = pick(raw, ["photo", "image", "profile_photo", "avatar"]);

  return {
    id: pick(raw, ["id", "uid"]) || `${name}-${index}`,
    name,
    title: [role, company].filter(Boolean).join(", ") || undefined,
    bio: pickOptional(raw, ["bio", "description", "about"]),
    image: photo
      ? { uri: resolvePhoto(photo) }
      : require("../../assets/speaker-placeholder.jpg"),
  };
}

export const getSpeakers = (eventId: string | number, token?: string) =>
  fetchList({
    path: endpoint("speakers", eventId),
    token,
    keys: ["data", "speakers"],
    map: mapSpeaker,
    label: "speakers",
  });
