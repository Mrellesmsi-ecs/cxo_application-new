/** Fields shared by every endpoint that returns agenda sessions. */
import { pick, pickOptional, type RawRecord } from "./parse";

export const VENUE_KEYS = ["venue", "location", "room"];
const TITLE_KEYS = ["title", "session_title", "name", "topic", "agenda_title"];

export const readSessionId = (raw: RawRecord): string =>
  pick(raw, ["id", "uid", "agenda_id"]);

export const readSessionPlacement = (raw: RawRecord) => ({
  location: pickOptional(raw, VENUE_KEYS),
  type: pickOptional(raw, ["type", "category", "track"]),
});

/**
 * Title may be:
 *  - a plain string: "Beyond The Model"
 *  - an array of strings: ["Beyond The Model"]
 *  - a nested array: [["Beyond The Model"]]
 *  - a locale map: { en: "…", fil: "…" }
 *  - a locale array: [{ locale: "en", value: "…" }]
 * Returns "" when nothing usable is found.
 */
export function readSessionTitle(session: RawRecord): string {
  for (const key of TITLE_KEYS) {
    const title = coerceTitle(pick(session, [key]));
    if (title) return title;
  }
  return "";
}

/* ------------------------------ internals --------------------------------- */

function coerceTitle(value: unknown): string {
  if (value == null) return "";

  if (Array.isArray(value)) {
    for (const item of value) {
      const s = coerceTitle(item);
      if (s) return s;
    }
    return "";
  }

  if (typeof value === "object") {
    const rec = value as Record<string, unknown>;

    // Locale record: { locale: "en", value: "…" }
    const direct = firstString(rec.value, rec.title, rec.text, rec.label);
    if (direct) return direct;

    // Locale map: { en: "…", fil: "…" }
    if (typeof rec.en === "string" && rec.en.trim()) return rec.en.trim();
    return firstString(...Object.values(rec));
  }

  return typeof value === "string" ? value.trim() : String(value).trim();
}

function firstString(...vals: unknown[]): string {
  for (const v of vals) {
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return "";
}
