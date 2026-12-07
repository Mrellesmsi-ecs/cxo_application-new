import { useMemo } from "react";
import { useAuth } from "./useAuth";
import { useAsync } from "./useAsync";
import { getSpeakers, type SpeakerDto } from "../services/api";
import { EVENT_ID } from "../config/config";

/**
 * Fetches the speaker directory once and returns a fast lookup.
 * Matches by id first, then by case-insensitive name — so it works
 * whether `AgendaItemDto.speakers` holds ids or names.
 */
export function useSpeakerDirectory() {
  const { user } = useAuth();
  const { data } = useAsync(
    () => getSpeakers(EVENT_ID, user?.token),
    [user?.token],
  );

  return useMemo(() => {
    const list: SpeakerDto[] = data ?? [];
    const byId = new Map<string, SpeakerDto>(
      list.map((s) => [String(s.id), s]),
    );
    const byName = new Map<string, SpeakerDto>(
      list.map((s) => [s.name.toLowerCase(), s]),
    );
    return (key: string | number): SpeakerDto | undefined =>
      byId.get(String(key)) ?? byName.get(String(key).toLowerCase());
  }, [data]);
}
