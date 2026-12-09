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

export type BoothAttendanceRecord = {
  id: string;
  brandName: string;
  boothName?: string;
  scannedAt: string; // formatted time
  date: string; // YYYY-MM-DD
  pmName?: string;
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

function mapBoothVisit(raw: RawRecord, index: number): BoothAttendanceRecord {
  const brand = asRecord(
    [raw.brand, asRecord(raw.agenda).brand].find(isRecord),
  );
  const manager = asRecord([raw.user_pm, raw.pm].find(isRecord));

  return {
    id: text(raw.id) || `booth-${index}`,
    brandName: text(brand.name) || text(raw.brand_name) || "Exhibitor",
    boothName: pickOptional(raw, ["booth_name", "location"]),
    ...readScanTime(pick(raw, ["scanned_at", "created_at"])),
    pmName: fullName(manager) || undefined,
  };
}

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
    return mapRecords(rows, mapBoothVisit);
  });
