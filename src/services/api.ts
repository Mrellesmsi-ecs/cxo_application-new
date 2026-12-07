import axios from "axios";
import type { User } from "../types";
import type { ImageSourcePropType } from "react-native";
import { EVENT_ID } from "../constants/theme";

/**
 * API CONFIGURATION
 * .env: EXPO_PUBLIC_API_URL=http://10.105.36.21:8001
 */

export const API_URL = process.env.EXPO_PUBLIC_API_URL.replace(/\/+$/, "");

const API_BASE_URL = `${API_URL}/api`;
const TIMEOUT_MS = 15000;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const text = (value: unknown): string =>
  typeof value === "string" || typeof value === "number" ? String(value) : "";

/** First non-empty string among several possible field names */
const pick = (raw: Record<string, unknown>, keys: string[]): string => {
  for (const key of keys) {
    const value = text(raw[key]);
    if (value) return value;
  }
  return "";
};

/** Speaker names from whichever field the API uses: a list of names, a list of objects, or comma-separated text */
function readSpeakerNames(raw: Record<string, unknown>): string[] {
  const value =
    raw.speakers ??
    raw.speaker ??
    raw.speaker_names ??
    raw.speaker_name ??
    raw.presenters ??
    raw.session_speakers;
  const list = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/[,;]/)
      : value
        ? [value]
        : [];

  return list
    .map((entry) =>
      isRecord(entry)
        ? pick(entry, ["name", "full_name"]) ||
          [text(entry.first_name), text(entry.last_name)]
            .filter(Boolean)
            .join(" ")
        : text(entry),
    )
    .map((name) => name.trim())
    .filter(Boolean);
}

const serverMessage = (body: unknown): string | undefined =>
  isRecord(body) && typeof body.message === "string" ? body.message : undefined;

const auth = (token?: string) =>
  token ? { headers: { Authorization: `Bearer ${token}` } } : undefined;

/** Message for a failed status, e.g. couldnt("speakers") */
const couldnt = (label: string) => (status: number) =>
  `Couldn't load ${label} (${status}).`;

/** The one place that turns any thrown value into an ApiError */
function toApiError(
  error: unknown,
  fallback: (status: number) => string,
): ApiError {
  if (error instanceof ApiError) return error;
  if (axios.isAxiosError(error)) {
    if (error.response) {
      return new ApiError(
        serverMessage(error.response.data) || fallback(error.response.status),
        error.response.status,
      );
    }
    if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
      return new ApiError("The request timed out. Please try again.");
    }
  }
  return new ApiError("Can't reach the server. Check your network connection.");
}

/** Accepts [..], { data: [..] }, or { <key>: [..] } */
function extractList(
  body: unknown,
  keys: string[] = ["data"],
): unknown[] | null {
  if (Array.isArray(body)) return body;
  if (!isRecord(body)) return null;
  for (const key of keys) {
    if (Array.isArray(body[key])) return body[key] as unknown[];
  }
  return null;
}

/** GET a list, map it, drop invalid rows */
async function fetchList<T>(
  path: string,
  token: string | undefined,
  keys: string[],
  map: (raw: unknown, index: number) => T | null,
  label: string,
): Promise<T[]> {
  try {
    const { data } = await http.get(path, auth(token));
    const list = extractList(data, keys);

    if (!list) {
      debug("fetchList:shape", { label, path, triedKeys: keys });
      throw new ApiError(`Unexpected ${label} response.`);
    }

    const mapped = list.map(map).filter((item): item is T => item !== null);

    if (mapped.length < list.length) {
      debug("fetchList:dropped", {
        label,
        dropped: list.length - mapped.length,
        total: list.length,
      });
    }

    return mapped;
  } catch (error) {
    throw toApiError(error, couldnt(label));
  }
}

/* ------------------------------------------------------------------ */
/* Debug logging                                                       */
/* ------------------------------------------------------------------ */

const DEBUG = process.env.EXPO_PUBLIC_API_DEBUG !== "false";

const debug = (scope: string, payload?: unknown) => {
  if (!DEBUG) return;
  // eslint-disable-next-line no-console
  console.log(`%c[api:${scope}]`, "color:#8B5CF6;font-weight:bold", payload);
};

const redact = (value: unknown): unknown => {
  if (!isRecord(value)) return value;
  const out: Record<string, unknown> = { ...value };
  for (const key of ["passcode", "password", "token", "authorization"]) {
    if (key in out) out[key] = "***";
  }
  return out;
};

