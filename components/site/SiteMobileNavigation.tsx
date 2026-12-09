import Link from "next/link";
import type { NavigationLink, NavigationMake, NavigationModel } from "@/components/site/navigation-model";

type SiteMobileNavigationProps = {
  isOpen: boolean;
  isMakesOpen: boolean;
  isSignedIn: boolean;
  garageHref: string;
  myPartsHref: string;
  makerSiteActive: boolean;
  showAssistant: boolean;
  makerSlug: string | null;
  links: NavigationLink[];
  makes: NavigationMake[];
  models: NavigationModel[];
  modelLoadState: "idle" | "loading" | "ready" | "error";
  resolveSharedHref: (href: string) => string;
  onToggle: () => void;
  onToggleMakes: () => void;
  onNavigate: () => void;
};

export function SiteMobileNavigation({
  isOpen,
  isMakesOpen,
  isSignedIn,
  garageHref,
  myPartsHref,
  makerSiteActive,
  showAssistant,
  makerSlug,
  links,
  makes,
  models,
  modelLoadState,
  resolveSharedHref,
  onToggle,
  onToggleMakes,
  onNavigate,
}: SiteMobileNavigationProps) {
  return (
    <div className="site-mobile-menu">
      <button
        type="button"
        className="site-menu-button"
        aria-label={isOpen ? "Close navigation" : "Open navigation"}
        aria-expanded={isOpen}
        onClick={onToggle}
      >
        <span aria-hidden="true" />
        <span aria-hidden="true" />
        <span aria-hidden="true" />
      </button>
      <nav className={`site-mobile-nav${isOpen ? " is-open" : ""}`} aria-label="Mobile navigation" aria-hidden={!isOpen} inert={!isOpen}>
        {showAssistant && <Link className="site-nav-link site-mobile-assistant-link" href="/mechanic" prefetch={false} onClick={onNavigate}>Mechanic Assistant</Link>}
        {links.map((link) => link.label === "Garage" && isSignedIn ? (
          <div key={`${link.label}:${link.href}`} className="site-mobile-garage-group">
            <Link href={resolveSharedHref(garageHref)} className="site-nav-link" onClick={onNavigate}>Garage</Link>
            <Link href={resolveSharedHref(myPartsHref)} className="site-mobile-nav-child" onClick={onNavigate}>My Parts</Link>
          </div>
        ) : (
          <Link key={`${link.label}:${link.href}`} href={link.label === "Garage" ? resolveSharedHref(link.href) : link.href} className="site-nav-link" onClick={onNavigate}>
            {link.label}
          </Link>
        ))}
        <>
            <button type="button" className="site-mobile-makes-toggle" aria-expanded={isMakesOpen} aria-controls="site-mobile-makes" onClick={onToggleMakes}>
              {makerSiteActive ? "Models" : "Makes"}
              <span aria-hidden="true" />
            </button>
            <div id="site-mobile-makes" className={`site-mobile-makes${isMakesOpen ? " is-open" : ""}`}>
              {makerSiteActive ? models.map((model) => (
                <Link key={model.slug} href={`/models/${model.slug}`} onClick={onNavigate}>{model.name}</Link>
              )) : makes.map((maker) => (
                <a key={maker.slug} href={`https://${maker.hostname}`} onClick={onNavigate}>{maker.displayName}</a>
              ))}
              {makerSiteActive && modelLoadState === "loading" ? <span className="site-navigation-menu-status">Loading models…</span> : null}
              {makerSiteActive && modelLoadState === "error" ? <span className="site-navigation-menu-status">Models unavailable</span> : null}
              {makerSiteActive && modelLoadState === "ready" && makerSlug && models.length === 0 ? <span className="site-navigation-menu-status">No models available</span> : null}
            </div>
          </>
      </nav>
    </div>
  );
}
