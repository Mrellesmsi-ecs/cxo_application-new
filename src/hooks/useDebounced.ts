import { useCallback, useEffect, useState } from "react";

/**
 * Returns `value` once it has stopped changing for `delay` ms.
 * Generic: works for strings, numbers, filters objects (memoize those), etc.
 */
export function useDebounce<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);

  return debounced;
}

interface DebouncedSearchOptions {
  /** Debounce delay in ms. */
  delay?: number;
  /** Minimum characters before the search filter becomes active. */
  minLength?: number;
}

/**
 * Drop-in state for any screen with a search bar.
 *
 *   const { query, setQuery, term, isActive } = useDebouncedSearch();
 *   <TextInput value={query} onChangeText={setQuery} />
 *   const results = items.filter((i) => !term || i.title.toLowerCase().includes(term));
 *
 * - query:          raw text, bind it to the TextInput
 * - debouncedQuery: trimmed text after the user paused typing (for display)
 * - term:           lowercased debouncedQuery, or "" while the filter is inactive
 * - isActive:       true when a filter is being applied
 * - clear:          resets the search; the list resets instantly (no debounce wait)
 */
export function useDebouncedSearch({
  delay = 300,
  minLength = 3,
}: DebouncedSearchOptions = {}) {
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query.trim(), delay);

  const hasText = query.trim().length >= minLength;
  const isActive = hasText && debouncedQuery.length >= minLength;
  const term = isActive ? debouncedQuery.toLowerCase() : "";

  const clear = useCallback(() => setQuery(""), []);

  return { query, setQuery, clear, debouncedQuery, term, isActive };
}