const log = {
  req: (
    method: string | undefined,
    url: string | undefined,
    body?: unknown,
    token?: string,
  ) =>
    DEBUG &&
    console.log(
      `%c→ ${(method ?? "GET").toUpperCase()} ${url}`,
      "color:#8B5CF6;font-weight:bold",
      {
        body: body ? redact(body) : undefined,
        auth: token ? `Bearer …${token.slice(-6)}` : undefined,
      },
    ),
  res: (method: string | undefined, url: string | undefined, status: number) =>
    DEBUG &&
    console.log(
      `%c← ${status} ${(method ?? "GET").toUpperCase()} ${url}`,
      status >= 400
        ? "color:#EF4444;font-weight:bold"
        : "color:#22C55E;font-weight:bold",
    ),
  err: (method: string | undefined, url: string | undefined, error: unknown) =>
    DEBUG &&
    console.warn(
      `%c✕ ${(method ?? "GET").toUpperCase()} ${url}`,
      "color:#EF4444;font-weight:bold",
      error,
    ),
};

/* ------------------------------------------------------------------ */
/* Axios client                                                        */
/* ------------------------------------------------------------------ */

const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: TIMEOUT_MS,
  headers: { Accept: "application/json", "Content-Type": "application/json" },
});

http.interceptors.request.use((config) => {
  log.req(
    config.method,
    config.url,
    config.data,
    (config.headers?.Authorization as string | undefined)?.replace(
      /^Bearer\s+/,
      "",
    ),
  );
  return config;
});

http.interceptors.response.use(
  (response) => {
    log.res(response.config.method, response.config.url, response.status);
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    // If it's a Network Error (and we haven't already retried it), retry once
    if (
      axios.isAxiosError(error) &&
      !error.response && // No response means it's a network/timeout issue
      originalRequest &&
      !originalRequest._retry
      /* process.env.NODE_ENV !== "test" */
    ) {
      originalRequest._retry = true;

      // Wait 800ms to let the Laravel server breathe
      await new Promise((resolve) => setTimeout(resolve, 800));

      console.warn(`[API Retry] Retrying ${originalRequest.url}...`);
      return http(originalRequest);
    }

    // If it still fails, log it and reject
    if (axios.isAxiosError(error)) {
      log.err(error.config?.method, error.config?.url, {
        status: error.response?.status ?? "NETWORK ERROR",
        message: error.message,
        server: error.response?.data,
        sent: error.config?.data,
      });
    } else {
      console.warn("[API] Non-axios error:", error);
    }

    return Promise.reject(error);
  },
);
/* ------------------------------------------------------------------ */
/* Login                                                               */
/* ------------------------------------------------------------------ */

const loginStatusMessage = (status: number): string => {
  if (status === 401 || status === 403) return "Incorrect email or passcode.";
  if (status === 422) return "Please check your email and passcode.";
  if (status === 429) return "Too many attempts. Please wait and try again.";
  if (status >= 500)
    return "The server is having trouble. Please try again later.";
  return "Unable to sign in. Please check your details.";
};

function parseUser(body: unknown, email: string): User {
  if (!isRecord(body)) throw new ApiError("Invalid server response.");
  if (body.success === false)
    throw new ApiError(serverMessage(body) || "Login failed.");
  if (!isRecord(body.credentials))
    throw new ApiError(
      serverMessage(body) || "Login credentials were not returned.",
    );

  const credentials = body.credentials;
  const user = isRecord(credentials.user) ? credentials.user : {};
  const id = text(credentials.id);
  const token = text(body.token);

  if (!id || !token)
    throw new ApiError(
      "The server did not return a valid user ID or authentication token.",
    );

  const fullName = [text(user.first_name), text(user.last_name)]
    .filter(Boolean)
    .join(" ");

  return {
    id,
    name: fullName || text(user.nickname) || email,
    email: text(user.email) || email,
    role: text(credentials.user_role),
    token,
    qrCode: text(body.qr_code) || undefined,
  };
}

export async function loginRequest(
  email: string,
  passcode: string,
): Promise<User> {
  try {
    const normalizedEmail = email.trim().toLowerCase();
    const { data } = await http.post("/login/passcode", {
      email: normalizedEmail,
      passcode,
    });
    return parseUser(data, normalizedEmail);
  } catch (error) {
    throw toApiError(error, loginStatusMessage);
  }
}

