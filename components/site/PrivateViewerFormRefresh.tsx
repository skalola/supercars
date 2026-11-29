"use client";

import { useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import { refreshPrivateViewer } from "./use-private-viewer";

/** Refresh the mounted viewer panels after a same-page server form action. */
export function PrivateViewerFormRefresh({ url }: { url: string }) {
  const { pending } = useFormStatus();
  const wasPending = useRef(false);
  useEffect(() => {
    if (wasPending.current && !pending) refreshPrivateViewer(url);
    wasPending.current = pending;
  }, [pending, url]);
  return null;
}
