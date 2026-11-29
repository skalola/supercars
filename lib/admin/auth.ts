import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isCurrentAdmin } from "@/lib/auth/current-user";

export async function getAdminSession() {
  const session = await auth();
  if (!session?.user?.id || !await isCurrentAdmin(session.user.id)) return null;

  return { ...session, user: { ...session.user, role: "ADMIN" } };
}

export async function requireAdmin() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export async function assertAdmin() {
  const session = await getAdminSession();
  if (!session) {
    throw new Error("Admin access required.");
  }
  return session;
}
