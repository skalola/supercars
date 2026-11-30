"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/auth";
import { assessEnquiryRun, enquiryAssessments } from "@/lib/enterprise/enquiry-reviews";

const formSchema = z.object({
  organizationId: z.string().min(1).max(160),
  runId: z.string().min(1).max(160),
  rating: z.enum(enquiryAssessments),
  note: z.string().trim().max(500),
});

export async function submitEnquiryAssessment(form: FormData) {
  const session = await auth();
  if (!session?.user?.id) redirect("https://supercardash.com/login");
  const input = formSchema.safeParse(Object.fromEntries(form));
  if (!input.success) redirect("/developers/results?review=invalid");
  const saved = await assessEnquiryRun({ ...input.data, actorUserId: session.user.id });
  const query = new URLSearchParams({ organizationId: input.data.organizationId, review: saved ? "saved" : "unavailable" });
  revalidatePath("/developers/results");
  redirect(`/developers/results?${query}`);
}
