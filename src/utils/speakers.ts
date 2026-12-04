import type { AgendaItemDto, SpeakerDto } from "../services/api";

const PLACEHOLDER = require("../assets/speaker-placeholder.jpg");

type SpeakerLookup = (key: string | number) => SpeakerDto | undefined;

/**
 * Resolves AgendaItemDto.speakers (ids OR names) into full SpeakerDtos.
 * Falls back to a generated SpeakerDto so the sheet is never empty.
 */
export function resolveSpeakers(
  item: AgendaItemDto,
  lookup?: SpeakerLookup,
): SpeakerDto[] {
  return item.speakers.map((raw, idx) => {
    const found = lookup?.(raw);
    if (found) return found;
    return {
      id: `${item.id}-spk-${idx}`,
      name: String(raw),
      image: PLACEHOLDER,
    };
  });
}
