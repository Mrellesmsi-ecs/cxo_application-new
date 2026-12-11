import { EVENT_ID } from "../../constants/theme";
import {
  emptyIfNotFound,
  endpoint,
  getData,
  http,
  request,
  withAuth,
} from "./client";
import { couldntLoad } from "./errors";
import {
  asRecord,
  isRecord,
  mapRecords,
  pick,
  text,
  type RawRecord,
} from "./parse";
import {
  readSessionId,
  readSessionPlacement,
  readSessionTitle,
} from "./session";
import { formatTime, groupByDay, minutesOfDay, parseLocalTime } from "./time";

export type AgendaBuilderItem = {
  id: string;
  title: string;
  date: string;
  startLabel: string;
  endLabel?: string;
  startMinutes: number;
  location?: string;
  type?: string;
  day: number;
};

function mapBuilderItem(raw: RawRecord, index: number): AgendaBuilderItem {
  const start = parseLocalTime(pick(raw, ["date", "start_time"]));
  const end = parseLocalTime(pick(raw, ["end_time"]));

  return {
    id: readSessionId(raw) || `session-${index}`,
    title: readSessionTitle(raw) || `Session ${index + 1}`,
    date: start?.date ?? "",
    // Pre-formatted values such as "2:00 PM" are used as they are.
    startLabel: text(raw.start_time) || (start ? formatTime(start) : "TBA"),
    endLabel: text(raw.end_time) || (end ? formatTime(end) : undefined),
    startMinutes: minutesOfDay(start),
    ...readSessionPlacement(raw),
    day: 0,
  };
}

/** The backend groups sessions by day -> room -> time; flatten every level. */
const flattenSessions = (node: RawRecord): unknown[] =>
  Object.values(node).flatMap((value) => {
    if (Array.isArray(value)) return value;
    return isRecord(value) ? flattenSessions(value) : [];
  });

/** GET /api/agenda-builder/{eventId} */

export const getAgendaBuilderItems = (
  eventId = EVENT_ID,
  token?: string,
): Promise<AgendaBuilderItem[]> =>
  emptyIfNotFound(
    request(couldntLoad("the agenda"), async () => {
      // 1. You MUST fetch the data first!
      const data = await getData(
        endpoint("agenda-builder", eventId),
        token,
        45_000,
      );

      // 2. Safely parse it
      const rootData = asRecord(data);

      const sessions = flattenSessions(
        rootData.agendas ? asRecord(rootData.agendas) : rootData,
      );

      return groupByDay(mapRecords(sessions, mapBuilderItem));
    }),
  );

export const getSelectedAgendas = (
  eventId = EVENT_ID,
  token?: string,
): Promise<string[]> =>
  request(couldntLoad("your saved agenda"), async () => {
    // Add the trailing slash here -> selected-agendas/
    const path = endpoint("agenda-builder", eventId, "selected-agendas");
    const selected = asRecord(await getData(path, token)).selected_agendas;
    return Array.isArray(selected) ? selected.map(String) : [];
  });

const isValidId = (id: string) => !!id && id !== "null" && id !== "undefined";

/** POST /api/agenda-builder */
export const saveSelectedAgendas = (
  eventId = EVENT_ID,
  agendaIds: string[],
  token: string,
): Promise<void> =>
  request(couldntLoad("your agenda"), async () => {
    await http.post(
      "/agenda-builder", // ← hardcoded, no trailing slash — fine
      {
        event_id: String(eventId),
        agenda_ids: agendaIds.filter(isValidId).map(Number),
      },
      withAuth(token),
    );
  });
