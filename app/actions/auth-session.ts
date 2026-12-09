"use server";

import { signOut } from "@/auth";

export async function logoutAction(stayOnPage = false) {
  await signOut(stayOnPage ? { redirect: false } : { redirectTo: "/" });
}
