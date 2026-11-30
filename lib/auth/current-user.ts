import type { Prisma } from "@prisma/client";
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
function readAuthority(userId: string, db: Pick<Prisma.TransactionClient, "user">) {
  return db.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true },
  });
}

export const getCurrentUserAuthority = cache((userId: string) => readAuthority(userId, prisma));

export async function isCurrentAdmin(userId: string | null | undefined, tx?: Pick<Prisma.TransactionClient, "user">): Promise<boolean> {
  if (!userId) return false;
  const user = await (tx ? readAuthority(userId, tx) : getCurrentUserAuthority(userId));
  return user?.role === "ADMIN";
}
