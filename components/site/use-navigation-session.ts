"use client";

import { useSyncExternalStore } from "react";
import {
  getNavigationSessionSnapshot,
  subscribeNavigationSession,
} from "@/components/site/navigation-session-cache";

export function useNavigationSession() {
  return useSyncExternalStore(subscribeNavigationSession, getNavigationSessionSnapshot, () => null);
}
