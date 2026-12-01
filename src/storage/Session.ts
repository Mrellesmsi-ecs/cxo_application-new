import type React from "react";
import { useEffect, useState } from "react";
import type { Ionicons } from "@expo/vector-icons";

export type Session = {
  id: string;
  title: string;
  subtitle: string;
  place: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  start: string; // ISO date with timezone, +08:00 = Philippine time
  end: string;
  attendees: string[];
};

// SAMPLE DATA: replace with your real agenda and attendees
export const SESSIONS: Session[] = [
  {
    id: "1",
    title: "Opening Keynote",
    subtitle: "Rethinking IT for the AI-driven enterprise",
    place: "Main Hall",
    icon: "mic",
    start: "2027-10-20T09:00:00+08:00",
    end: "2027-10-20T10:00:00+08:00",
    attendees: ["Attendee One", "Attendee Two", "Attendee Three"],
  },
  {
    id: "2",
    title: "AI Leadership Panel",
    subtitle: "How leaders are putting AI to work",
    place: "Ballroom",
    icon: "people",
    start: "2027-10-21T13:00:00+08:00",
    end: "2027-10-21T14:30:00+08:00",
    attendees: ["Attendee Four", "Attendee Five"],
  },
  {
    id: "3",
    title: "Networking Night",
    subtitle: "Meet fellow delegates and partners",
    place: "Beachfront",
    icon: "sparkles",
    start: "2027-10-22T18:00:00+08:00",
    end: "2027-10-22T21:00:00+08:00",
    attendees: ["Attendee Six", "Attendee Seven", "Attendee Eight"],
  },
];

export type Status = "upcoming" | "ongoing" | "ended";

export function getStatus(session: Session, now: number): Status {
  if (now < Date.parse(session.start)) return "upcoming";
  if (now < Date.parse(session.end)) return "ongoing";
  return "ended";
}

// Current time, refreshed so the status changes while the screen is open
export function useNow(interval = 30000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), interval);
    return () => clearInterval(timer);
  }, [interval]);
  return now;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Shown in the phone's local time
function clock(date: Date) {
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours % 12 || 12}:${minutes} ${hours < 12 ? "AM" : "PM"}`;
}

export function formatStart(session: Session) {
  const date = new Date(session.start);
  return `${MONTHS[date.getMonth()]} ${date.getDate()} · ${clock(date)}`;
}

export function formatRange(session: Session) {
  return `${formatStart(session)} – ${clock(new Date(session.end))}`;
}