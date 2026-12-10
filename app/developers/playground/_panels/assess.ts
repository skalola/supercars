"use server";

import { apiConsoleHref } from "@/lib/developer-console-path";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/auth";
import { assessEnquiryRun, enquiryAssessments } from "@/lib/enterprise/enquiry-reviews";

const formSchema = z.object({
  organizationId: z.string().min(1).max(160),
  mode: z.enum(["company", "demo"]).optional(),
  runId: z.string().min(1).max(160),
  rating: z.enum(enquiryAssessments),
  note: z.string().trim().max(500),
});

export async function submitEnquiryAssessment(form: FormData) {
  const session = await auth();
  if (!session?.user?.id) redirect("https://supercardash.com/login");
  const input = formSchema.safeParse(Object.fromEntries(form));
  if (!input.success) redirect(apiConsoleHref("results", { review: "invalid" }));
  const saved = await assessEnquiryRun({ ...input.data, actorUserId: session.user.id });
  const query = { organizationId: input.data.organizationId, dataset: input.data.mode ?? "company", review: saved ? "saved" : "unavailable" };
  revalidatePath("/developers/playground");
  redirect(apiConsoleHref("results", query));
}
