/* eslint-disable no-console */
import { DEBUG } from "./config";
import { isRecord } from "./parse";

const SECRET_KEYS = ["passcode", "password", "token", "authorization"];

/** Masks secrets, including in bodies axios has already serialised. */
export const redact = (value: unknown): unknown => {
  if (typeof value === "string") {
    try {
      return redact(JSON.parse(value));
    } catch {
      return value;
    }
  }
  if (!isRecord(value)) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, v]) => [
      key,
      SECRET_KEYS.includes(key.toLowerCase()) ? "***" : v,
    ]),
  );
};

const write =
  (method: "log" | "warn") => (message: string, payload?: unknown) => {
    if (DEBUG) console[method](`[api] ${message}`, payload ?? "");
  };

export const logger = { info: write("log"), warn: write("warn") };
