"use client";

import { apiConsoleHref } from "@/lib/developer-console-path";

import { useSyncExternalStore } from "react";
import { SiteUserAccount } from "@/components/site/SiteAccountNavigation";
import { useNavigationSession } from "@/components/site/use-navigation-session";
import { loginHref } from "@/lib/auth/return-to";
import { isDeveloperHostname } from "@/lib/developer-host";
import { SITE_URL } from "@/lib/seo";

const subscribeToLocation = () => () => undefined;

function getAccountOrigin() {
  const { hostname, protocol, port } = window.location;
  if (hostname === "developers.localhost") return `${protocol}//localhost${port ? `:${port}` : ""}`;
  return isDeveloperHostname(hostname) ? SITE_URL : "";
}

export function DeveloperAccountNavigation({ returnPath, onNavigate }: { returnPath: string; onNavigate?: () => void }) {
  const session = useNavigationSession();
  const origin = useSyncExternalStore(subscribeToLocation, getAccountOrigin, () => SITE_URL);
  const resolveSharedHref = (path: string) => origin + path;

  return (
    <div className="developer-user-account" aria-busy={!session || undefined}>
      {session && (
        <SiteUserAccount
          key={session.userId ?? "signed-out"}
          {...session}
          resolveSharedHref={resolveSharedHref}
          onNavigate={onNavigate}
          developer={{
            signInHref: resolveSharedHref(loginHref(returnPath)),
            consoleHref: apiConsoleHref("parts"),
          }}
        />
      )}
    </div>
  );
}
