import { endpoint, getData, request } from "./client";
import { couldntLoad } from "./errors";
import {
  asRecord,
  extractList,
  fullName,
  isRecord,
  mapRecords,
  pick,
  pickOptional,
  text,
  type RawRecord,
} from "./parse";

export type BoothVisitStatus = "visited" | "not-visited";

export type BoothAttendanceRecord = {
  id: string;
  brandName: string;
  boothName?: string;
  scannedAt?: string; // formatted time — undefined if not visited
  date?: string; // YYYY-MM-DD  — undefined if not visited
  pmName?: string;
  status: BoothVisitStatus;
};

function readScanTime(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return { scannedAt: value, date: "" };
  return {
    scannedAt: parsed.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    }),
    date: parsed.toISOString().slice(0, 10),
  };
}

function mapVisit(raw: RawRecord, index: number): BoothAttendanceRecord {
  const brand = asRecord(
    [raw.brand, asRecord(raw.agenda).brand].find(isRecord),
  );
  const manager = asRecord([raw.user_pm, raw.pm].find(isRecord));

  return {
    id: text(raw.id) || `visit-${index}`,
    brandName: text(brand.name) || text(raw.brand_name) || "Exhibitor",
    boothName: pickOptional(raw, ["booth_name", "location"]),
    ...readScanTime(pick(raw, ["scanned_at", "created_at"])),
    pmName: fullName(manager) || undefined,
    status: "visited",
  };
}

/** One row per booth that was visited — keeps the old export name working. */
export const getBoothAttendances = (
  eventId: string | number,
  userId: string | number,
  token: string,
): Promise<BoothAttendanceRecord[]> =>
  request(couldntLoad("your exhibit visits"), async () => {
    const path = endpoint("booth-attendance", eventId, "users", userId);
    const data = await getData(path, token);
    const rows =
      extractList(data, ["boothAttendances", "attendances", "data"]) ?? [];
    return mapRecords(rows, mapVisit);
  });

/**
 * Full passport table: every booth in the event, marked visited / not-visited.
 * Visits are merged in by brand+booth name. If the event only exposes visited
 * booths, this degrades gracefully to "all visited".
 */
export const getBoothPassport = (
  eventId: string | number,
  userId: string | number,
  token: string,
): Promise<BoothAttendanceRecord[]> =>
  request(couldntLoad("your exhibit passport"), async () => {
    const [visits, booths] = await Promise.all([
      getBoothAttendances(eventId, userId, token),
      // Adjust this path to whatever your backend exposes for the event's booth list.
      getData(endpoint("booths", eventId), token).catch(() => null),
    ]);

    const boothRows = extractList(booths, ["booths", "data", "brands"]) ?? [];

    const byKey = new Map<string, BoothAttendanceRecord>();
    const keyOf = (brand: string, booth?: string) =>
      `${brand.trim().toLowerCase()}::${(booth ?? "").trim().toLowerCase()}`;

    // Seed with every booth, defaulting to not-visited
    for (let i = 0; i < boothRows.length; i++) {
      const raw = boothRows[i];
      if (!isRecord(raw)) continue;
      const brand = asRecord(raw.brand);
      const brandName =
        text(brand.name) ||
        text(raw.brand_name) ||
        text(raw.name) ||
        "Exhibitor";
      const boothName = pickOptional(raw, ["booth_name", "location"]);
      byKey.set(keyOf(brandName, boothName), {
        id: pick(raw, ["id"]) || `booth-${i}`,
        brandName,
        boothName,
        status: "not-visited",
      });
    }

    // Overlay visits
    for (const v of visits) {
      const k = keyOf(v.brandName, v.boothName);
      const existing = byKey.get(k);
      byKey.set(k, { ...(existing ?? v), ...v, status: "visited" });
    }

    return [...byKey.values()].sort((a, b) => {
      if (a.status !== b.status) return a.status === "visited" ? -1 : 1;
      return a.brandName.localeCompare(b.brandName);
    });
  });
