// lib/dedupedGet.ts
import type { AxiosInstance, AxiosRequestConfig, AxiosResponse } from "axios";

const pending = new Map<string, Promise<AxiosResponse>>();

export function dedupedGet<T>(
  api: AxiosInstance,
  url: string,
  config?: AxiosRequestConfig,
): Promise<AxiosResponse<T>> {
  const key = api.getUri({ ...config, url });
  let request = pending.get(key) as Promise<AxiosResponse<T>> | undefined;

  if (!request) {
    request = api.get<T>(url, config).finally(() => pending.delete(key));
    pending.set(key, request);
  }
  return request;
}
