import { auth } from "@/auth";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { updateUsername } from "@/app/actions/onboarding";
import { privateMetadata } from "@/lib/seo";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { ...privateMetadata, title: "Create Your Garage" };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { username: true },
  });
  if (!user) redirect("/login");
  if (user.username && session.user.username === user.username) {
    redirect(`/garage/${encodeURIComponent(user.username)}`);
  }

  const { error } = await searchParams;
  const errorMessage = error === "username-taken"
    ? "That username is already in use. Choose another one."
    : error === "invalid-username"
      ? "Choose 3–32 letters, numbers, underscores, or hyphens."
      : null;

  return (
    <main className="garage-page-shell auth-page-shell">
      <section className="auth-panel">
        <div className="garage-page-eyebrow">Garage setup</div>
        <h1>{user.username ? "Your Garage Is Ready" : "Welcome"}</h1>
        <p>{user.username ? "Continue to your existing SUPERCAR DASH garage." : "Choose a unique username for your SUPERCAR DASH garage."}</p>
        <form action={updateUsername} className="auth-form">
          {user.username ? (
            <strong>@{user.username}</strong>
          ) : (
            <>
              <strong>Profile handle</strong>
              <input
                name="username"
                placeholder="Choose a username..."
                autoComplete="username"
                minLength={3}
                maxLength={32}
                required
              />
            </>
          )}
          {errorMessage ? <p role="alert" className="auth-form-error">{errorMessage}</p> : null}
          <button type="submit" className="garage-primary-button">
            {user.username ? "Open My Garage" : "Create Garage"}
          </button>
        </form>
      </section>
    </main>
  );
}
