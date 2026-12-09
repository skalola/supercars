"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { SiteAccountNavigation } from "@/components/site/SiteAccountNavigation";
import { SiteBrand } from "@/components/site/SiteBrand";
import { SiteEmblem } from "@/components/site/SiteEmblem";
import { SiteMobileNavigation } from "@/components/site/SiteMobileNavigation";
import { SitePrimaryNavigation } from "@/components/site/SitePrimaryNavigation";
import { appendGarageTab, navigationMakes, primaryNavigationLinks, secondaryNavigationLinks } from "@/components/site/navigation-model";
import { isDeveloperHostname } from "@/lib/developer-host";
import { getMakerSiteConfig, getMakerSlugFromHostname } from "@/lib/maker-sites/config";
import { fetchCatalogModelsByMakeSlug } from "@/lib/makes/client";
import type { NavigationModel } from "@/components/site/navigation-model";

export type SiteHeaderProps = {
  userId: string | null;
  isSignedIn: boolean;
  isAdmin: boolean;
  userLabel: string;
  profileHref: string;
  garageHref: string;
  trackersHref?: string | null;
  profileImageUrl?: string | null;
};

const subscribeToHostname = () => () => undefined;

function getCurrentHostname() {
  return window.location.hostname;
}

export function SiteHeader({ userId, isSignedIn, isAdmin, userLabel, profileHref, garageHref, trackersHref, profileImageUrl }: SiteHeaderProps) {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isMobileMakesOpen, setIsMobileMakesOpen] = useState(false);
  const [isMakesOpen, setIsMakesOpen] = useState(false);
  const [isGarageOpen, setIsGarageOpen] = useState(false);
  const [makerModels, setMakerModels] = useState<NavigationModel[]>([]);
  const [modelLoadState, setModelLoadState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const hostname = useSyncExternalStore(subscribeToHostname, getCurrentHostname, () => "");
  const makerSlug = getMakerSlugFromHostname(hostname);
  const makerSite = makerSlug ? getMakerSiteConfig(makerSlug) : null;
  const developerSite = isDeveloperHostname(hostname);
  const showAssistant = !makerSite && !developerSite;
  const mainSiteOrigin = makerSite ? getMainSiteOrigin() : null;
  const mainSiteHref = developerSite ? getMainSiteOrigin() : mainSiteOrigin ?? "/";
  const resolveSharedHref = (href: string) => mainSiteOrigin && href.startsWith("/") ? `${mainSiteOrigin}${href}` : href;
  const makesRef = useRef<HTMLDivElement | null>(null);
  const garageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (!makesRef.current?.contains(event.target as Node)) setIsMakesOpen(false);
      if (!garageRef.current?.contains(event.target as Node)) setIsGarageOpen(false);
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setIsMobileOpen(false);
      setIsMobileMakesOpen(false);
      setIsMakesOpen(false);
      setIsGarageOpen(false);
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
  };
  const myPartsHref = appendGarageTab(garageHref, "partsForSale");

  function loadMakerModels() {
    if (!makerSlug || modelLoadState === "loading" || modelLoadState === "ready" || makerModels.length > 0) return;
    setModelLoadState("loading");
    fetchCatalogModelsByMakeSlug(makerSlug)
      .then((models) => {
        setMakerModels(models.flatMap((model) => model.slug ? [{ slug: model.slug, name: model.name }] : []));
        setModelLoadState("ready");
      })
      .catch(() => setModelLoadState("error"));
  }

  function toggleDesktopVehicleMenu() {
    if (!isMakesOpen) loadMakerModels();
    setIsMakesOpen((open) => !open);
  }

  function toggleMobileVehicleMenu() {
    if (!isMobileMakesOpen) loadMakerModels();
    setIsMobileMakesOpen((open) => !open);
  }

  return (
    <header className={`site-header${showAssistant ? " site-header-with-assistant" : ""}`}>
      <div className="site-header-start">
        <a className="site-header-emblem" href={mainSiteHref} aria-label="SupercarDash home" onClick={closeMenus}>
          <SiteEmblem />
        </a>
        <SiteMobileNavigation
          isOpen={isMobileOpen}
          isMakesOpen={isMobileMakesOpen}
          isSignedIn={isSignedIn}
          garageHref={garageHref}
          myPartsHref={myPartsHref}
          makerSiteActive={Boolean(makerSite)}
          showAssistant={showAssistant}
          makerSlug={makerSlug}
          links={[...primaryNavigationLinks, ...secondaryNavigationLinks]}
          makes={navigationMakes}
          models={makerModels}
          modelLoadState={modelLoadState}
          resolveSharedHref={resolveSharedHref}
          onToggle={() => setIsMobileOpen((open) => !open)}
          onToggleMakes={toggleMobileVehicleMenu}
          onNavigate={closeMenus}
        />
        <SitePrimaryNavigation
          isSignedIn={isSignedIn}
          isGarageOpen={isGarageOpen}
          isMakesOpen={isMakesOpen}
          garageHref={garageHref}
          myPartsHref={myPartsHref}
          makerSiteActive={Boolean(makerSite)}
          makerSlug={makerSlug}
          links={primaryNavigationLinks}
          makes={navigationMakes}
          models={makerModels}
          modelLoadState={modelLoadState}
          garageRef={garageRef}
          makesRef={makesRef}
          resolveSharedHref={resolveSharedHref}
          onToggleGarage={() => setIsGarageOpen((open) => !open)}
          onToggleMakes={toggleDesktopVehicleMenu}
          onPrepareModels={loadMakerModels}
          onNavigate={closeMenus}
        />
      </div>
      <SiteBrand makerSite={makerSite} mainSiteHref={mainSiteHref} onNavigate={closeMenus} />
      <SiteAccountNavigation
        userId={userId}
        isSignedIn={isSignedIn}
        isAdmin={isAdmin}
        userLabel={userLabel}
        profileHref={profileHref}
        garageHref={garageHref}
        trackersHref={trackersHref}
        profileImageUrl={profileImageUrl}
        secondaryLinks={secondaryNavigationLinks}
        showAssistant={showAssistant}
        resolveSharedHref={resolveSharedHref}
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
