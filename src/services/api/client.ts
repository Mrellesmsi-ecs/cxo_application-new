import axios, {
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from "axios";
import { API_BASE_URL, RETRY_DELAY_MS, TIMEOUT_MS } from "./config";
import {
  ApiError,
  couldntLoad,
  toApiError,
  type StatusMessage,
} from "./errors";
import { logger, redact } from "./logger";
import { extractList, mapRecords, type Mapper } from "./parse";

declare module "axios" {
  interface InternalAxiosRequestConfig {
    _retry?: boolean;
  }
}

export const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: TIMEOUT_MS,
  headers: { Accept: "application/json", "Content-Type": "application/json" },
});

const describe = (config?: { method?: string; url?: string }) =>
  `${(config?.method ?? "get").toUpperCase()} ${config?.url}`;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

http.interceptors.request.use((config) => {
  logger.info(`→ ${describe(config)}`, redact(config.data));
  return config;
});

http.interceptors.response.use(
  (response) => {
    logger.info(`← ${response.status} ${describe(response.config)}`);
    if (response.config.url?.includes("attendances")) {
      console.log(
        "ATTENDANCE raw:",
        JSON.stringify(response.data).slice(0, 1500),
      );
    }

    return response;
  },
  async (error) => {
    if (!axios.isAxiosError(error)) {
      logger.warn("Non-axios error", error);
      return Promise.reject(error);
    }

    const { config, response, message } = error;

    // Retry once, only for GET requests that failed without a response.
    // Timeouts are not retried (the server is still busy), and neither are
    // POSTs (a time-in could be recorded twice).
    if (
      !response &&
      config?.method === "get" &&
      error.code !== "ECONNABORTED" &&
      !config._retry
    ) {
      await wait(RETRY_DELAY_MS);
      logger.warn(`Retrying ${describe(config)}`);
      return http({ ...config, _retry: true } as InternalAxiosRequestConfig);
    }

    logger.warn(`✕ ${describe(config)}`, {
      status: response?.status ?? "NETWORK ERROR",
      code: error.code,
      message,
      server: response?.data,
      sent: redact(config?.data),
    });

    return Promise.reject(error);
  },
);

export const withAuth = (token?: string): AxiosRequestConfig =>
  token ? { headers: { Authorization: `Bearer ${token}` } } : {};

/** Builds "/a/b/c" with every segment URL-encoded. */
export const endpoint = (...segments: (string | number)[]): string =>
  `/${segments.map((s) => encodeURIComponent(String(s))).join("/")}`;

/** Runs a request and guarantees that only ApiError is thrown. */
export async function request<T>(
  fallback: StatusMessage,
  task: () => Promise<T>,
): Promise<T> {
  try {
    return await task();
  } catch (error) {
    throw toApiError(error, fallback);
  }
}
export const getData = async (
  path: string,
  token?: string,
  timeout = TIMEOUT_MS,
): Promise<unknown> =>
  (await http.get(path, { ...withAuth(token), timeout })).data;
/**
 * Dedupes concurrent GETs to the same path+token so a screen that mounts
 * two hooks (e.g. Agenda + useSpeakerLookup) fires one request, not two.
 */
const inflight = new Map<string, Promise<unknown>>();

export const getDataShared = (
  path: string,
  token?: string,
): Promise<unknown> => {
  const key = `${path}::${token ?? ""}`;
  const existing = inflight.get(key);
  if (existing) return existing;

  const promise = getData(path, token).finally(() => {
    inflight.delete(key);
  });
  inflight.set(key, promise);
  return promise;
};

type ListOptions<T> = {
  path: string;
  token?: string;
  keys: readonly string[];
  map: Mapper<T>;
  label: string;
};

/** GET a list, map it, drop invalid rows. Concurrent calls share one request. */
export const fetchList = <T>({
  path,
  token,
  keys,
  map,
  label,
}: ListOptions<T>): Promise<T[]> =>
  request(couldntLoad(label), async () => {
    const list = extractList(await getDataShared(path, token), keys);
    if (!list) throw new ApiError(`Unexpected ${label} response.`);

    const items = mapRecords(list, map);
    if (items.length < list.length) {
      logger.warn(
        `Dropped ${list.length - items.length} invalid ${label} rows`,
      );
    }
    return items;
  });

/** Treats "404 Not Found" as an empty list. */
export const emptyIfNotFound = <T>(promise: Promise<T[]>): Promise<T[]> =>
  promise.catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 404) return [];
    throw error;
  });
