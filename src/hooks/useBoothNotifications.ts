import { useEffect } from "react";
import { AppState } from "react-native";
import { EVENT_ID } from "@/constants/theme";
import { useAuth } from "@/hooks/useAuth";
import { syncBoothNotifications } from "@/features/notifications/useNotifications";
import { getBoothVisits } from "@/services/api";
// ...

/**
 * Checks for new booth scans and turns them into notifications.
 * Mount once near the app root: it checks on start, whenever the app returns
 * to the foreground, and every `intervalMs` while the app is open.
 */
export function useBoothNotifications(intervalMs = 30_000) {
  const { user, loading } = useAuth();
  const token = user?.token;
  const userId = user?.id;

  useEffect(() => {
    if (loading || !token || !userId) return;
    let cancelled = false;

    const check = async () => {
      if (AppState.currentState !== "active") return;
      try {
        const visits = await getBoothVisits(EVENT_ID, userId, token);
        if (!cancelled) await syncBoothNotifications(visits);
      } catch {
        // Offline or server hiccup: try again on the next tick
      }
    };

    void check();
    const timer = setInterval(check, intervalMs);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void check();
    });

    return () => {
      cancelled = true;
      clearInterval(timer);
      subscription.remove();
    };
  }, [loading, token, userId, intervalMs]);
}
