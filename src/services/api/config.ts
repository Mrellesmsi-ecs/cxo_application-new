/** .env: EXPO_PUBLIC_API_URL=http://10.105.36.21:8001 */
const rawUrl = process.env.EXPO_PUBLIC_API_URL;

if (!rawUrl) throw new Error("EXPO_PUBLIC_API_URL is missing from .env");

export const API_URL = rawUrl.replace(/\/+$/, "");
export const API_BASE_URL = `${API_URL}/api`;

export const TIMEOUT_MS = 15_000;
export const RETRY_DELAY_MS = 800;
export const EVENT_UTC_OFFSET_HOURS = 8;

export const DEBUG = __DEV__ && process.env.EXPO_PUBLIC_API_DEBUG !== "false";
