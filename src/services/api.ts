import type { User } from "../types";

// Override per environment in .env: EXPO_PUBLIC_API_URL=https://api.example.com
const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://10.105.36.21:8001";
const PASSCODE_LOGIN_PATH = "/api/login/passcode";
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

// ASSUMPTION: confirm these field names against the backend contract.
const buildPayload = (email: string, passcode: string) => ({ email, passcode });

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const text = (value: unknown): string =>
  typeof value === "string" || typeof value === "number" ? String(value) : "";

// ASSUMPTION: the user is returned as { data: {...} }, { user: {...} } or at the top level.
// A response without an id or email is rejected, so an error body can never sign someone in.
function parseUser(body: unknown, email: string): User {
  if (isRecord(body) && body.success !== false) {
    const source = body.data ?? body.user ?? body;
    if (isRecord(source) && (text(source.id) || text(source.email))) {
      return {
        id: text(source.id) || text(source.email),
        name: text(source.name) || email,
        email: text(source.email) || email,
        role: text(source.role),
      };
    }
  }
  throw new ApiError(
    serverMessage(body) ?? "Unexpected response from the server.",
  );
}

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

export async function loginRequest(
  email: string,
  passcode: string,
): Promise<User> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(`${BASE_URL}${PASSCODE_LOGIN_PATH}`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(buildPayload(email, passcode)),
      signal: controller.signal,
    });

    // Error pages and empty bodies are not always JSON
    const body: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      throw new ApiError(
        serverMessage(body) ?? statusMessage(response.status),
        response.status,
      );
    }
    return parseUser(body, email);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (controller.signal.aborted) {
      throw new ApiError("The request timed out. Please try again.");
    }
    throw new ApiError(
      "Can't reach the server. Check your network or VPN connection.",
    );
  } finally {
    clearTimeout(timer);
  }
}
