import axios from "axios";
import type { User } from "../types";
import type { ImageSourcePropType } from "react-native";

/**
 * API CONFIGURATION
 * .env: EXPO_PUBLIC_API_URL=http://10.105.36.21:8001
 */
export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL || "http://10.105.36.21:8001"
).replace(/\/+$/, "");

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

const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: TIMEOUT_MS,
  headers: { Accept: "application/json", "Content-Type": "application/json" },
});

// Global error logging (one place, so individual calls don't need their own logs)
http.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isAxiosError(error)) {
      console.warn(
        `[API] ${(error.config?.method ?? "GET").toUpperCase()} ${error.config?.url} ->`,
        error.response?.status ?? "NETWORK ERROR",
      );
    }
    return Promise.reject(error);
  },
);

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
    if (!list) throw new ApiError(`Unexpected ${label} response.`);
    return list.map(map).filter((item): item is T => item !== null);
  } catch (error) {
    throw toApiError(error, couldnt(label));
  }
}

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
  if (!isRecord(body.credentials)) {
    throw new ApiError(
      serverMessage(body) || "Login credentials were not returned.",
    );
  }

  const credentials = body.credentials;
  const user = isRecord(credentials.user) ? credentials.user : {};
  const id = text(credentials.id);
  const token = text(body.token);

  if (!id || !token) {
    throw new ApiError(
      "The server did not return a valid user ID or authentication token.",
    );
  }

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

/** POST /api/login/passcode */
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

/** POST /api/qr  (backend reads `string`, returns a PNG) */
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

/** GET /api/speakers/{eventId} */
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

/** Supports [..], { data|brands|sponsors|results: [..] }, nested, or grouped by tier */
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

/** GET /api/brands[/{event}[/{type}]] */
export async function getBrands(
  eventId?: string | number,
  type?: string,
  token?: string,
): Promise<BrandDto[]> {
  const path = ["/brands", eventId, type]
    .filter((part) => part !== undefined && part !== null && part !== "")
    .map((part, i) => (i === 0 ? part : encodeURIComponent(String(part))))
    .join("/");

  try {
    const { data } = await http.get(path, auth(token));
    if (isRecord(data) && data.success === false) {
      throw new ApiError(serverMessage(data) || "Unable to load sponsors.");
    }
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
  day: number; // 1-based
  date: string; // YYYY-MM-DD
  title: string;
  description?: string;
  startLabel: string; // "9:30 AM"
  endLabel?: string;
  startMinutes: number; // for sorting
  location?: string;
  type?: string;
  speakers: string[];
};

// Event is in Boracay (UTC+8). Used only if the backend sends UTC timestamps ("...Z")
const EVENT_UTC_OFFSET_HOURS = 8;

type LocalTime = { date: string; h: number; min: number };

// "2027-10-20 09:30:00" -> as is. "2027-10-20T01:30:00.000000Z" -> shifted to event time.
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

// title is json_encode'd by the backend: array, JSON string, or plain string
function parseTitle(value: unknown): string {
  let v: unknown = value;
  if (typeof v === "string" && v.trim().startsWith("[")) {
    try {
      v = JSON.parse(v);
    } catch {
      /* keep the raw string */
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

  return {
    id: pick(raw, ["id", "uid", "agenda_id"]) || `${title}-${index}`,
    day: 0, // filled in by assignDays
    date: start?.date ?? "",
    title,
    description:
      pick(raw, ["topic_overview", "description", "details"]) || undefined,
    startLabel: start ? formatTime(start) : "TBA",
    endLabel: end ? formatTime(end) : undefined,
    startMinutes: start ? start.h * 60 + start.min : 0,
    location: pick(raw, ["venue", "location", "room"]) || undefined,
    type: pick(raw, ["type", "category", "track"]) || undefined,
    speakers: [], // backend only sends speaker_ids
  };
}

// No day number in the data: Day 1 = earliest date
function assignDays(items: AgendaItemDto[]): AgendaItemDto[] {
  const dates = [...new Set(items.map((i) => i.date).filter(Boolean))].sort();
  return items.map((i) => ({ ...i, day: dates.indexOf(i.date) + 1 || 1 }));
}

/** GET /api/agendas/{eventId}  (all days; /all is today only) */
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
    // Backend answers 404 "Agenda not found" when the event has none: treat as empty
    if (error instanceof ApiError && error.status === 404) return [];
    throw error;
  }
}
