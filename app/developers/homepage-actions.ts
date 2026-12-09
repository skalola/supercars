"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { sendBasicEmail } from "@/lib/mail/mail-service";
import { resolveMailProvider } from "@/lib/operations/runtime-provider-policy";
import { enforceActionRateLimit, hashRateLimitIdentifier, isActionRateLimitError } from "@/lib/security/action-rate-limit";
import { contactEmail, useCases } from "./homepage-config";

const fields = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(254),
  company: z.string().trim().min(1).max(150),
  role: z.string().trim().min(1).max(100),
  useCase: z.enum(["maintenance", "catalog", "retailer", "api"]),
  vinVolume: z.enum(["Under 1,000", "1,000–9,999", "10,000–99,999", "100,000+", "Still estimating"]),
});

export async function sendPilotRequest(form: FormData): Promise<{ ok: true } | { ok: false; message: string }> {
  const unavailable = { ok: false as const, message: `We couldn’t send your request. Please try again or contact ${contactEmail}.` };
  if (form.get("website")) return { ok: false, message: "Please reload the form and try again." };

  const parsed = fields.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, message: "Check the required fields and enter a valid work email." };
  const input = parsed.data;

  try {
    const provider = resolveMailProvider(process.env.MAIL_PROVIDER);
    if (provider === "log") return unavailable;
    const requestHeaders = await headers();
    const ip = requestHeaders.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
    const limits = { action: "developer_homepage_pilot", windowMs: 60 * 60 * 1000 };
    if (ip) await enforceActionRateLimit({ ...limits, actorId: hashRateLimitIdentifier(ip), limit: 8 });
    await enforceActionRateLimit({ ...limits, actorId: hashRateLimitIdentifier(input.email), limit: 3 });

    const workflow = useCases.find((item) => item.id === input.useCase)?.title ?? "API integration";
    const text = [
      `Name: ${input.name}`,
      `Work email: ${input.email}`,
      `Company: ${input.company}`,
      `Role: ${input.role}`,
      `Use case: ${workflow}`,
      `Monthly VIN volume: ${input.vinVolume}`,
    ].join("\n");
    const html = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const result = await sendBasicEmail({
      recipientEmail: process.env.DEVELOPER_PILOT_EMAIL || process.env.SUPPORT_EMAIL || "support@supercars.market",
      recipientName: "SupercarDash pilot intake",
      subject: "Developer platform pilot request",
      text,
      html: `<pre>${html}</pre>`,
    });
    return result.dispatched ? { ok: true } : unavailable;
  } catch (error) {
    return isActionRateLimitError(error) ? { ok: false, message: error.message } : unavailable;
  }
}