/* ------------------------------------------------------------------ */
/* Event pass (QR)                                                     */
/* ------------------------------------------------------------------ */

function bytesToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x2000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export async function getEventPass(
  token: string,
  value: string,
): Promise<string> {
  try {
    const response = await http.post(
      "/qr",
      { string: value },
      { ...auth(token), responseType: "arraybuffer" },
    );
    return `data:image/png;base64,${bytesToBase64(response.data)}`;
  } catch (error) {
    throw toApiError(error, couldnt("your event pass"));
  }
}

/* ------------------------------------------------------------------ */
/* Speakers                                                            */
/* ------------------------------------------------------------------ */

export type SpeakerDto = {
  id: string | number;
  name: string;
  title?: string;
  bio?: string;
  image: ImageSourcePropType;
};

function resolvePhoto(path: string): string {
  if (/^(https?:|data:)/i.test(path)) return path;
  const clean = path.replace(/^\/+/, "").replace(/^storage\//, "");
  return `${API_URL}/storage/${clean}`;
}

function mapSpeaker(raw: unknown, index: number): SpeakerDto | null {
  if (!isRecord(raw)) return null;
  const name =
    pick(raw, ["name", "full_name"]) ||
    [text(raw.first_name), text(raw.last_name)].filter(Boolean).join(" ");
  if (!name) return null;

  const role = pick(raw, ["title", "designation", "position"]);
  const company = pick(raw, ["company", "organization"]);
  const photo = pick(raw, ["photo", "image", "profile_photo", "avatar"]);

  return {
    id: pick(raw, ["id", "uid"]) || `${name}-${index}`,
    name,
    title: [role, company].filter(Boolean).join(", ") || undefined,
    bio: pick(raw, ["bio", "description", "about"]) || undefined,
    image: photo
      ? { uri: resolvePhoto(photo) }
      : require("../assets/speaker-placeholder.jpg"),
  };
}

export const getSpeakers = (eventId: string | number, token?: string) =>
  fetchList(
    `/speakers/${encodeURIComponent(String(eventId))}`,
    token,
    ["data", "speakers"],
    mapSpeaker,
    "speakers",
  );

/* ------------------------------------------------------------------ */
/* Brands / sponsors                                                   */
/* ------------------------------------------------------------------ */

export type SponsorTier =
  | "Platinum"
  | "Gold"
  | "Silver"
  | "Bronze"
  | "Exhibitor";

export type BrandDto = {
  id: string;
  name: string;
  tier: SponsorTier;
  logo?: ImageSourcePropType;
};

const TIERS: SponsorTier[] = [
  "Platinum",
  "Gold",
  "Silver",
  "Bronze",
  "Exhibitor",
];

const normalizeSponsorTier = (value: unknown): SponsorTier =>
  TIERS.find((t) => t.toLowerCase() === text(value).trim().toLowerCase()) ??
  "Exhibitor";

function mapBrand(raw: unknown, index: number): BrandDto | null {
  if (!isRecord(raw)) return null;
  const name = text(raw.name);
  if (!name) return null;

  const tier = normalizeSponsorTier(
    pick(raw, [
      "package_type",
      "sponsorship_level",
      "sponsor_level",
      "sponsorship_type",
      "sponsor_type",
      "tier",
      "category",
    ]),
  );
  const id = pick(raw, ["brand_id", "id", "uid"]) || name;
  const logo = text(raw.logo);

  return {
    id: `${id}-${index}`,
    name,
    tier,
    logo: logo ? { uri: logo } : undefined,
  };
}

function extractBrands(body: unknown): unknown[] {
  const direct = extractList(body, ["data", "brands", "sponsors", "results"]);
  if (direct) return direct;
  if (!isRecord(body)) return [];

  for (const key of ["data", "brands", "sponsors", "results"]) {
    if (isRecord(body[key])) {
      const nested = extractBrands(body[key]);
      if (nested.length > 0) return nested;
    }
  }

  return TIERS.flatMap((tier) => {
    const items = body[tier.toLowerCase()];
    return Array.isArray(items)
      ? items.map((i) => (isRecord(i) ? { ...i, sponsorship_level: tier } : i))
      : [];
  });
}

export async function getBrands(
  eventId: string | number = EVENT_ID, // <-- default here
  type?: string,
  tier?: SponsorTier,
  token?: string,
): Promise<BrandDto[]> {
  const path = ["/brands", eventId, type]
    .filter((part) => part !== undefined && part !== null && part !== "")
    .map((part, i) => (i === 0 ? part : encodeURIComponent(String(part))))
    .join("/");
  const url = tier ? `${path}?tier=${encodeURIComponent(tier)}` : path;
  try {
    const { data } = await http.get(path, auth(token));
    if (isRecord(data) && data.success === false)
      throw new ApiError(serverMessage(data) || "Unable to load sponsors.");
    return extractBrands(data)
      .map(mapBrand)
      .filter((brand): brand is BrandDto => brand !== null);
  } catch (error) {
    throw toApiError(error, couldnt("sponsors"));
  }
}

/* ------------------------------------------------------------------ */
/* Agenda                                                              */
/* ------------------------------------------------------------------ */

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

const EVENT_UTC_OFFSET_HOURS = 8;
type LocalTime = { date: string; h: number; min: number };

function localTime(value: string): LocalTime | null {
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
  if (!m) return null;
  const [y, mo, d, h, min] = m.slice(1).map(Number);
  if (/(Z|[+-]00:?00)$/.test(value)) {
    const shifted = new Date(
      Date.UTC(y, mo - 1, d, h, min) + EVENT_UTC_OFFSET_HOURS * 3_600_000,
    );
    return {
      date: shifted.toISOString().slice(0, 10),
      h: shifted.getUTCHours(),
      min: shifted.getUTCMinutes(),
    };
  }
  return { date: `${m[1]}-${m[2]}-${m[3]}`, h, min };
}

const formatTime = ({ h, min }: LocalTime) =>
  `${h % 12 || 12}:${String(min).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;

function parseTitle(value: unknown): string {
  let v: unknown = value;
  if (typeof v === "string" && v.trim().startsWith("[")) {
    try {
      v = JSON.parse(v);
    } catch {
      /* keep raw */
    }
  }
  if (Array.isArray(v)) return v.map(text).filter(Boolean).join(" · ");
  return text(v).trim();
}

function mapAgenda(raw: unknown, index: number): AgendaItemDto | null {
  if (!isRecord(raw)) return null;
  const title = parseTitle(raw.title ?? raw.name ?? raw.session_title);
  if (!title) return null;

  const start = localTime(pick(raw, ["start_time", "start"]));
  const end = localTime(pick(raw, ["end_time", "end"]));

  // Shows the fields the server really sends for the first session (turn off with EXPO_PUBLIC_API_DEBUG=false)
  if (index === 0) debug("agenda:sample", raw);

  return {
    id: pick(raw, ["id", "uid", "agenda_id"]) || `${title}-${index}`,
    day: 0,
    date: start?.date ?? "",
    title,
    description:
      pick(raw, [
        "topic_overview",
        "description",
        "overview",
        "abstract",
        "summary",
        "details",
      ]) || undefined,
    startLabel: start ? formatTime(start) : "TBA",
    endLabel: end ? formatTime(end) : undefined,
    startMinutes: start ? start.h * 60 + start.min : 0,
    location: pick(raw, ["venue", "location", "room"]) || undefined,
    type: pick(raw, ["type", "category", "track"]) || undefined,
    speakers: readSpeakerNames(raw),
  };
}

function assignDays(items: AgendaItemDto[]): AgendaItemDto[] {
  const dates = [...new Set(items.map((i) => i.date).filter(Boolean))].sort();
  return items.map((i) => ({ ...i, day: dates.indexOf(i.date) + 1 || 1 }));
}

export async function getAgendas(
  eventId: string | number,
  token?: string,
): Promise<AgendaItemDto[]> {
  try {
    const items = await fetchList(
      `/agendas/${encodeURIComponent(String(eventId))}`,
      token,
      ["data", "agendas"],
      mapAgenda,
      "the agenda",
    );
    return assignDays(items).sort(
      (a, b) => a.day - b.day || a.startMinutes - b.startMinutes,
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return [];
    throw error;
  }
}

/* ------------------------------------------------------------------ */
/* Agenda Builder                                                      */
/* ------------------------------------------------------------------ */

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

function mapBuilderItem(raw: unknown, index: number): AgendaBuilderItem | null {
  if (!isRecord(raw)) return null;

  const title =
    parseTitle(raw.title ?? raw.name ?? raw.session_title) ||
    `Session ${index + 1}`;

  // Use the raw date/time string to parse
  const start = localTime(pick(raw, ["date", "start_time"]));
  const end = localTime(pick(raw, ["end_time"]));

  return {
    // Backend has 'id', fallback to index just in case
    id: pick(raw, ["id", "uid", "agenda_id"]) || `session-${index}`,
    title,
    date: start?.date ?? "",
    // If the time string is already formatted (like "2:00 PM"), just use it
    startLabel: text(raw.start_time) || (start ? formatTime(start) : "TBA"),
    endLabel: text(raw.end_time) || (end ? formatTime(end) : undefined),
    startMinutes: start ? start.h * 60 + start.min : 0,
    location: pick(raw, ["venue", "location", "room"]) || undefined,
    type: pick(raw, ["type", "category", "track"]) || undefined,
    day: 0,
  };
}
/** GET /api/agenda-builder/{eventId} */
export async function getAgendaBuilderItems(
  eventId = EVENT_ID,
  token?: string,
): Promise<AgendaBuilderItem[]> {
  try {
    const { data } = await http.get(
      `/agenda-builder/${encodeURIComponent(String(eventId))}`,
      auth(token),
    );

    let rawList: unknown[] = [];

    // The backend returns a deeply nested object grouped by day -> room -> time
    if (isRecord(data) && isRecord(data.agendas)) {
      const extractAgendas = (obj: any) => {
        Object.values(obj).forEach((val) => {
          if (Array.isArray(val)) {
            // If it's an array of sessions, push them to our list
            rawList.push(...val);
          } else if (isRecord(val)) {
            // If it's another object (like a room), recurse into it
            extractAgendas(val);
          }
        });
      };
      extractAgendas(data.agendas);
    }

    // Map raw items to our strict DTO
    const mapped = rawList
      .map(mapBuilderItem)
      .filter((item): item is AgendaBuilderItem => item !== null);

    // Assign day numbers based on unique sorted dates
    const dates = [
      ...new Set(mapped.map((i) => i.date).filter(Boolean)),
    ].sort();

    return mapped
      .map((i) => ({ ...i, day: dates.indexOf(i.date) + 1 || 1 }))
      .sort((a, b) => a.day - b.day || a.startMinutes - b.startMinutes);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return [];
    throw toApiError(error, couldnt("the agenda"));
  }
}

export async function getSelectedAgendas(
  eventId = EVENT_ID,
  token?: string,
): Promise<string[]> {
  try {
    const { data } = await http.get(
      `/agenda-builder/${encodeURIComponent(String(eventId))}/selected-agendas`,
      auth(token),
    );
    const list =
      isRecord(data) && Array.isArray(data.selected_agendas)
        ? data.selected_agendas
        : [];
    return list.map((id) => String(id));
  } catch (error) {
    throw toApiError(error, couldnt("your saved agenda"));
  }
}
/** POST /api/agenda-builder */
export async function saveSelectedAgendas(
  eventId = EVENT_ID,
  agendaIds: string[],
  token: string,
): Promise<void> {
  try {
    // 1. Filter out any null, undefined, or empty strings
    // 2. Convert the remaining IDs to numbers
    const cleanIds = agendaIds
      .filter((id) => id && id !== "null" && id !== "undefined")
      .map(Number);

    await http.post(
      "/agenda-builder",
      {
        // The backend requires event_id to be passed
        event_id: String(eventId),
        agenda_ids: cleanIds,
      },
      auth(token),
    );
  } catch (error) {
    throw toApiError(error, couldnt("your agenda"));
  }
}

/* ------------------------------------------------------------------ */
/* Attendance                                                          */
/* (http, auth, toApiError, couldnt, isRecord, text, pick, parseTitle, */
/* localTime, formatTime, extractList, serverMessage), so it needs no  */
/* new imports.                                                        */
/* ------------------------------------------------------------------ */

export type AttendanceKind = "time-in" | "time-out";
export type AttendanceStatus = "attended" | "partial" | "missed" | "absent";
// src/services/api.ts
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

const STATUS_VALUES: AttendanceStatus[] = [
  "attended",
  "partial",
  "missed",
  "absent",
];

const normalizeStatus = (value: unknown): AttendanceStatus | undefined => {
  const v = text(value).trim().toLowerCase();
  return (STATUS_VALUES as string[]).includes(v)
    ? (v as AttendanceStatus)
    : undefined;
};

const count = (value: unknown): number => Number(value) || 0;

/** "2026-12-07 14:05:00" -> "2:05 PM" */
const clock = (value: unknown): string | undefined => {
  const time = localTime(text(value));
  return time ? formatTime(time) : undefined;
};

function mapAttendance(raw: unknown, index: number): AttendanceRecord | null {
  if (!isRecord(raw)) return null;

  // Session can be under `agenda`, `session`, or flattened
  const agenda = isRecord(raw.agenda)
    ? raw.agenda
    : isRecord(raw.session)
      ? raw.session
      : raw;

  const title = parseTitle(agenda.title ?? agenda.name ?? agenda.session_title);
  if (!title) return null;

  const rawId = pick(raw, ["id", "attendance_id", "uid"]);
  const id = rawId ? String(rawId) : `attendance-${index}`;

  // Brand lives in several possible fields depending on backend version
  const brand =
    pick(raw, ["brand", "brand_name", "company", "organizer"]) ||
    pick(agenda, ["brand", "brand_name", "company"]);

  // Status can be raw.status, raw.attendance_status, or derived from times
  let status = normalizeStatus(
    raw.status ?? raw.attendance_status ?? raw.state,
  );

  const timeIn = clock(raw.time_in ?? raw.timeIn ?? raw.timein);
  const timeOut = clock(raw.time_out ?? raw.timeOut ?? raw.timeout);

  // Derive status if backend doesn't provide one
  if (!status) {
    if (timeIn && timeOut) status = "attended";
    else if (timeIn) status = "partial";
    else status = "missed";
  }

  return {
    id,
    title,
    venue: pick(agenda, ["venue", "location", "room"]) || undefined,
    date: localTime(pick(agenda, ["start_time", "start"]))?.date ?? "",
    timeIn,
    timeOut,
    brand: brand || undefined,
    status,
  };
}

/**
 * POST /api/attendances/time-in  or  /time-out
 * Resolves with the server's message. Every refusal ("already checked in",
 * "agenda not found", ...) throws an ApiError that carries that message.
 */
export async function submitAttendance(
  kind: AttendanceKind,
  code: string,
  token: string,
): Promise<string> {
  try {
    const { data } = await http.post(
      `/attendances/${kind}`,
      { code: code.trim() },
      auth(token),
    );
    return serverMessage(data) || "Done.";
  } catch (error) {
    throw toApiError(
      error,
      (status) =>
        `Couldn't ${kind === "time-in" ? "time in" : "time out"} (${status}).`,
    );
  }
}

