import { useCallback, useEffect, useRef, useState } from "react";
import { useAudioPlayer } from "expo-audio";
import {
  saveSelectedAgendas,
  AgendaBuilderItem,
  getAgendaBuilderItems,
  getSelectedAgendas,
} from "@/services/api";
import { EVENT_ID } from "@/constants/theme";
import { SUCCESS_SOUND } from "../constants/notifications";

const SUCCESS_VISIBLE_MS = 3000;

/** Runs the save request and exposes its status. Returns true/false from save(). */
export function useSaveAgenda(token?: string) {
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const player = useAudioPlayer(SUCCESS_SOUND);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const reset = useCallback(() => {
    setSuccess(false);
    setError(null);
  }, []);

  const save = useCallback(
    async (ids: string[]) => {
      if (!token) return false;
      setSaving(true);
      setSuccess(false);
      setError(null);

      try {
        await saveSelectedAgendas(EVENT_ID, ids, token);
        setSuccess(true);
        try {
          player.seekTo(0);
          player.play();
        } catch {
          // Sound is a nice-to-have; never block saving on it
        }
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setSuccess(false), SUCCESS_VISIBLE_MS);
        return true;
      } catch (e) {
        setError(
          e instanceof Error ? e.message : "Could not save your agenda.",
        );
        return false;
      } finally {
        setSaving(false);
      }
    },
    [token, player],
  );

  return { saving, success, error, save, reset };
}


type Snapshot = { items: AgendaBuilderItem[]; saved: string[] };

// Last good result per user
const cache = new Map<string, Snapshot>();

// Requests still in progress, shared by every component using the hook
const inFlight = new Map<string, Promise<Snapshot>>();

function fetchSnapshot(key: string, token?: string): Promise<Snapshot> {
  let request = inFlight.get(key);

  if (!request) {
    request = Promise.all([
      getAgendaBuilderItems(EVENT_ID, token),
      token
        ? getSelectedAgendas(EVENT_ID, token).catch(
            () => cache.get(key)?.saved ?? [],
          )
        : Promise.resolve<string[]>([]),
    ])
      .then(([items, saved]) => ({ items, saved }))
      .finally(() => inFlight.delete(key));
    inFlight.set(key, request);
  }
  return request;
}