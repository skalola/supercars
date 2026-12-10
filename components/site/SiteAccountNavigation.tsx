/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { getAccountMenuAdminUserId, logoutAction } from "@/app/actions/auth-session";
import { ClaimVinButton } from "@/components/garage/ClaimVinButton";
import { runSessionMutation } from "@/components/site/navigation-session-cache";
import type { NavigationLink } from "@/components/site/navigation-model";

type SiteUserAccountProps = {
  userId: string | null;
  isSignedIn: boolean;
  isAdmin: boolean;
  userLabel: string;
  profileHref: string;
  garageHref: string;
  trackersHref?: string | null;
  profileImageUrl?: string | null;
  resolveSharedHref: (href: string) => string;
  onNavigate?: () => void;
  developer?: { signInHref: string; consoleHref: string };
};

export function SiteAccountNavigation({
  secondaryLinks,
  showAssistant,
  ...account
}: SiteUserAccountProps & { secondaryLinks: NavigationLink[]; showAssistant: boolean }) {
  const pathname = usePathname();
  return (
    <div className="site-actions">
      {showAssistant && <Link href="/mechanic" prefetch={false} className="site-assistant-link" aria-label="Mechanic Assistant"
        aria-current={pathname === "/mechanic" ? "page" : undefined} onClick={account.onNavigate}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20.5 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-3.7-.8l-4.8 1.3 1.3-4.7a8.5 8.5 0 1 1 15.7-4.3Z" />
          <path d="M8.5 11.5h.01m3.49 0h.01m3.49 0h.01" strokeWidth="2.5" />
        </svg>
        <span>Assistant</span>
      </Link>}
      <nav className="site-nav site-nav-right" aria-label="Secondary navigation">
        {secondaryLinks.map((link) => (
          <Link key={`${link.label}:${link.href}`} href={link.href} className="site-nav-link">{link.label}</Link>
        ))}
      </nav>
      <SiteUserAccount {...account} />
    </div>
  );
}

