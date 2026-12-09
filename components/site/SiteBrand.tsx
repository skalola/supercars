import Image from "next/image";

type SiteBrandProps = {
  makerSite: { hostname: string; displayName: string } | null;
  mainSiteHref: string;
  onNavigate: () => void;
};

export function SiteBrand({ makerSite, mainSiteHref, onNavigate }: SiteBrandProps) {
  return (
    <div className="site-brand-lockup">
      <a
        href={mainSiteHref}
        className="site-brand"
        aria-label="SUPERCAR DASH main site"
        onClick={onNavigate}
      >
        <Image src="/images/supercar-dash-wordmark.svg" alt="" width={360} height={78} loading="eager" unoptimized />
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
