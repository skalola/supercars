"use server";

import { signOut } from "@/auth";
import { getAdminSession } from "@/lib/admin/auth";

export async function getAccountMenuAdminUserId() {
  return (await getAdminSession())?.user.id ?? null;
}

export async function logoutAction(stayOnPage = false) {
  await signOut(stayOnPage ? { redirect: false } : { redirectTo: "/" });
}
