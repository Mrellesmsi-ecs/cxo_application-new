// src/hooks/useAttendance.ts

import { useCallback, useEffect, useRef, useState } from "react";

import {
  AttendanceKind,
  AttendanceSummary,
  getAttendanceSummary,
  submitAttendance,
} from "../services/api";
import { EVENT_ID } from "../constants/theme";
import { useAuth } from "./useAuth";
import { syncAttendanceNotifications } from "../features/notifications/useNotifications";

export type AttendanceFeedback = { type: "success" | "error"; message: string };

const messageOf = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

export function useAttendance(eventIdOverride?: string | number) {
  const { user, loading: authLoading } = useAuth();
  const token = user?.token;
  const userId = user?.id;

  // Prefer the signed-in user's event, fall back to the constant
  const eventId =
    eventIdOverride ??
    (user as { eventId?: string | number } | null)?.eventId ??
    EVENT_ID;

  const [summary, setSummary] = useState<AttendanceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<AttendanceFeedback | null>(null);

  const busy = useRef(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const load = useCallback(
    async (silent = false) => {
      if (authLoading) return;
      if (!token || !userId) {
        setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      setError(null);
      try {
        // `getAttendanceSummary` already returns the fully-mapped shape.
        const data = await getAttendanceSummary(eventId, userId, token);
        if (alive.current) setSummary(data);
        if (data.records.length > 0)
          void syncAttendanceNotifications(data.records);
      } catch (e) {
        if (alive.current) {
          setError(messageOf(e, "Could not load your attendance."));
        }
      } finally {
        if (alive.current) setLoading(false);
      }
    },
    [eventId, token, userId, authLoading],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const submit = useCallback(
    async (kind: AttendanceKind, code: string): Promise<boolean> => {
      const trimmed = code.trim();
      if (!token || !trimmed || busy.current) return false;

      busy.current = true;
      setSubmitting(true);
      setFeedback(null);
      try {
        const message = await submitAttendance(kind, trimmed, token);
        setFeedback({ type: "success", message });
        void load(true); // silent refresh
        return true;
      } catch (e) {
        setFeedback({
          type: "error",
          message: messageOf(e, "Something went wrong. Please try again."),
        });
        return false;
      } finally {
        busy.current = false;
        setSubmitting(false);
      }
    },
    [token, load],
  );

  const reload = useCallback(() => load(), [load]);
  const dismissFeedback = useCallback(() => setFeedback(null), []);

  return {
    summary,
    loading,
    error,
    submitting,
    feedback,
    submit,
    reload,
    dismissFeedback,
  };
}
