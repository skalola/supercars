"use client";

import { useCallback, useEffect, useState, type SetStateAction } from "react";
import { getNavigationSessionSnapshot, subscribeNavigationSession } from "./navigation-session-cache";
import { createPrivateViewerRequests } from "./private-viewer-requests";
import { useNavigationSession } from "./use-navigation-session";

const requests = createPrivateViewerRequests();
const refreshListeners = new Set<(userId: string, url: string) => void>();

export function refreshPrivateViewer(url: string) {
  const userId = getNavigationSessionSnapshot()?.userId;
  if (!userId) return;
  requests.invalidate(userId, url);
  for (const listener of refreshListeners) listener(userId, url);
}

/** Private UI state is valid only for the current server-confirmed account and URL. */
export function usePrivateViewer<T>(url: string | null) {
  const session = useNavigationSession();
  const userId = session?.isSignedIn ? session.userId : null;
  const [revision, setRevision] = useState(0);
  const [value, setValue] = useState<{ userId: string; url: string; data: T | null } | null>(null);
  const data = userId && value?.userId === userId && value.url === url ? value.data : null;
  const isReady = data !== null;

  useEffect(() => {
    if (!userId || !url || getNavigationSessionSnapshot()?.userId !== userId) return;
    let active = true;
    const lease = requests.acquire<T>(userId, url);
    const unsubscribe = subscribeNavigationSession(() => {
      if (active && getNavigationSessionSnapshot()?.userId !== userId) {
        active = false;
        requests.invalidate(userId, url);
        lease.release();
        setValue(null);
        setRevision((current) => current + 1);
      }
    });
    const onRefresh = (changedUserId: string, changedUrl: string) => {
      if (userId === changedUserId && url === changedUrl) setRevision((current) => current + 1);
    };
    refreshListeners.add(onRefresh);
    lease.promise
      .then((data) => {
        if (active && getNavigationSessionSnapshot()?.userId === userId) setValue({ userId, url, data });
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        if (active) setValue({ userId, url, data: null });
      });
    return () => {
      active = false;
      lease.release();
      unsubscribe();
      refreshListeners.delete(onRefresh);
    };
  }, [userId, url, revision]);

  const setData = useCallback((next: SetStateAction<T>) => {
    if (!isReady || !userId || !url || getNavigationSessionSnapshot()?.userId !== userId) return;
    // An older read must not overwrite a just-completed/optimistic mutation.
    requests.invalidate(userId, url);
    setValue((current) => {
      if (!current || current.userId !== userId || current.url !== url || current.data === null) return current;
      const nextData = typeof next === "function" ? (next as (previous: T) => T)(current.data) : next;
      return { userId, url, data: nextData };
    });
  }, [isReady, userId, url]);

  const refresh = useCallback(() => {
    if (userId && url && getNavigationSessionSnapshot()?.userId === userId) refreshPrivateViewer(url);
  }, [userId, url]);

  return {
    data,
    userId,
    isSignedIn: Boolean(userId),
    isReady,
    setData,
    refresh,
  };
}
