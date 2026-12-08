/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import type { RefObject } from "react";
import { logoutAction } from "@/app/actions/auth-session";
import { ClaimVinButton } from "@/components/garage/ClaimVinButton";
import { runSessionMutation } from "@/components/site/navigation-session-cache";
import type { NavigationLink } from "@/components/site/navigation-model";

type SiteAccountNavigationProps = {
  isSignedIn: boolean;
  isAdmin: boolean;
  isOpen: boolean;
  userLabel: string;
  profileHref: string;
  garageHref: string;
  trackersHref?: string | null;
  profileImageUrl?: string | null;
  secondaryLinks: NavigationLink[];
  accountRef: RefObject<HTMLDivElement | null>;
  resolveSharedHref: (href: string) => string;
  onToggle: () => void;
  onNavigate: () => void;
};

export function SiteAccountNavigation({
  isSignedIn,
  isAdmin,
  isOpen,
  userLabel,
  profileHref,
  garageHref,
  trackersHref,
  profileImageUrl,
  secondaryLinks,
  accountRef,
  resolveSharedHref,
  onToggle,
  onNavigate,
}: SiteAccountNavigationProps) {
  return (
    <div className="site-actions">
      <nav className="site-nav site-nav-right" aria-label="Secondary navigation">
        {secondaryLinks.map((link) => (
          <Link key={`${link.label}:${link.href}`} href={link.href} className="site-nav-link">{link.label}</Link>
        ))}
      </nav>
      {isSignedIn ? (
        <div ref={accountRef} className={`site-account-menu${isOpen ? " is-open" : ""}`}>
          <Link href={profileHref.startsWith("/garage") ? resolveSharedHref(profileHref) : profileHref} className="site-profile-button" onClick={onNavigate}>
            {profileImageUrl ? (
              <img className="site-profile-avatar" src={profileImageUrl} alt="" referrerPolicy="no-referrer" />
            ) : (
              <span className="site-profile-icon" aria-hidden="true"><span /></span>
            )}
            <span className="site-profile-name">{userLabel}</span>
          </Link>
          <button type="button" className="site-account-toggle" aria-label="Open account menu" aria-haspopup="menu" aria-expanded={isOpen} onClick={onToggle}>
            <span aria-hidden="true" />
          </button>
          <div className="site-account-dropdown" role="menu" aria-label="Account menu">
            <Link href="/profile/edit" className="site-account-link" role="menuitem" onClick={onNavigate}>Edit Profile</Link>
            {isAdmin ? <Link href="/admin" className="site-account-link" role="menuitem" onClick={onNavigate}>Admin Portal</Link> : null}
            <Link href={resolveSharedHref(garageHref)} className="site-account-link" role="menuitem" onClick={onNavigate}>My Garage</Link>
            <ClaimVinButton label="Claim Car" isSignedIn={isSignedIn} variant="menu" onOpen={onNavigate} />
            {!isAdmin && trackersHref ? <Link href={resolveSharedHref(trackersHref)} className="site-account-link" role="menuitem" onClick={onNavigate}>Trackers</Link> : null}
            <Link href="/transactions" className="site-account-link" role="menuitem" onClick={onNavigate}>Transactions</Link>
            <form action={() => runSessionMutation(logoutAction)}>
              <button type="submit" className="site-account-button" role="menuitem">Log out</button>
            </form>
          </div>
        </div>
      ) : (
        <Link href={resolveSharedHref("/login")} className="site-button" onClick={onNavigate}>Sign in</Link>
      )}
    </div>
  );
}
