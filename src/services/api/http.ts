// services/api/http.ts (sketch)
const inflight = new Map<string, Promise<any>>();

export async function get<T>(url: string, token?: string, attempts = 3): Promise<T> {
  if (inflight.has(url)) return inflight.get(url)!;

  const p = (async () => {
    let lastErr: unknown;
    for (let i = 0; i < attempts; i++) {
      try {
        const res = await client.get<T>(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
        return res.data;
      } catch (e) {
        lastErr = e;
        const status = (e as any)?.response?.status;
        // don't retry 4xx (except 429)
        if (status && status >= 400 && status < 500 && status !== 429) break;
        const delay = Math.min(8000, 400 * 2 ** i) * (0.5 + Math.random() * 0.5);
        await new Promise((r) => setTimeout(r, delay));
      }
    }
    throw lastErr;
  })().finally(() => inflight.delete(url));

  inflight.set(url, p);
  return p;
}