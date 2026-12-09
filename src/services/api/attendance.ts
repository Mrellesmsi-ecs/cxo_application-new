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

export type AttendanceRecord = {
  id: string;
  title: string;
  venue?: string;
  date: string;
  timeIn?: string;
  timeOut?: string;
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

function mapAttendance(raw: RawRecord, index: number): AttendanceRecord | null {
  // The session can be under `agenda`, `session`, or flattened.
  const session = [raw.agenda, raw.session].find(isRecord) ?? raw;

  const title = readSessionTitle(session);
  if (!title) return null;

  const timeIn = clockLabel(firstDefined(raw, ["time_in", "timeIn", "timein"]));
  const timeOut = clockLabel(
    firstDefined(raw, ["time_out", "timeOut", "timeout"]),
  );
  const status = firstDefined(raw, ["status", "attendance_status", "state"]);

  return {
    id: pick(raw, ["id", "attendance_id", "uid"]) || `attendance-${index}`,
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
  const owner = pick(raw, ["user_id", "user_uid", "uid"]);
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
export const getAttendanceSummary = (
  eventId: string | number,
  userId: string | number,
  token: string,
): Promise<AttendanceSummary> =>
  request(couldntLoad("your attendance"), async () => {
    const path = endpoint("attendances", "attendance", eventId, "user", userId);
    const data = await getData(path, token);
    if (!isRecord(data)) throw new ApiError("Unexpected attendance response.");

    const rows = extractList(data, ["attendances", "data"]) ?? [];
    console.log("ATTENDANCE raw rows:", rows); 
    console.log("ATTENDANCE userId:", userId);  
    const records = mapRecords(rows.filter(belongsTo(userId)), mapAttendance);
console.log("ATTENDANCE mapped:", records.length, "of", rows.length);
    return {
      entries: Number(data.entries) || records.length,
      ...summarizeCounts(data.status_counts, records),
      records,
    };
  });
