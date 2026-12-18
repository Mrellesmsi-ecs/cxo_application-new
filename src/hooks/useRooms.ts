// hooks/useRooms.ts
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getSession } from "../config/chat";
import { getRooms, type RoomDto } from "../services/api/rooms";
import { logger } from "../services/api/logger";
import { syncLikedInfo } from "./useLikedRooms";

type RawRoom = RoomDto & {
  brandName?: string | null;
  venue?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  type?: string | null;
};

/** A room that is ready to render: labels and search text are computed once. */
export type Room = {
  key: string;
  id: string;
  day: number;
  name: string;
  brand: string;
  venue: string;
  type: string;
  startLabel: string;
  timeLabel: string;
  dateLabel: string;
  description: string;
  searchText: string;
};

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** "2026-10-20 14:00:00" -> "Tuesday, Oct 20". No Intl, so it behaves the same everywhere. */
function dateLabel(value?: string | null) {
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return "";
  const [year, month, day] = [
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
  ];
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return `${WEEKDAYS[weekday]}, ${MONTHS[month - 1]} ${day}`;
}

function clock(value?: string | null) {
  const match = value?.match(/[ T](\d{2}):(\d{2})/);
  if (!match) return "";
  const hour = Number(match[1]);
  return `${hour % 12 || 12}:${match[2]} ${hour < 12 ? "AM" : "PM"}`;
}

function toRoom(raw: RawRoom, day: number): Room {
  const brand = raw.brandName ?? "";
  const venue = raw.venue ?? "";
  const startLabel = clock(raw.startTime);
  return {
    key: `${day}-${raw.id}`,
    id: raw.id,
    day,
    name: raw.name,
    brand,
    venue,
    type: raw.type?.toUpperCase() ?? "",
    startLabel,
    timeLabel: [startLabel, clock(raw.endTime)].filter(Boolean).join(" – "),
    dateLabel: dateLabel(raw.startTime),
    description: raw.description ?? "",
    searchText: [raw.name, brand, venue, raw.id].join(" ").toLowerCase(),
  };
}

export function useRooms(eventId: string | number) {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setError(null);
    try {
      const session = await getSession("private");
      const days = await getRooms(eventId, session?.token);
      if (id !== requestId.current) return;
      const next = days.flatMap((d) => d.rooms.map((r) => toRoom(r, d.day)));
      setRooms(next);
      syncLikedInfo(next);
    } catch (e) {
      if (id !== requestId.current) return;
      logger.warn("room-list: failed to load rooms", String(e));
      setError("Couldn't load rooms. Pull down to try again.");
    }
    setLoading(false);
  }, [eventId]);

  useEffect(() => {
    setLoading(true);
    load();
    return () => {
      requestId.current++;
    };
  }, [load]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    // Keep the skeleton up long enough that a fast response doesn't flash.
    await Promise.all([load(), new Promise((r) => setTimeout(r, 700))]);
    setRefreshing(false);
  }, [load]);

  const days = useMemo(() => [...new Set(rooms.map((r) => r.day))], [rooms]);

  return { rooms, days, loading, refreshing, error, refresh };
}
