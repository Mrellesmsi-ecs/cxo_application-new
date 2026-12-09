// hooks/useAsync.ts
import { useCallback, useEffect, useRef, useState } from "react";

type State<T> = {
  data: T | undefined;
  loading: boolean;
  error: string | null; // ← string | null, not unknown
};

export function useAsync<T>(
  fn: () => Promise<T>,
  deps: React.DependencyList = [],
): State<T> & { reload: () => void } {
  const [state, setState] = useState<State<T>>({
    data: undefined,
    loading: true,
    error: null,
  });

  const requestId = useRef(0);
  const mounted = useRef(true);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const run = useCallback(async () => {
    const id = ++requestId.current;
    setState((prev) => ({
      ...prev,
      loading: prev.data === undefined,
      error: null,
    }));

    try {
      const result = await fnRef.current();
      if (!mounted.current || id !== requestId.current) return;
      setState({ data: result, loading: false, error: null });
    } catch (err) {
      if (!mounted.current || id !== requestId.current) return;
      const message = err instanceof Error ? err.message : String(err);
      setState((prev) => ({ ...prev, loading: false, error: message }));
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    run();
    return () => {
      mounted.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { ...state, reload: run };
}
