"use client";

import { useNavigationSession } from "@/components/site/use-navigation-session";
import { loginHref } from "@/lib/auth/return-to";

const workspacePath = "/developers/console";
const signInPath = loginHref(workspacePath);

export function DeveloperAccountLink({ signedIn }: { signedIn: boolean }) {
  const navigation = useNavigationSession();
  const hasSession = navigation?.isSignedIn ?? signedIn;

  return (
    <a href={hasSession ? workspacePath : signInPath} data-cta={hasSession ? "footer_workspace" : "footer_sign_in"}>
      {hasSession ? "Workspace" : "Sign in"}
    </a>
  );
}
