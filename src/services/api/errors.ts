import axios from "axios";
import { isRecord } from "./parse";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export type StatusMessage = (status: number) => string;

export const couldntLoad =
  (label: string): StatusMessage =>
  (status) =>
    `Couldn't load ${label} (${status}).`;

export const serverMessage = (body: unknown): string | undefined =>
  isRecord(body) && typeof body.message === "string" ? body.message : undefined;

const TIMEOUT_CODES = ["ECONNABORTED", "ETIMEDOUT"];

/** The one place that turns any thrown value into an ApiError. */
// errors.ts
export function toApiError(error: unknown, fallback: StatusMessage): ApiError {
  if (error instanceof ApiError) return error;

  if (axios.isAxiosError(error)) {
    const { response, code, message } = error;
    if (response) {
      return new ApiError(
        serverMessage(response.data) || fallback(response.status),
        response.status,
      );
    }
    if (code && TIMEOUT_CODES.includes(code)) {
      return new ApiError("The request timed out. Please try again.");
    }
    // Distinguish a dropped connection from "no internet at all"
    if (code === "ERR_NETWORK") {
      return new ApiError(
        "The server closed the connection. Please try again in a moment.",
      );
    }
    if (message?.includes("Network Error")) {
      return new ApiError(
        "Can't reach the server. Check your network connection.",
      );
    }
  }

  return new ApiError("Something went wrong. Please try again.");
}
