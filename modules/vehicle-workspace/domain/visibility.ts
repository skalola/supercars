export const VIEWER_VISIBILITIES = ["PUBLIC", "MEMBER", "OWNER", "ADMIN", "INTERNAL"] as const;
export type ViewerVisibility = (typeof VIEWER_VISIBILITIES)[number];

export type VehicleViewerContext = {
  userId: string | null;
  isMember: boolean;
  isOwner: boolean;
  isAdmin: boolean;
};

export function canViewVehicleField(
  visibility: ViewerVisibility,
  viewer: VehicleViewerContext,
) {
  switch (visibility) {
    case "PUBLIC":
      return true;
    case "MEMBER":
      return viewer.isMember;
    case "OWNER":
      return viewer.isOwner || viewer.isAdmin;
    case "ADMIN":
      return viewer.isAdmin;
    case "INTERNAL":
      return false;
  }
}
