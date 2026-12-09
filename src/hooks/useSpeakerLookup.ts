import { useEffect, useMemo } from "react";
import { useAuth } from "./useAuth";
import { useAsync } from "./useAsync";
import { getSpeakers, logger, type SpeakerDto } from "../services/api/";
import { EVENT_ID } from "../config/config";
import { nameKey } from "../utils/agendaFormat";

export type SpeakerLookup = Map<string, SpeakerDto>;

export const buildSpeakerLookup = (
  speakers: SpeakerDto[] = [],
): SpeakerLookup => new Map(speakers.map((s) => [nameKey(s.name), s]));

/** Fetches speakers itself. Use `buildSpeakerLookup` if you already have them. */
export function useSpeakerLookup(): SpeakerLookup {
  const { user } = useAuth();
  const { data, error } = useAsync(
    () => getSpeakers(EVENT_ID, user?.token),
    [user?.token],
  );

  useEffect(() => {
    if (error) logger.warn("speaker lookup failed", error);
  }, [error]);

  return useMemo(() => buildSpeakerLookup(data ?? []), [data]);
}
