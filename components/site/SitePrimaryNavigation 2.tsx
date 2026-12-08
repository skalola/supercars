import Link from "next/link";
import type { RefObject } from "react";
import type { NavigationLink, NavigationMake } from "@/components/site/navigation-model";

type SitePrimaryNavigationProps = {
  isSignedIn: boolean;
  isGarageOpen: boolean;
  isMakesOpen: boolean;
  garageHref: string;
  myPartsHref: string;
  makerSiteActive: boolean;
  links: NavigationLink[];
  makes: NavigationMake[];
  garageRef: RefObject<HTMLDivElement | null>;
  makesRef: RefObject<HTMLDivElement | null>;
  resolveSharedHref: (href: string) => string;
  onToggleGarage: () => void;
  onToggleMakes: () => void;
  onNavigate: () => void;
};

export function SitePrimaryNavigation({
  isSignedIn,
  isGarageOpen,
  isMakesOpen,
  garageHref,
  myPartsHref,
  makerSiteActive,
  links,
  makes,
  garageRef,
  makesRef,
  resolveSharedHref,
  onToggleGarage,
  onToggleMakes,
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
      {!makerSiteActive ? (
        <div ref={makesRef} className={`site-makes-menu${isMakesOpen ? " is-open" : ""}`}>
          <button type="button" className="site-nav-link site-makes-toggle" aria-haspopup="menu" aria-expanded={isMakesOpen} onClick={onToggleMakes}>
            Makes
            <span aria-hidden="true" />
          </button>
          <div className="site-makes-dropdown" role="menu" aria-label="Vehicle makes">
            {makes.map((maker) => (
              <a key={maker.slug} href={`https://${maker.hostname}`} role="menuitem" onClick={onNavigate}>{maker.displayName}</a>
            ))}
          </div>
        </div>
      ) : null}
    </nav>
  );
}
