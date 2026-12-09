"use client";

import { track } from "@vercel/analytics";
import type { MouseEvent, ReactNode } from "react";

export function DeveloperInteractions({ children }: { children: ReactNode }) {
  function trackAction(event: MouseEvent<HTMLDivElement>) {
    if (!(event.target instanceof Element)) return;
    const control = event.target.closest<HTMLElement>("a[data-cta], button[data-cta], summary[data-cta]");
    if (control?.dataset.cta) track("developer_homepage_cta", { action: control.dataset.cta });
  }

  return <div className="developer-shell" onClick={trackAction}>{children}</div>;
}
