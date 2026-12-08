import Link from "next/link";
import type { NavigationLink, NavigationMake } from "@/components/site/navigation-model";

type SiteMobileNavigationProps = {
  isOpen: boolean;
  isMakesOpen: boolean;
  isSignedIn: boolean;
  garageHref: string;
  myPartsHref: string;
  makerSiteActive: boolean;
  links: NavigationLink[];
  makes: NavigationMake[];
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
  links,
  makes,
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
      <nav className={`site-mobile-nav${isOpen ? " is-open" : ""}`} aria-label="Mobile navigation" aria-hidden={!isOpen}>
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
        {!makerSiteActive ? (
          <>
            <button type="button" className="site-mobile-makes-toggle" aria-expanded={isMakesOpen} aria-controls="site-mobile-makes" onClick={onToggleMakes}>
              Makes
              <span aria-hidden="true" />
            </button>
            <div id="site-mobile-makes" className={`site-mobile-makes${isMakesOpen ? " is-open" : ""}`}>
              {makes.map((maker) => (
                <a key={maker.slug} href={`https://${maker.hostname}`} onClick={onNavigate}>{maker.displayName}</a>
              ))}
            </div>
          </>
        ) : null}
      </nav>
    </div>
  );
}
