import { endpoint, getDataShared, request } from "./client";
import { ApiError, couldntLoad } from "./errors";
import {
  asRecord,
  extractList,
  isRecord,
  mapRecords,
  pick,
  text,
  type RawRecord,
} from "./parse";

export type BoothVisitStatus = "visited" | "not-visited";

export type BoothAttendanceRecord = {
  id: string;
  brandName: string;
  boothName?: string;
  scannedAt?: string; // e.g. "2:17 PM", only when visited
  date?: string; // YYYY-MM-DD, only when visited
  status: BoothVisitStatus;
};

/** One booth the user was scanned at (first scan only). */
export type BoothVisit = {
  id: string; // stable per booth, safe to use as a "seen" key
  booth: string; // e.g. "Asus Business Booth #1"
  scannedAt?: string;
  date?: string;
};

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

const squash = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");

/** "September 22, 2026 2:17 PM" -> { scannedAt: "2:17 PM", date: "2026-09-22" } */
function readScan(value: string) {
  const match = value.match(
    /^([A-Za-z]+) (\d{1,2}), (\d{4}) (\d{1,2}:\d{2} [AP]M)$/i,
  );
  if (!match) return { scannedAt: value || undefined, date: undefined };

  const [, monthName, day, year, time] = match;
  const month = String(MONTHS.indexOf(monthName.toLowerCase()) + 1).padStart(
    2,
    "0",
  );
  return { scannedAt: time, date: `${year}-${month}-${day.padStart(2, "0")}` };
}

/** A response we can't read is an error, not an empty list. */
async function getRows(
  path: string,
  token: string,
  keys: readonly string[],
): Promise<unknown[]> {
  const data = await getDataShared(path, token);
  const rows =
    extractList(data, keys) ??
    (isRecord(data) && Array.isArray(data.data) ? data.data : null);

  if (!rows) {
    // TEMPORARY: remove once the booth list loads
    console.log(
      "BOOTH bad response:",
      path,
      JSON.stringify(data).slice(0, 800),
    );
    throw new ApiError("Unexpected booth response.");
  }
  return rows;
}

function mapBooth(raw: RawRecord, index: number): BoothAttendanceRecord {
  const root = asRecord(raw.root);
  return {
    id: `booth-${pick(raw, ["id", "brand_id"]) || index}`,
    brandName:
      text(raw.name) || text(raw.brand_name) || text(root.name) || "Exhibitor",
    status: "not-visited",
  };
}

function mapVisit(raw: RawRecord, index: number): BoothVisit {
  const booth = text(raw.pm);
  return {
    id: squash(booth) || `scan-${index}`,
    booth,
    ...readScan(pick(raw, ["scanned_at"])),
  };
}

/** The booths this user was scanned at, one entry per booth (first scan wins). */
export const getBoothVisits = (
  eventId: string | number,
  userId: string | number,
  token: string,
): Promise<BoothVisit[]> =>
  request(couldntLoad("your exhibit visits"), async () => {
    const path = endpoint("booth-attendance", eventId, "users", userId);
    const rows = await getRows(path, token, ["data"]);

    const unique = new Map<string, BoothVisit>();
    for (const visit of mapRecords(rows, mapVisit)) {
      if (!unique.has(visit.id)) unique.set(visit.id, visit);
    }
    return [...unique.values()];
  });

/**
 * Visits only carry the booth's PM name ("Asus Business Booth #1"), so a booth
 * counts as visited when that name contains the brand name. The longest brand
 * name wins ("Asus ROG" before "Asus"). Visits with no match are kept as their
 * own entries so nothing a user scanned is hidden.
 */
function mergeVisits(booths: BoothAttendanceRecord[], visits: BoothVisit[]) {
  const merged = [...booths];
  const byLength = [...merged].sort(
    (a, b) => squash(b.brandName).length - squash(a.brandName).length,
  );

  for (const visit of visits) {
    const name = squash(visit.booth);
    const match = byLength.find((b) => {
      const key = squash(b.brandName);
      return key.length >= 3 && name.includes(key);
    });

    if (!match) {
      merged.push({
        id: `visit-${visit.id}`,
        brandName: visit.booth || "Exhibitor",
        scannedAt: visit.scannedAt,
        date: visit.date,
        status: "visited",
      });
      continue;
    }

    // Keep the first scan of each booth
    if (match.status === "not-visited") {
      Object.assign(match, {
        status: "visited",
        boothName: visit.booth,
        scannedAt: visit.scannedAt,
        date: visit.date,
      });
    }
  }

  const seen = new Set<string>();
  return merged.filter((b) => !seen.has(b.id) && !!seen.add(b.id));
}

/** Every exhibitor booth, marked visited or not visited. */
export const getBoothPassport = (
  eventId: string | number,
  userId: string | number,
  token: string,
): Promise<BoothAttendanceRecord[]> =>
  request(couldntLoad("your exhibit passport"), async () => {
    const [brandRows, visits] = await Promise.all([
      getRows(endpoint("brands", eventId, "exhibitor"), token, [
        "data",
        "brands",
      ]),
      getBoothVisits(eventId, userId, token),
    ]);

    return mergeVisits(mapRecords(brandRows, mapBooth), visits).sort((a, b) =>
      a.brandName.localeCompare(b.brandName),
    );
  });

/** Kept so older imports keep working: only the booths that were visited. */
export const getBoothAttendances = async (
  eventId: string | number,
  userId: string | number,
  token: string,
): Promise<BoothAttendanceRecord[]> =>
  (await getBoothPassport(eventId, userId, token)).filter(
    (booth) => booth.status === "visited",
  );
