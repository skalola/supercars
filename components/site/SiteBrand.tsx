import { SiteEmblem } from "@/components/site/SiteEmblem";

type SiteBrandProps = {
  makerSite: { hostname: string; displayName: string } | null;
  mainSiteHref?: string;
  onNavigate: () => void;
};

export function SiteBrand({ makerSite, mainSiteHref = makerSite ? "https://supercardash.com" : "/", onNavigate }: SiteBrandProps) {
  return (
    <div className="site-brand-lockup">
      <a
        href={mainSiteHref}
        className="site-brand"
        aria-label="SUPERCAR DASH main site"
        onClick={onNavigate}
      >
        <SiteEmblem />
      </a>
      {makerSite ? (
        <a
          className="site-maker-badge"
          href={`https://${makerSite.hostname}`}
          aria-label={`${makerSite.displayName} home`}
          onClick={onNavigate}
        >
          {makerSite.displayName}
        </a>
      ) : null}
    </div>
  );
}
