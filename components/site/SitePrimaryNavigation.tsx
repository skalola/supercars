import Link from "next/link";
import type { RefObject } from "react";
import type { NavigationLink, NavigationMake, NavigationModel } from "@/components/site/navigation-model";

type SitePrimaryNavigationProps = {
  isSignedIn: boolean;
  isGarageOpen: boolean;
  isMakesOpen: boolean;
  garageHref: string;
  myPartsHref: string;
  makerSiteActive: boolean;
  makerSlug: string | null;
  links: NavigationLink[];
  makes: NavigationMake[];
  models: NavigationModel[];
  modelLoadState: "idle" | "loading" | "ready" | "error";
  garageRef: RefObject<HTMLDivElement | null>;
  makesRef: RefObject<HTMLDivElement | null>;
  resolveSharedHref: (href: string) => string;
  onToggleGarage: () => void;
  onToggleMakes: () => void;
  onPrepareModels: () => void;
  onNavigate: () => void;
};

export function SitePrimaryNavigation({
  isSignedIn,
  isGarageOpen,
  isMakesOpen,
  garageHref,
  myPartsHref,
  makerSiteActive,
  makerSlug,
  links,
  makes,
  models,
  modelLoadState,
  garageRef,
  makesRef,
  resolveSharedHref,
  onToggleGarage,
  onToggleMakes,
  onPrepareModels,
  onNavigate,
}: SitePrimaryNavigationProps) {
  return (
    <nav className="site-nav" aria-label="Primary navigation">
      {links.map((link) => link.label === "Garage" && isSignedIn ? (
        <div ref={garageRef} key={`${link.label}:${link.href}`} className={`site-garage-menu${isGarageOpen ? " is-open" : ""}`}>
          <Link href={resolveSharedHref(garageHref)} className="site-nav-link" onClick={onNavigate}>Garage</Link>
          <button type="button" className="site-garage-toggle" aria-label="Open Garage menu" aria-haspopup="menu" aria-expanded={isGarageOpen} onClick={onToggleGarage}>
            <span aria-hidden="true" />
          </button>
          <div className="site-garage-dropdown" role="menu" aria-label="Garage menu">
            <Link href={resolveSharedHref(garageHref)} role="menuitem" onClick={onNavigate}>My Garage</Link>
            <Link href={resolveSharedHref(myPartsHref)} role="menuitem" onClick={onNavigate}>My Parts</Link>
          </div>
        </div>
      ) : (
        <Link key={`${link.label}:${link.href}`} href={link.label === "Garage" ? resolveSharedHref(link.href) : link.href} className="site-nav-link">
          {link.label}
        </Link>
      ))}
      <div ref={makesRef} className={`site-makes-menu${isMakesOpen ? " is-open" : ""}`} onPointerEnter={makerSiteActive ? onPrepareModels : undefined}>
          <button type="button" className="site-nav-link site-makes-toggle" aria-haspopup="menu" aria-expanded={isMakesOpen} onClick={onToggleMakes} onFocus={makerSiteActive ? onPrepareModels : undefined}>
            {makerSiteActive ? "Models" : "Makes"}
            <span aria-hidden="true" />
          </button>
          <div className="site-makes-dropdown" role="menu" aria-label={makerSiteActive ? "Vehicle models" : "Vehicle makes"}>
            {makerSiteActive ? models.map((model) => (
              <Link key={model.slug} href={`/models/${model.slug}`} role="menuitem" onClick={onNavigate}>{model.name}</Link>
            )) : makes.map((maker) => (
              <a key={maker.slug} href={`https://${maker.hostname}`} role="menuitem" onClick={onNavigate}>{maker.displayName}</a>
            ))}
            {makerSiteActive && modelLoadState === "loading" ? <span className="site-navigation-menu-status">Loading models…</span> : null}
            {makerSiteActive && modelLoadState === "error" ? <span className="site-navigation-menu-status">Models unavailable</span> : null}
            {makerSiteActive && modelLoadState === "ready" && makerSlug && models.length === 0 ? <span className="site-navigation-menu-status">No models available</span> : null}
          </div>
        </div>
    </nav>
  );
}
