"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { startEnquiryPilot } from "@/lib/enterprise/parts-enquiries";

export async function startPilot() {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Sign in to start a pilot.");
  await startEnquiryPilot(session.user.id);
  revalidatePath("/developers/assistant");
}
