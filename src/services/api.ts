import axios, { AxiosError } from "axios";
import type { User } from "../types";

import type { ImageSourcePropType } from "react-native";

export type SpeakerDto = {
  id: string | number;
  name: string;
  title?: string;
  bio?: string;
  image: ImageSourcePropType;
};

// Override per environment in .env: EXPO_PUBLIC_API_URL=https://api.example.com
export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ?? "http://10.105.36.21:8001";
const API_BASE_URL = `${API_URL.replace(/\/+$/, "")}/api`;
const PASSCODE_LOGIN_PATH = "/login/passcode";
const TIMEOUT_MS = 15_000;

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
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const text = (value: unknown): string =>
  typeof value === "string" || typeof value === "number" ? String(value) : "";

function serverMessage(body: unknown): string | undefined {
  return isRecord(body) && typeof body.message === "string"
    ? body.message
    : undefined;
}

function statusMessage(status: number): string {
  if (status === 401 || status === 403) return "Incorrect email or passcode.";
  if (status === 429) return "Too many attempts. Please wait and try again.";
  if (status >= 500)
    return "The server is having trouble. Please try again later.";
  return "Unable to sign in. Please check your details.";
}

// Response shape: { token, message, credentials: { id, user_role, user: {...}, ... } }
function parseUser(body: unknown, email: string): User {
  if (isRecord(body) && body.success !== false && isRecord(body.credentials)) {
    const cred = body.credentials;
    const u = isRecord(cred.user) ? cred.user : {};
    const id = text(cred.id);

    if (id) {
      const fullName = [text(u.first_name), text(u.last_name)]
        .filter(Boolean)
        .join(" ");
      return {
        id,
        name: fullName || text(u.nickname) || email,
        email: text(u.email) || email,
        role: text(cred.user_role),
        token: text(body.token),
        qrCode: text(body.qr_code),
      };
    }
  }
  throw new ApiError("Unexpected response from the server.");
}

export async function loginRequest(
  email: string,
  passcode: string,
): Promise<User> {
  try {
    const { data } = await http.post(PASSCODE_LOGIN_PATH, { email, passcode });
    return parseUser(data, email);
  } catch (error) {
    if (error instanceof ApiError) throw error;

    if (axios.isAxiosError(error)) {
      const err = error as AxiosError;

      // Server replied with a non-2xx status
      if (err.response) {
        throw new ApiError(
          serverMessage(err.response.data) ??
            statusMessage(err.response.status),
          err.response.status,
        );
      }
      // No response: timeout
      if (err.code === "ECONNABORTED" || err.code === "ETIMEDOUT") {
        throw new ApiError("The request timed out. Please try again.");
      }
    }
    // No response: network/VPN issue
    throw new ApiError(
      "Can't reach the server. Check your network or VPN connection.",
    );
  }
}

// Converts raw PNG bytes to a base64 string (btoa is available in Hermes / Expo SDK 58)
function bytesToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

// POST /api/qr expects { string: "<text to encode>" } and returns a PNG image
export async function getEventPass(
  token: string,
  value: string,
): Promise<string> {
  try {
    const res = await http.post(
      "/qr",
      { string: value },
      {
        headers: { Authorization: `Bearer ${token}` },
        responseType: "arraybuffer",
      },
    );
    return `data:image/png;base64,${bytesToBase64(res.data)}`;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      if (error.response) {
        throw new ApiError(
          `Couldn't load your event pass (${error.response.status}).`,
          error.response.status,
        );
      }
      if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
        throw new ApiError("The request timed out. Please try again.");
      }
    }
    throw new ApiError(
      "Can't reach the server. Check your network or VPN connection.",
    );
  }
}/* 

// Photos may come back as a full URL or a storage path
function resolvePhoto(path: string): string {
  if (/^(https?:|data:)/i.test(path)) return path;
  const clean = path.replace(/^\/+/, "").replace(/^storage\//, "");
  return `${API_URL}/storage/${clean}`;
}
function mapSpeaker(raw: unknown, index: number): SpeakerDto | null {
  if (!isRecord(raw)) return null;

  const name =
    text(raw.name) ||
    text(raw.full_name) ||
    [text(raw.first_name), text(raw.last_name)].filter(Boolean).join(" ");
  if (!name) return null;

  const role = text(raw.title) || text(raw.designation) || text(raw.position);
  const company = text(raw.company) || text(raw.organization);
  const photo =
    text(raw.photo) ||
    text(raw.image) ||
    text(raw.profile_photo) ||
    text(raw.avatar);

  return {
    id: text(raw.id) || text(raw.uid) || `${name}-${index}`,
    name,
    title: [role, company].filter(Boolean).join(", ") || undefined,
    bio: text(raw.bio) || text(raw.description) || text(raw.about) || undefined,
    // ASSUMPTION: add a local placeholder image at this path, or change it
    image: photo
      ? { uri: resolvePhoto(photo) }
      : require("../assets/speaker-placeholder.png"),
  };
}

// GET /api/speakers/{eventId}
export async function getSpeakers(
  eventId: string | number,
  token?: string,
): Promise<SpeakerDto[]> {
  try {
    const { data } = await http.get(`/speakers/${eventId}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });

    // Accepts [..], { data: [..] }, or { speakers: [..] }
    const list = Array.isArray(data)
      ? data
      : isRecord(data) && Array.isArray(data.data)
        ? data.data
        : isRecord(data) && Array.isArray(data.speakers)
          ? data.speakers
          : null;
    if (!list) throw new ApiError("Unexpected speakers response.");

    return list.map(mapSpeaker).filter((s): s is SpeakerDto => s !== null);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (axios.isAxiosError(error) && error.response) {
      throw new ApiError(
        serverMessage(error.response.data) ??
          `Couldn't load speakers (${error.response.status}).`,
        error.response.status,
      );
    }
    throw new ApiError(
      "Can't reach the server. Check your network or VPN connection.",
    );
  }
}
 */