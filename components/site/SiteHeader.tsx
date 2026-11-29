"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { SiteAccountNavigation } from "@/components/site/SiteAccountNavigation";
import { SiteBrand } from "@/components/site/SiteBrand";
import { SiteMobileNavigation } from "@/components/site/SiteMobileNavigation";
import { SitePrimaryNavigation } from "@/components/site/SitePrimaryNavigation";
import { appendGarageTab, navigationMakes, primaryNavigationLinks, secondaryNavigationLinks } from "@/components/site/navigation-model";
import { getMakerSiteConfig, getMakerSlugFromHostname } from "@/lib/maker-sites/config";

export type SiteHeaderProps = {
  isSignedIn: boolean;
  isAdmin: boolean;
  userLabel: string;
  profileHref: string;
  garageHref: string;
  trackersHref?: string | null;
  profileImageUrl?: string | null;
};

const subscribeToHostname = () => () => undefined;

function getCurrentMakerSlug() {
  return getMakerSlugFromHostname(window.location.hostname);
}

export function SiteHeader({ isSignedIn, isAdmin, userLabel, profileHref, garageHref, trackersHref, profileImageUrl }: SiteHeaderProps) {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isMobileMakesOpen, setIsMobileMakesOpen] = useState(false);
  const [isMakesOpen, setIsMakesOpen] = useState(false);
  const [isGarageOpen, setIsGarageOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const makerSlug = useSyncExternalStore(subscribeToHostname, getCurrentMakerSlug, () => null);
  const makerSite = makerSlug ? getMakerSiteConfig(makerSlug) : null;
  const mainSiteOrigin = makerSite ? getMainSiteOrigin() : null;
  const resolveSharedHref = (href: string) => mainSiteOrigin && href.startsWith("/") ? `${mainSiteOrigin}${href}` : href;
  const accountRef = useRef<HTMLDivElement | null>(null);
  const makesRef = useRef<HTMLDivElement | null>(null);
  const garageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (!accountRef.current?.contains(event.target as Node)) setIsAccountOpen(false);
      if (!makesRef.current?.contains(event.target as Node)) setIsMakesOpen(false);
      if (!garageRef.current?.contains(event.target as Node)) setIsGarageOpen(false);
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setIsMobileOpen(false);
      setIsMobileMakesOpen(false);
      setIsMakesOpen(false);
      setIsGarageOpen(false);
      setIsAccountOpen(false);
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const closeMenus = () => {
    setIsMobileOpen(false);
    setIsMobileMakesOpen(false);
    setIsMakesOpen(false);
    setIsGarageOpen(false);
    setIsAccountOpen(false);
  };
  const myPartsHref = appendGarageTab(garageHref, "partsForSale");

  return (
    <header className="site-header">
      <SiteBrand makerSite={makerSite} onNavigate={closeMenus} />
      <SiteMobileNavigation
        isOpen={isMobileOpen}
        isMakesOpen={isMobileMakesOpen}
        isSignedIn={isSignedIn}
        garageHref={garageHref}
        myPartsHref={myPartsHref}
        makerSiteActive={Boolean(makerSite)}
        links={[...primaryNavigationLinks, ...secondaryNavigationLinks]}
        makes={navigationMakes}
        resolveSharedHref={resolveSharedHref}
        onToggle={() => setIsMobileOpen((open) => !open)}
        onToggleMakes={() => setIsMobileMakesOpen((open) => !open)}
        onNavigate={closeMenus}
      />
      <SitePrimaryNavigation
        isSignedIn={isSignedIn}
        isGarageOpen={isGarageOpen}
        isMakesOpen={isMakesOpen}
        garageHref={garageHref}
        myPartsHref={myPartsHref}
        makerSiteActive={Boolean(makerSite)}
        links={primaryNavigationLinks}
        makes={navigationMakes}
        garageRef={garageRef}
        makesRef={makesRef}
        resolveSharedHref={resolveSharedHref}
        onToggleGarage={() => setIsGarageOpen((open) => !open)}
        onToggleMakes={() => setIsMakesOpen((open) => !open)}
        onNavigate={closeMenus}
      />
      <SiteAccountNavigation
        isSignedIn={isSignedIn}
        isAdmin={isAdmin}
        isOpen={isAccountOpen}
        userLabel={userLabel}
        profileHref={profileHref}
        garageHref={garageHref}
        trackersHref={trackersHref}
        profileImageUrl={profileImageUrl}
        secondaryLinks={secondaryNavigationLinks}
        accountRef={accountRef}
        resolveSharedHref={resolveSharedHref}
        onToggle={() => setIsAccountOpen((open) => !open)}
        onNavigate={closeMenus}
      />
    </header>
  );
}

function getMainSiteOrigin() {
  const port = window.location.port ? `:${window.location.port}` : "";
  return window.location.hostname.endsWith(".localhost")
    ? `${window.location.protocol}//localhost${port}`
    : "https://supercardash.com";
}
