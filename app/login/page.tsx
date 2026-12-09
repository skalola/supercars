import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { auth, signIn } from "@/auth";
import { accountRegistrationAction, accountSignInAction } from "@/app/actions/auth-account";
import LoginAccessPanel from "./LoginAccessPanel";
import { privateMetadata } from "@/lib/seo";
import { isDeveloperPath } from "@/lib/developer-host";
import { postSignInPath, sanitizeReturnTo, signedInDestination } from "@/lib/auth/return-to";

export const metadata: Metadata = { ...privateMetadata, title: "Sign In" };

export default async function LoginPage({ searchParams }: { searchParams?: Promise<{ returnTo?: string; mode?: string }> }) {
  const params = await searchParams;
  const returnTo = sanitizeReturnTo(params?.returnTo);
  const session = await auth();
  if (session?.user?.id && isDeveloperPath(returnTo)) {
    redirect(signedInDestination(returnTo, await headers()));
  }
  const isAdmin = session?.user?.role === "ADMIN";

  return (
    <main className="garage-page-shell auth-page-shell">
      <section className="auth-panel">
        <div className="garage-page-eyebrow">Account access</div>
        {session?.user && (
          <div className="auth-session-card">
            <strong>Signed in as {session.user.email || session.user.name}</strong>
            <div>
              <Link href="/transactions">View transactions</Link>
              {isAdmin && <Link href="/admin/fulfillment">Open admin console</Link>}
            </div>
          </div>
        )}
        <LoginAccessPanel
          returnTo={returnTo}
          startInRegistration={params?.mode === "register"}
          signInAction={accountSignInAction}
          registrationAction={accountRegistrationAction}
          googleAction={async () => {
            "use server";
            await signIn("google", { redirectTo: postSignInPath(returnTo) });
          }}
        />
        <div className="auth-form-stack">
          <Link href="/" className="auth-back-link">Back to home</Link>
        </div>
      </section>
    </main>
  );
}