export function SiteUserAccount({
  userId, isSignedIn, isAdmin, userLabel, profileHref, garageHref, trackersHref, profileImageUrl, resolveSharedHref, onNavigate, developer,
}: SiteUserAccountProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuId = useId();
  const [verifiedAdminId, setVerifiedAdminId] = useState<string | null>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const adminCheck = useRef<{ userId: string; request: Promise<string | null> } | null>(null);
  const isDeveloperAccount = Boolean(developer);

  const closeMenu = useCallback(() => {
    adminCheck.current = null;
    setVerifiedAdminId(null);
    setIsOpen(false);
  }, []);

  function verifyAdminAccess() {
    if (!userId || adminCheck.current?.userId === userId) return;
    setVerifiedAdminId(null);
    const check = { userId, request: getAccountMenuAdminUserId().catch(() => null) };
    adminCheck.current = check;
    void check.request.then((confirmedId) => {
      if (adminCheck.current !== check) return;
      adminCheck.current = null;
      if (confirmedId === check.userId) setVerifiedAdminId(confirmedId);
    });
  }

  useEffect(() => {
    if (!isSignedIn) return;
    function handlePointerDown(event: PointerEvent) {
      if (!accountRef.current?.contains(event.target as Node)) closeMenu();
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || !accountRef.current) return;
      if (isDeveloperAccount && accountRef.current.contains(document.activeElement)) toggleRef.current?.focus();
      closeMenu();
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [closeMenu, isDeveloperAccount, isSignedIn]);

  function closeAccount() {
    closeMenu();
    onNavigate?.();
  }

  function accountHref(href: string) {
    return developer ? resolveSharedHref(href) : href;
  }

  function toggleAccountMenu() {
    if (isOpen) closeMenu();
    else {
      setIsOpen(true);
      verifyAdminAccess();
    }
  }

  const avatar = profileImageUrl
    ? <img className="site-profile-avatar" src={profileImageUrl} alt="" referrerPolicy="no-referrer" />
    : <span className="site-profile-icon" aria-hidden="true"><span /></span>;

  return isSignedIn ? (
    <div
      ref={accountRef}
      className={`site-account-menu${isOpen ? " is-open" : ""}`}
      onPointerEnter={(event) => {
        if (!isDeveloperAccount && event.pointerType === "mouse") verifyAdminAccess();
      }}
      onFocus={(event) => {
        if (!isDeveloperAccount && !event.currentTarget.contains(event.relatedTarget)) verifyAdminAccess();
      }}
    >
      {developer ? (
        <button ref={toggleRef} type="button" className="developer-account-trigger" aria-label="Open account menu"
          aria-haspopup="menu" aria-expanded={isOpen} aria-controls={menuId} onClick={toggleAccountMenu}>
          {avatar}
          <span className="developer-account-name">{userLabel}</span>
          <span className="developer-account-chevron" aria-hidden="true" />
        </button>
      ) : <>
        <Link href={profileHref.startsWith("/garage") ? resolveSharedHref(profileHref) : profileHref}
          className="site-profile-button" aria-label={userLabel} onClick={closeAccount}>
          {avatar}
          <span className="site-profile-name">{userLabel}</span>
        </Link>
        <button ref={toggleRef} type="button" className="site-account-toggle" aria-label="Open account menu"
          aria-haspopup="menu" aria-expanded={isOpen} aria-controls={menuId} onClick={toggleAccountMenu}>
          <span aria-hidden="true" />
        </button>
      </>}
      <div id={menuId} className="site-account-dropdown" role="menu" aria-label="Account menu" onKeyDown={developer ? event => {
        if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
        const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]'));
        const current = items.indexOf(document.activeElement as HTMLElement);
        const position = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1
          : (current + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
        event.preventDefault();
        items[position]?.focus();
      } : undefined}>
        {developer && <>
          <Link href={developer.consoleHref} className="site-account-link" role="menuitem" data-cta="header_developer_console" onClick={closeAccount}>API keys</Link>
          <Link href="/developers/billing" className="site-account-link" role="menuitem" data-cta="header_usage_billing" onClick={closeAccount}>Usage &amp; billing</Link>
          <div className="developer-account-divider" role="separator" />
        </>}
        <Link href={accountHref("/profile/edit")} className="site-account-link" role="menuitem" onClick={closeAccount}>Edit Profile</Link>
        {userId && verifiedAdminId === userId ? <Link href={accountHref("/admin")} prefetch={false} className="site-account-link" role="menuitem" onClick={closeAccount}>Admin Portal</Link> : null}
        <Link href={resolveSharedHref(garageHref)} className="site-account-link" role="menuitem" onClick={closeAccount}>My Garage</Link>
        {!developer && <ClaimVinButton label="Claim Car" isSignedIn={isSignedIn} variant="menu" onOpen={closeAccount} />}
        {!isAdmin && trackersHref ? <Link href={resolveSharedHref(trackersHref)} className="site-account-link" role="menuitem" onClick={closeAccount}>Trackers</Link> : null}
        <Link href={accountHref("/transactions")} className="site-account-link" role="menuitem" onClick={closeAccount}>Transactions</Link>
        {!developer && <Link href="/developers/billing" className="site-account-link" role="menuitem" data-cta="header_usage_billing" onClick={closeAccount}>Usage &amp; billing</Link>}
        {developer && <div className="developer-account-divider" role="separator" />}
        <form action={() => {
          closeAccount();
          return runSessionMutation(() => logoutAction(Boolean(developer)));
        }}>
          <button type="submit" className="site-account-button" role="menuitem">Log out</button>
        </form>
      </div>
    </div>
  ) : (
    <Link href={developer?.signInHref ?? resolveSharedHref("/login")} prefetch={developer ? false : undefined}
      data-cta={developer ? "header_sign_in" : undefined} className="site-button" onClick={closeAccount}>Sign in</Link>
  );
}
