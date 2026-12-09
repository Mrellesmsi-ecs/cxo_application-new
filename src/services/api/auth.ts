import type { User } from "../../types";
import { http, request, withAuth } from "./client";
import { ApiError, couldntLoad, serverMessage } from "./errors";
import { asRecord, fullName, isRecord, text } from "./parse";

const LOGIN_ERRORS: Record<number, string> = {
  401: "Incorrect email or passcode.",
  403: "Incorrect email or passcode.",
  422: "Please check your email and passcode.",
  429: "Too many attempts. Please wait and try again.",
};

const loginStatusMessage = (status: number): string =>
  LOGIN_ERRORS[status] ??
  (status >= 500
    ? "The server is having trouble. Please try again later."
    : "Unable to sign in. Please check your details.");

function parseUser(body: unknown, email: string): User {
  if (!isRecord(body)) throw new ApiError("Invalid server response.");

  const fail = (fallback: string) =>
    new ApiError(serverMessage(body) || fallback);

  if (body.success === false) throw fail("Login failed.");
  const { credentials } = body;
  if (!isRecord(credentials)) {
    throw fail("Login credentials were not returned.");
  }

  const id = text(credentials.id);
  const token = text(body.token);
  if (!id || !token) {
    throw new ApiError(
      "The server did not return a valid user ID or authentication token.",
    );
  }

  const user = asRecord(credentials.user);

  return {
    id,
    name: fullName(user) || text(user.nickname) || email,
    email: text(user.email) || email,
    role: text(credentials.user_role),
    token,
    qrCode: text(body.qr_code) || undefined,
  };
}

export const loginRequest = (email: string, passcode: string): Promise<User> =>
  request(loginStatusMessage, async () => {
    const normalizedEmail = email.trim().toLowerCase();
    const { data } = await http.post("/login/passcode", {
      email: normalizedEmail,
      passcode,
    });
    return parseUser(data, normalizedEmail);
  });

function bytesToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const CHUNK = 0x2000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

export const getEventPass = (token: string, value: string): Promise<string> =>
  request(couldntLoad("your event pass"), async () => {
    const { data } = await http.post(
      "/qr",
      { string: value },
      { ...withAuth(token), responseType: "arraybuffer" },
    );
    return `data:image/png;base64,${bytesToBase64(data)}`;
  });