/** GET /api/attendances/attendance/{eventId}/user/{userId} */
export async function getAttendanceSummary(
  eventId: string | number,
  userId: string | number,
  token: string,
): Promise<AttendanceSummary> {
  try {
    const { data } = await http.get(
      `/attendances/attendance/${encodeURIComponent(String(eventId))}/user/${encodeURIComponent(String(userId))}`,
      auth(token),
    );

    if (!isRecord(data)) throw new ApiError("Unexpected attendance response.");

    const rawList = extractList(data, ["attendances", "data"]) ?? [];

    // Defensive: only keep rows that belong to this user if the backend leaks
    const records = rawList
      .filter((raw) => {
        if (!isRecord(raw)) return false;
        const rowUserId = pick(raw, ["user_id", "user_uid", "uid"]);
        // If no user field is present, trust the endpoint scope
        return !rowUserId || String(rowUserId) === String(userId);
      })
      .map(mapAttendance)
      .filter((r): r is AttendanceRecord => r !== null);

    // Use server counts when present; otherwise derive from records
    const counts = isRecord(data.status_counts) ? data.status_counts : null;
    const derived = records.reduce(
      (acc, r) => {
        if (r.status === "attended") acc.attended += 1;
        else if (r.status === "partial") acc.partial += 1;
        else if (r.status === "missed" || r.status === "absent")
          acc.missed += 1;
        return acc;
      },
      { attended: 0, partial: 0, missed: 0 },
    );

    return {
      entries: count(data.entries) || records.length,
      attended: counts ? count(counts.attended) : derived.attended,
      partial: counts ? count(counts.partial) : derived.partial,
      missed: counts ? count(counts.missed) : derived.missed,
      records,
    };
  } catch (error) {
    throw toApiError(error, couldnt("your attendance"));
  }
}
