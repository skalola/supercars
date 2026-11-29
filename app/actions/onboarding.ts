"use server";

import { auth, updateSession } from "@/auth";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { usernameInputSchema } from "@/lib/validation/community-inputs";

export async function updateUsername(formData: FormData): Promise<void> {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  // This lookup is confined to onboarding. Existing JWTs can lack a username
  // even when the account already has one; repair the claim instead of asking
  // the user to register a second garage or renaming their account.
  let user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { name: true, username: true, image: true },
  });
  if (!user) redirect("/login");

  if (!user.username) {
    const parsedUsername = usernameInputSchema.safeParse(formData.get("username")?.toString() || "");
    if (!parsedUsername.success) redirect("/onboarding?error=invalid-username");

    try {
      user = await prisma.user.update({
        where: { id: session.user.id },
        data: { username: parsedUsername.data },
        select: { name: true, username: true, image: true },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        redirect("/onboarding?error=username-taken");
      }
      throw error;
    }
  }

  await updateSession({ user: { name: user.name, username: user.username, image: user.image } });
  redirect(`/garage/${encodeURIComponent(user.username!)}`);
}
