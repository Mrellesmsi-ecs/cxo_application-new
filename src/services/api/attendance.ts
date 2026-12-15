import { endpoint, getData, http, request, withAuth } from "./client";
import { ApiError, couldntLoad, serverMessage } from "./errors";
import {
  extractList,
  firstDefined,
  isRecord,
  mapRecords,
  matchOption,
  pick,
  pickOptional,
  type RawRecord,
} from "./parse";
import { readSessionTitle, VENUE_KEYS } from "./session";
import { clockLabel, parseLocalTime } from "./time";

const STATUSES = ["attended", "partial", "missed", "absent"] as const;

export type AttendanceKind = "time-in" | "time-out";
export type AttendanceStatus = (typeof STATUSES)[number];
type RawAttendance = {
  id?: string;
  agenda_id?: string;
  time_in?: string | null;
  time_out?: string | null;
  status?: string;
  agenda?: RawRecord | null;
  created_at?: string;
};
export type AttendanceRecord = {
  id: string;
  title: string;
  venue?: string;
  date: string;
  timeIn?: string;
  timeOut?: string;
  agendaId?: string;
  brand?: string;
  status?: AttendanceStatus;
};

export type AttendanceSummary = {
  entries: number;
  attended: number;
  partial: number;
  missed: number;
  records: AttendanceRecord[];
};

const BRAND_KEYS = ["brand", "brand_name", "company"];

const deriveStatus = (timeIn?: string, timeOut?: string): AttendanceStatus => {
  if (!timeIn) return "missed";
  return timeOut ? "attended" : "partial";
};

const toClock = (value: unknown) => {
  if (
    typeof value === "string" &&
    /^\d{1,2}:\d{2}\s?[AP]M$/i.test(value.trim())
  ) {
    return value.trim();
  }
  return clockLabel(value as Parameters<typeof clockLabel>[0]);
};

function mapAttendance(raw: RawRecord, index: number): AttendanceRecord | null {
  // The session can be under `agenda`, `session`, or flattened.
  const session = [raw.agenda, raw.session].find(isRecord) ?? raw;

  const title = readSessionTitle(session);
  if (!title) return null;

  const timeIn = toClock(firstDefined(raw, ["time_in", "timeIn", "timein"]));
  const timeOut = toClock(
    firstDefined(raw, ["time_out", "timeOut", "timeout"]),
  );
  const status = firstDefined(raw, ["status", "attendance_status", "state"]);

  return {
    id: pick(raw, ["id", "attendance_id", "uid"]) || `attendance-${index}`,
    agendaId: pick(raw, ["agenda_id"]) || undefined,
    title,
    venue: pickOptional(session, VENUE_KEYS),
    date: parseLocalTime(pick(session, ["start_time", "start"]))?.date ?? "",
    timeIn,
    timeOut,
    brand:
      pick(raw, [...BRAND_KEYS, "organizer"]) ||
      pickOptional(session, BRAND_KEYS),
    status: matchOption(STATUSES, status) ?? deriveStatus(timeIn, timeOut),
  };
}

/** Rows without a user field are trusted to the endpoint's scope. */
const belongsTo = (userId: string | number) => (raw: unknown) => {
  if (!isRecord(raw)) return false;
  const owner = pick(raw, ["user_id", "user_uid"]);
  return !owner || owner === String(userId);
};

/** Server counts win; otherwise they are derived from the records. */
function summarizeCounts(serverCounts: unknown, records: AttendanceRecord[]) {
  const countOf = (...statuses: AttendanceStatus[]) =>
    records.filter((r) => r.status && statuses.includes(r.status)).length;

  if (isRecord(serverCounts)) {
    return {
      attended: Number(serverCounts.attended) || 0,
      partial: Number(serverCounts.partial) || 0,
      missed: Number(serverCounts.missed) || 0,
    };
  }

  return {
    attended: countOf("attended"),
    partial: countOf("partial"),
    missed: countOf("missed", "absent"),
  };
}

/** POST /api/attendances/time-in or /time-out. Resolves with the server message. */
export const submitAttendance = (
  kind: AttendanceKind,
  code: string,
  token: string,
): Promise<string> => {
  const action = kind === "time-in" ? "time in" : "time out";

  return request(
    (status) => `Couldn't ${action} (${status}).`,
    async () => {
      const { data } = await http.post(
        endpoint("attendances", kind),
        { code: code.trim() },
        withAuth(token),
      );
      return serverMessage(data) || "Done.";
    },
  );
};

/** GET /api/attendances/attendance/{eventId}/user/{userId} */
// src/services/api.ts
// src/services/api.ts

/** GET /api/attendances — logged-in user's attendance rows */
export async function getAttendanceSummary(
  eventId: string | number,
  userId: string | number,
  token: string,
): Promise<AttendanceSummary> {
  const { data } = await http.get(
    endpoint("attendances", "attendance", eventId, "user", userId),
    withAuth(token),
  );

  // AttendanceResource::collection → a bare array. Older shape → { attendances: [...] }
  const list = extractList(data, ["attendances", "data"]);
  if (!list) throw new ApiError("Unexpected attendance response.");

  const rows = list.filter(isRecord) as RawRecord[];

  const records: AttendanceRecord[] = rows
    .map(mapAttendance)
    .filter((r): r is AttendanceRecord => r !== null);

  console.log(`ATTENDANCE mapped: ${records.length} of ${rows.length}`);

  // Counts from the server's summary if it sent one; otherwise derive from records.
  const serverCounts = isRecord(data)
    ? firstDefined(data, ["status_counts"])
    : undefined;
  const { attended, partial, missed } = summarizeCounts(serverCounts, records);

  return {
    entries: records.length, // or a real entries count if you add one
    attended,
    partial,
    missed,
    records,
  };
}
