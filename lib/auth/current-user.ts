import { cache } from "react";
import { prisma } from "@/lib/prisma";

/**
 * Server/CLI authorization only. Session roles are navigation hints, not permission
 * to read another user's private records or execute an administrative action.
 *
 * React cache deduplicates a render pass only; it never retains a role across
 * requests. Route handlers and CLI callers read the current database row each time.
 * This module is also used by the fulfillment CLI, so it must remain importable
 * outside the React Server Components runtime.
 */
export const getCurrentUserAuthority = cache(async (userId: string) => {
  return prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true },
  });
});

export async function isCurrentAdmin(userId: string | null | undefined): Promise<boolean> {
  if (!userId) return false;
  const user = await getCurrentUserAuthority(userId);
  return user?.role === "ADMIN";
}
