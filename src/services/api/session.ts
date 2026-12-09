/** Fields shared by every endpoint that returns agenda sessions. */
import { firstDefined, pick, pickOptional, text, type RawRecord } from "./parse";

export const VENUE_KEYS = ["venue", "location", "room"];

export const readSessionId = (raw: RawRecord): string =>
  pick(raw, ["id", "uid", "agenda_id"]);

/** Title may be text, an array, or a JSON-encoded array. */
export function readSessionTitle(raw: RawRecord): string {
  let value = firstDefined(raw, ["title", "name", "session_title"]);

  if (typeof value === "string" && value.trim().startsWith("[")) {
    try {
      value = JSON.parse(value);
    } catch {
      // keep the raw string
    }
  }

  return Array.isArray(value)
    ? value.map(text).filter(Boolean).join(" · ")
    : text(value).trim();
}

export const readSessionPlacement = (raw: RawRecord) => ({
  location: pickOptional(raw, VENUE_KEYS),
  type: pickOptional(raw, ["type", "category", "track"]),
});
