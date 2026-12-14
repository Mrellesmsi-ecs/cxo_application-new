/** Defensive readers for loosely shaped server responses. */
export type RawRecord = Record<string, unknown>;

export const isRecord = (value: unknown): value is RawRecord =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const asRecord = (value: unknown): RawRecord =>
  isRecord(value) ? value : {};

export const text = (value: unknown): string => {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) {
    // ["Title"] or [["Title"]]: use the first non-empty entry
    for (const item of value) {
      const s = text(item);
      if (s) return s;
    }
  }
  return "";
};
/** First non-empty text among several possible field names. */
export const pick = (raw: RawRecord, keys: readonly string[]): string => {
  const key = keys.find((k) => text(raw[k]));
  return key ? text(raw[key]) : "";
};

/** Same as `pick`, but returns undefined for optional DTO fields. */
export const pickOptional = (
  raw: RawRecord,
  keys: readonly string[],
): string | undefined => pick(raw, keys) || undefined;

/** First value that is neither null nor undefined. */
export const firstDefined = (
  raw: RawRecord,
  keys: readonly string[],
): unknown =>
  keys.map((k) => raw[k]).find((v) => v !== null && v !== undefined);

export const fullName = (raw: RawRecord): string =>
  [text(raw.first_name), text(raw.last_name)].filter(Boolean).join(" ");

export const personName = (raw: RawRecord): string =>
  pick(raw, ["name", "full_name"]) || fullName(raw);

/** Case-insensitive match of a server value against allowed options. */
export const matchOption = <T extends string>(
  options: readonly T[],
  value: unknown,
): T | undefined => {
  const needle = text(value).trim().toLowerCase();
  return options.find((option) => option.toLowerCase() === needle);
};

/** Accepts [..] or { <key>: [..] }. */
export function extractList(
  body: unknown,
  keys: readonly string[] = ["data"],
): unknown[] | null {
  if (Array.isArray(body)) return body;
  if (!isRecord(body)) return null;
  const key = keys.find((k) => Array.isArray(body[k]));
  return key ? (body[key] as unknown[]) : null;
}

export type Mapper<T> = (raw: RawRecord, index: number) => T | null;

/** Maps each row, dropping non-objects and rows the mapper rejects. */
export const mapRecords = <T>(list: unknown[], map: Mapper<T>): T[] =>
  list
    .map((raw, index) => (isRecord(raw) ? map(raw, index) : null))
    .filter((item): item is T => item !== null);
