import { emptyIfNotFound, endpoint, fetchList } from "./client";
import { isRecord, pick, text, type RawRecord } from "./parse";

import { logger } from "./logger";

/* ---------------------------------- types ---------------------------------- */

export type RoomDto = {
  id: string;
  name: string;
  description?: string;
  venue?: string;
  type?: string;
  startTime?: string;
  endTime?: string;
  brandName?: string;
};

export type RoomDayDto = {
  day: number;
  date: string;
  rooms: RoomDto[];
};

/* --------------------------------- mapping --------------------------------- */

function mapRoom(raw: unknown): RoomDto | null {
  if (!isRecord(raw)) return null;

  const id = text(pick(raw, ["room_id", "virtual_room_id", "id"])).trim();
  if (!id) {
    logger.warn("rooms: room skipped, no id found", raw);
    return null;
  }

  const brand = isRecord(raw.brand) ? raw.brand : {};
  const agenda = text(raw.agenda).trim();
  const brandName = text(pick(brand, ["name"])).trim();

  // Prefer an explicit name field if the API ever adds one; otherwise fall back
  // to the agenda title. Last resort: brand name, then a placeholder.
  const name =
    text(pick(raw, ["name", "room_name", "title"])).trim() ||
    agenda ||
    brandName ||
    "Untitled room";

  // Description: prefer an explicit field, else the agenda if it wasn't used
  // as the name, else the brand name.
  const description =
    text(pick(raw, ["description", "topic_overview"])).trim() ||
    (agenda && agenda !== name ? agenda : "") ||
    undefined;

  return {
    id,
    name,
    description: description || undefined,
    venue: text(raw.venue).trim() || undefined,
    type: text(raw.type).trim() || undefined,
    startTime: text(raw.start_time).trim() || undefined,
    endTime: text(raw.end_time).trim() || undefined,
    brandName: brandName || undefined,
  };
}

function mapDay(raw: RawRecord, index: number): RoomDayDto | null {
  const rooms = (Array.isArray(raw.rooms) ? raw.rooms : [])
    .map(mapRoom)
    .filter((room): room is RoomDto => room !== null);
  if (rooms.length === 0) {
    logger.warn("rooms: day skipped, no usable rooms", raw);
    return null;
  }

  return {
    day: Number(raw.day) || index + 1,
    date: text(raw.date),
    rooms,
  };
}

export const getRooms = (
  eventId: string | number,
  token?: string,
): Promise<RoomDayDto[]> =>
  emptyIfNotFound(
    fetchList({
      path: endpoint("rooms", "list", eventId),
      token,
      keys: ["data"],
      map: mapDay,
      label: "the rooms",
    }),
  );
