import { emptyIfNotFound, endpoint, fetchList } from "./client";
import { isRecord, personName, pick, text, type RawRecord } from "./parse";
import {
  readSessionId,
  readSessionPlacement,
  readSessionTitle,
} from "./session";
import { formatTime, groupByDay, minutesOfDay, parseLocalTime } from "./time";

/* ---------------------------------- types ---------------------------------- */

export type SpeakerProfile = {
  name: string;
  designation?: string;
  company?: string;
  bio?: string;
  photoUri?: string;
};

export type AgendaItemDto = {
  id: string;
  day: number;
  date: string;
  title: string;
  description?: string;
  startLabel: string;
  endLabel?: string;
  startMinutes: number;
  location?: string;
  type?: string;
  speakers: string[];
  speakerProfiles?: SpeakerProfile[];
};

/* --------------------------------- config ---------------------------------- */

const SPEAKER_KEYS = [
  "speakers",
  "speaker",
  "speaker_names",
  "speaker_name",
  "presenters",
  "session_speakers",
];

const DESCRIPTION_KEYS = [
  "topic_overview",
  "description",
  "overview",
  "abstract",
  "summary",
  "details",
];

// Disk used by the /photo/{disk}/{filename} route for speaker photos.
// "public" is a guess. Change it to your real disk name.
const SPEAKER_PHOTO_DISK = "public";

/* --------------------------- tolerant field lookup -------------------------- */

/** "Topic Overview", "topicOverview" and "topic_overview" all become "topicoverview". */
const normKey = (key: string) => key.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Flattens strings and arrays of strings into one trimmed string. */
const toText = (v: unknown): string => {
  if (typeof v === "string") return v.trim();
  if (Array.isArray(v)) return v.map(toText).filter(Boolean).join("\n\n");
  return "";
};

/**
 * True when the value holds something real. Recursive, so `[""]` is empty but
 * `[[{ first_name: "Joel" }]]` (nested speaker objects) is not.
 */
const hasValue = (v: unknown): boolean => {
  if (typeof v === "string") return v.trim() !== "";
  if (Array.isArray(v)) return v.some(hasValue);
  return v != null;
};

/**
 * Returns the first non-empty value for any of `keys`, ignoring key casing and
 * punctuation. Looks at the top level first, then inside nested objects.
 */
function findValue(raw: RawRecord, keys: string[], depth = 2): unknown {
  const entries = Object.entries(raw);

  for (const key of keys) {
    const wanted = normKey(key);
    for (const [k, v] of entries) {
      if (normKey(k) === wanted && hasValue(v)) return v;
    }
  }

  if (depth > 0) {
    for (const [, v] of entries) {
      if (isRecord(v)) {
        const found = findValue(v, keys, depth - 1);
        if (hasValue(found)) return found;
      }
    }
  }
  return undefined;
}

/* ------------------------------- description ------------------------------- */

const stripHtml = (value: string) =>
  value
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();

const readDescription = (raw: RawRecord): string | undefined => {
  const value = toText(findValue(raw, DESCRIPTION_KEYS));
  return value ? stripHtml(value) || undefined : undefined;
};

/* -------------------------------- speakers --------------------------------- */

const photoUri = (file: unknown): string | undefined => {
  const name = text(file).trim();
  if (!name) return undefined;
  return /^https?:\/\//i.test(name)
    ? name
    : endpoint("photo", SPEAKER_PHOTO_DISK, name);
};

/** Flattens strings, objects, nested arrays and `{ data: [...] }` wrappers. */
const flattenSpeakers = (value: unknown): unknown[] => {
  if (Array.isArray(value)) return value.flatMap(flattenSpeakers);
  if (typeof value === "string") return value.split(/[,;]/);
  if (isRecord(value)) {
    if (Array.isArray(value.data)) return flattenSpeakers(value.data);
    return [value];
  }
  return value ? [value] : [];
};

const speakerName = (entry: unknown): string => {
  if (isRecord(entry)) {
    const joined = [entry.first_name, entry.last_name]
      .filter((p): p is string => typeof p === "string" && p.trim() !== "")
      .join(" ");
    return (
      joined ||
      personName(entry) ||
      text(entry.name) ||
      text(entry.full_name)
    ).trim();
  }
  return text(entry).trim();
};

const toProfile = (entry: unknown): SpeakerProfile | null => {
  const name = speakerName(entry);
  if (!name) return null;
  if (!isRecord(entry)) return { name };
  return {
    name,
    designation: text(entry.designation).trim() || undefined,
    company: text(entry.company).trim() || undefined,
    bio: text(entry.bio).trim() || undefined,
    photoUri: photoUri(entry.profile_photo),
  };
};

/** De-duplicated by name. */
const readSpeakerProfiles = (raw: RawRecord): SpeakerProfile[] => {
  const seen = new Map<string, SpeakerProfile>();
  for (const entry of flattenSpeakers(findValue(raw, SPEAKER_KEYS))) {
    const profile = toProfile(entry);
    const key = profile?.name.toLowerCase();
    if (profile && key && !seen.has(key)) seen.set(key, profile);
  }
  return [...seen.values()];
};

/* --------------------------------- mapping --------------------------------- */

function mapAgenda(raw: RawRecord, index: number): AgendaItemDto | null {
  const title = readSessionTitle(raw);
  if (!title) return null;

  const profiles = readSpeakerProfiles(raw);
  const start = parseLocalTime(pick(raw, ["start_time", "start"]));
  const end = parseLocalTime(pick(raw, ["end_time", "end"]));

  return {
    id: readSessionId(raw) || `${title}-${index}`,
    day: 0,
    date: start?.date ?? "",
    title,
    description: readDescription(raw),
    startLabel: start ? formatTime(start) : "TBA",
    endLabel: end ? formatTime(end) : undefined,
    startMinutes: minutesOfDay(start),
    ...readSessionPlacement(raw),
    speakers: profiles.map((p) => p.name),
    speakerProfiles: profiles,
  };
}

export const getAgendas = (
  eventId: string | number,
  token?: string,
): Promise<AgendaItemDto[]> =>
  emptyIfNotFound(
    fetchList({
      path: endpoint("agendas", eventId),
      token,
      keys: ["data", "agendas"],
      map: mapAgenda,
      label: "the agenda",
    }).then(groupByDay),
  );
