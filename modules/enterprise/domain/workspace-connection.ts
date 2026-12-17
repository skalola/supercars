export const workspaceConnectionRoutes = {
  vehicle: { path: "/api/v1/vehicles/resolve", scope: "vehicle:resolve" },
  fitment: { path: "/api/v1/fitment/evaluate", scope: "fitment:evaluate" },
  parts: { path: "/api/v1/parts/enquiries", scope: "parts:enquiry:execute" },
  service: { path: "/api/v1/intelligence/evaluate", scope: "maintenance:read" },
} as const;

export type QuickstartWorkflow = keyof typeof workspaceConnectionRoutes;

export const serverTestPrefix = "scd-connect-";
export const serverTestIdPattern = /^scd-connect-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
