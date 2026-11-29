import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import {
  getWorkspaceTabs,
  getWorkspaceViewHref,
  type WorkspaceSurface,
} from "@/modules/vehicle-workspace/presentation/workspace-tabs";
import { VehicleWorkspaceNavigationClient } from "./VehicleWorkspaceNavigationClient";

export function VehicleWorkspaceNavigation({ basePath, children, surface }: {
  basePath: string;
  children: ReactNode;
  surface: WorkspaceSurface;
}) {
  return <Suspense fallback={<WorkspaceBrowser basePath={basePath} surface={surface}>{children}</WorkspaceBrowser>}>
    <VehicleWorkspaceNavigationClient basePath={basePath} surface={surface}>{children}</VehicleWorkspaceNavigationClient>
  </Suspense>;
}

function WorkspaceBrowser({ basePath, children, surface }: {
  basePath: string;
  children: ReactNode;
  surface: WorkspaceSurface;
}) {
  return <div className="vehicle-workspace-browser" data-active-view="overview">
    <nav className="vehicle-workspace-navigation" aria-label="Vehicle workspace">
      {getWorkspaceTabs(surface).map((tab) => <Link
        key={tab.view}
        href={getWorkspaceViewHref(basePath, tab.view)}
        className={tab.view === "overview" ? "is-active" : undefined}
        aria-current={tab.view === "overview" ? "page" : undefined}
        scroll={false}
      >{tab.label}</Link>)}
    </nav>
    <div className="vehicle-workspace-tab-panel" aria-live="polite">{children}</div>
  </div>;
}
