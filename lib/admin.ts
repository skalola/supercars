import { getAdminSession } from "@/lib/admin/auth";

export async function requireAdmin() {
  // Preserve this legacy helper's nullable-user return shape while sharing the
  // same current-role authority check as administrative routes and actions.
  const session = await getAdminSession();
  return session?.user ?? null;
}
