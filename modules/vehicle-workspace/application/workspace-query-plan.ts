import type { WorkspaceSurface, WorkspaceView } from "../presentation/workspace-tabs";

export type WorkspaceDataset = "listings" | "maintenance" | "market" | "parts";

const selectedDatasets: Record<WorkspaceSurface, Record<WorkspaceView, readonly WorkspaceDataset[]>> = {
  model: {
    overview: ["market", "parts"],
    history: [],
    service: [],
    market: ["market"],
    build: ["parts"],
  },
  vehicle: {
    overview: ["listings", "maintenance", "market", "parts"],
    history: ["listings"],
    service: ["listings", "maintenance"],
    market: ["listings", "market"],
    build: ["listings", "parts"],
  },
};

export function getWorkspaceQueryPlan(surface: WorkspaceSurface, view: WorkspaceView) {
  return selectedDatasets[surface][view];
}

export function workspaceQueryIncludes(
  surface: WorkspaceSurface,
  view: WorkspaceView,
  dataset: WorkspaceDataset,
) {
  return selectedDatasets[surface][view].includes(dataset);
}
