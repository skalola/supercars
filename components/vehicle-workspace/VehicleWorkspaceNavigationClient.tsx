"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  getWorkspaceTabs,
  getWorkspaceViewHref,
  parseWorkspaceView,
  type WorkspaceSurface,
} from "@/modules/vehicle-workspace/presentation/workspace-tabs";

export function VehicleWorkspaceNavigationClient({ basePath, children, surface }: {
  basePath: string;
  children: ReactNode;
  surface: WorkspaceSurface;
}) {
  const searchParams = useSearchParams();
  const activeView = parseWorkspaceView(surface, searchParams.get("view"));

  return <div className="vehicle-workspace-browser" data-active-view={activeView}>
    <nav className="vehicle-workspace-navigation" aria-label="Vehicle workspace">
      {getWorkspaceTabs(surface).map((tab) => <Link
        key={tab.view}
        href={getWorkspaceViewHref(basePath, tab.view, surface)}
        className={tab.view === activeView ? "is-active" : undefined}
        aria-current={tab.view === activeView ? "page" : undefined}
        scroll={false}
      >{tab.label}</Link>)}
    </nav>
    <div className="vehicle-workspace-tab-panel" aria-live="polite">{children}</div>
  </div>;
}
