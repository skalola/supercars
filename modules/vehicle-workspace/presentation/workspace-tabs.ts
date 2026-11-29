export const workspaceViews = ["overview", "history", "service", "market", "build"] as const;

export type WorkspaceView = (typeof workspaceViews)[number];
export type WorkspaceSurface = "model" | "vehicle";

export type WorkspaceTab = {
  view: WorkspaceView;
  label: string;
};

const tabsBySurface: Record<WorkspaceSurface, readonly WorkspaceTab[]> = {
  model: [
    { view: "history", label: "History & Specs" },
    { view: "service", label: "Maintenance" },
    { view: "market", label: "Market" },
    { view: "build", label: "Parts" },
  ],
  vehicle: [
    { view: "overview", label: "Overview" },
    { view: "history", label: "Passport" },
    { view: "service", label: "Service" },
    { view: "market", label: "Market" },
    { view: "build", label: "Build" },
  ],
};

export function getWorkspaceTabs(surface: WorkspaceSurface) {
  return tabsBySurface[surface];
}

export function parseWorkspaceView(surface: WorkspaceSurface, value: string | null | undefined): WorkspaceView {
  return tabsBySurface[surface].some((tab) => tab.view === value)
    ? value as WorkspaceView
    : tabsBySurface[surface][0].view;
}

export function getWorkspaceViewHref(basePath: string, view: WorkspaceView, surface: WorkspaceSurface = "vehicle") {
  return view === tabsBySurface[surface][0].view ? basePath : `${basePath}?view=${view}`;
}
