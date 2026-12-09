import { emptyIfNotFound, endpoint, fetchList } from "./client";
import { logger } from "./logger";
import {
  firstDefined,
  isRecord,
  personName,
  pick,
  pickOptional,
  text,
  type RawRecord,
} from "./parse";
import {
  readSessionId,
  readSessionPlacement,
  readSessionTitle,
} from "./session";
import { formatTime, groupByDay, minutesOfDay, parseLocalTime } from "./time";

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
};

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

const toSpeakerList = (value: unknown): unknown[] => {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") return value.split(/[,;]/);
  return value ? [value] : [];
};

/** Accepts a list of names, a list of objects, or comma-separated text. */
const readSpeakerNames = (raw: RawRecord): string[] =>
  toSpeakerList(firstDefined(raw, SPEAKER_KEYS))
    .map((entry) => (isRecord(entry) ? personName(entry) : text(entry)).trim())
    .filter(Boolean);

function mapAgenda(raw: RawRecord, index: number): AgendaItemDto | null {
  const title = readSessionTitle(raw);
  if (!title) return null;

  // Shows the fields the server really sends.
  if (index === 0) logger.info("agenda sample", raw);

  const start = parseLocalTime(pick(raw, ["start_time", "start"]));
  const end = parseLocalTime(pick(raw, ["end_time", "end"]));

  return {
    id: readSessionId(raw) || `${title}-${index}`,
    day: 0,
    date: start?.date ?? "",
    title,
    description: pickOptional(raw, DESCRIPTION_KEYS),
    startLabel: start ? formatTime(start) : "TBA",
    endLabel: end ? formatTime(end) : undefined,
    startMinutes: minutesOfDay(start),
    ...readSessionPlacement(raw),
    speakers: readSpeakerNames(raw),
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
