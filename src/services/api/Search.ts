import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EVENT_ID } from "../../constants/theme";
import { getAgendas, type AgendaItemDto } from "./agenda";
import { getAgendaBuilderItems, type AgendaBuilderItem } from "./agendaBuilder";
import { getSpeakers, type SpeakerDto } from "./speakers";

// --- Types -----------------------------------------------------------------
export type SearchVenue = {
  id: string;
  name: string;
  sessionCount: number;
  day?: string;
};

export type SearchTopic = {
  id: string;
  name: string;
  sessionCount: number;
};

//export type SearchAgenda = AgendaItemDto | AgendaBuilderItem;
export type SearchAgenda = AgendaItemDto;
export type SearchSpeaker = SpeakerDto;

export type SearchResults = {
  agendas: SearchAgenda[];
  speakers: SearchSpeaker[];
  venues: SearchVenue[];
  topics: SearchTopic[];
  loading: boolean;
  error?: string;
  warning?: string;
};

function toAgendaItem(item: AgendaItemDto | AgendaBuilderItem): AgendaItemDto {
  const full = item as Partial<AgendaItemDto>;
  return {
    ...item,
    speakers: Array.isArray(full.speakers) ? full.speakers : [],
    speakerProfiles: full.speakerProfiles,
  };
}
// --- Error helpers ---------------------------------------------------------
function toMessage(e: unknown, fallback: string): string {
  if (e instanceof Error && e.message) return e.message;
  if (typeof e === "string" && e) return e;
  return fallback;
}

function logError(scope: string, e: unknown) {
  if (__DEV__) console.warn(`[useSearchData] ${scope}:`, e);
}

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

// Safely turn any value into a trimmed string.
function clean(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

// --- Venue + topic extraction ----------------------------------------------
// Venues and topics are derived from the agenda (the backend has no dedicated
// endpoints for either). If your backend exposes `/venues/{eventId}` or
// `/topics/{eventId}`, replace the two functions below with direct calls.

function deriveVenues(agendas: SearchAgenda[]): SearchVenue[] {
  try {
    const map = new Map<string, SearchVenue>();
    for (const a of agendas) {
      if (!a) continue;
      const name = clean(a.location);
      if (!name) continue;
      const key = name.toLowerCase();
      const existing = map.get(key);
      if (existing) {
        existing.sessionCount += 1;
      } else {
        map.set(key, {
          id: `venue-${key}`,
          name,
          sessionCount: 1,
          day: clean(a.date) || undefined,
        });
      }
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  } catch (e) {
    logError("deriveVenues", e);
    return [];
  }
}

function deriveTopics(agendas: SearchAgenda[]): SearchTopic[] {
  try {
    const map = new Map<string, SearchTopic>();
    for (const a of agendas) {
      if (!a) continue;
      const name = clean(a.type);
      if (!name) continue;
      const key = name.toLowerCase();
      const existing = map.get(key);
      if (existing) {
        existing.sessionCount += 1;
      } else {
        map.set(key, { id: `topic-${key}`, name, sessionCount: 1 });
      }
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  } catch (e) {
    logError("deriveTopics", e);
    return [];
  }
}

// --- Fetching --------------------------------------------------------------
// Agenda builder is the richer endpoint (grouped, has placements). Agendas
// endpoint is the fallback so the screen still works if builder 404s.

/* async function loadAgendas(token?: string): Promise<SearchAgenda[]> {
  try {
    const builderItems = asArray<SearchAgenda>(
      await getAgendaBuilderItems(EVENT_ID, token),
    );
    if (builderItems.length > 0) return builderItems;
  } catch (e) {
    // Fall through to plain agendas, but keep a trace of why.
    logError("agenda builder failed, falling back to agendas", e);
  }

  try {
    return asArray<SearchAgenda>(await getAgendas(EVENT_ID, token));
  } catch (e) {
    logError("agendas failed", e);
    throw new Error(toMessage(e, "Couldn't load agendas."));
  }
} */
async function loadAgendas(token?: string): Promise<SearchAgenda[]> {
  // Same endpoint as the Agenda tab, so the detail sheet has the overview,
  // speakers, designation, company and photo.
  try {
    const items = asArray<AgendaItemDto>(await getAgendas(EVENT_ID, token));
    if (items.length > 0) return items;
  } catch (e) {
    logError("agendas failed, falling back to agenda builder", e);
  }

  // Fallback only: builder items carry no overview or speakers.
  try {
    return asArray<AgendaBuilderItem>(
      await getAgendaBuilderItems(EVENT_ID, token),
    ).map(toAgendaItem);
  } catch (e) {
    logError("agenda builder failed", e);
    throw new Error(toMessage(e, "Couldn't load agendas."));
  }
}
async function loadSpeakers(token?: string): Promise<SearchSpeaker[]> {
  try {
    return asArray<SearchSpeaker>(await getSpeakers(EVENT_ID, token));
  } catch (e) {
    logError("speakers failed", e);
    throw new Error(toMessage(e, "Couldn't load speakers."));
  }
}

// --- The hook --------------------------------------------------------------
export function useSearchData(token?: string) {
  const [agendas, setAgendas] = useState<SearchAgenda[]>([]);
  const [speakers, setSpeakers] = useState<SearchSpeaker[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | undefined>();
  const [warning, setWarning] = useState<string | undefined>();

  // Guards against setting state after unmount or from a stale request.
  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    const isCurrent = () =>
      mountedRef.current && requestId === requestIdRef.current;

    setLoading(true);
    setError(undefined);
    setWarning(undefined);

    try {
      // allSettled so one failing endpoint doesn't wipe out the other.
      const [agendasResult, speakersResult] = await Promise.allSettled([
        loadAgendas(token),
        loadSpeakers(token),
      ]);

      if (!isCurrent()) return;

      const agendasOk = agendasResult.status === "fulfilled";
      const speakersOk = speakersResult.status === "fulfilled";

      setAgendas(agendasOk ? agendasResult.value : []);
      setSpeakers(speakersOk ? speakersResult.value : []);

      if (!agendasOk && !speakersOk) {
        setError(
          toMessage(agendasResult.reason, "Failed to load search data."),
        );
      } else if (!agendasOk) {
        setWarning(
          "Agendas, venues and topics couldn't be loaded. Showing speakers only.",
        );
      } else if (!speakersOk) {
        setWarning("Speakers couldn't be loaded. Showing agendas only.");
      }
    } catch (e) {
      // Shouldn't happen with allSettled, but never leave the UI hanging.
      logError("refresh", e);
      if (!isCurrent()) return;
      setError(toMessage(e, "Failed to load search data."));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const venues = useMemo(() => deriveVenues(agendas), [agendas]);
  const topics = useMemo(() => deriveTopics(agendas), [agendas]);

  return {
    agendas,
    speakers,
    venues,
    topics,
    loading,
    error,
    warning,
    refresh,
  };
}
