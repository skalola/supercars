import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { cache, type CSSProperties } from "react";
import { prisma } from "@/lib/prisma";
import GarageClubBadges from "../GarageClubBadges";
import { getGarageDashboardData } from "../garage-data";
import { buildPublicMetadata, humanizeSlug, privateMetadata } from "@/lib/seo";
import { getGaragePartListings } from "@/lib/parts/user-part-marketplace";
import { GarageOwnerActions, GarageOwnerDashboard } from "@/components/garage/GarageOwnerExperience";

type UserGaragePageProps = { params: Promise<{ username: string }> };

export const revalidate = 300;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: UserGaragePageProps): Promise<Metadata> {
  const { username } = await params;
  const pageData = await getPublicGaragePageData(username);
  if (!pageData) return privateMetadata;
  const { user, dashboard } = pageData;
  const displayName = user.name || user.username || humanizeSlug(username);
  const topCar = dashboard.claimedVehicles[0];
  const topCarLabel = topCar ? `${topCar.year} ${topCar.makeName} ${topCar.modelName}` : null;
  const totalCars = dashboard.garageStats.totalCars;

  return buildPublicMetadata({
    title: `${displayName}'s Digital Garage`,
    description: `${displayName}'s public enthusiast garage${topCarLabel ? ` featuring a ${topCarLabel}` : ""}. Explore ${totalCars} ${totalCars === 1 ? "car" : "cars"}, club badges, and ownership activity.`,
    path: `/garage/${encodeURIComponent(username)}`,
    image: topCar?.image || user.image,
    keywords: [`${displayName} garage`, "digital car collection", topCarLabel || "enthusiast cars"],
  });
}

export default async function UserGaragePage({ params }: UserGaragePageProps) {
  const { username } = await params;
  const pageData = await getPublicGaragePageData(username);
  if (!pageData) {
    return (
      <main className="garage-page-shell">
        <section className="garage-empty-panel">
          <div className="garage-page-eyebrow">Garage</div>
          <h2>Garage not found</h2>
          <p>The requested garage does not exist.</p>
          <Link href="/">Return home</Link>
        </section>
      </main>
    );
  }
  const { user, dashboard, partListings } = pageData;
  const {
    claimedVehicles,
    savedVehicles,
    previousVehicles,
    garageStats,
    serviceWatch,
    recentActivity,
    clubSummary,
  } = dashboard;
  const publicUsername = user.username || username;
  const displayName = user.name || user.username || humanizeSlug(username);
  const garageHandle = user.username ? `@${user.username}` : "SUPERCAR DASH member";
  const garageLocation = getGarageLocation(clubSummary);
  const heroClaimedVehicle = claimedVehicles[0] || null;
  const heroSavedVehicle = savedVehicles[0] || null;
  const isVerifiedGarage = Boolean(user.emailVerified || claimedVehicles.length > 0);
  const heroVehicleLabel = heroClaimedVehicle
    ? `${heroClaimedVehicle.year} ${heroClaimedVehicle.makeName} ${heroClaimedVehicle.modelName}`
    : heroSavedVehicle
      ? `${heroSavedVehicle.makeName} ${heroSavedVehicle.modelName}`
      : "Public garage";
  const heroImage = heroClaimedVehicle?.image || heroSavedVehicle?.image || "/images/garage-home-hero.png?v=garage-2";
  const heroStyle = {
    "--garage-profile-hero-image": `url("${heroImage}")`,
  } as CSSProperties;

  return (
    <main className="garage-page-shell garage-profile-page">
      <section className="garage-profile-hero" style={heroStyle}>
        <div className="garage-profile-hero-shade" aria-hidden="true" />
        <div className="garage-profile-identity">
          <div className="garage-profile-avatar">
            {user.image ? <Image src={user.image} alt="" width={96} height={96} unoptimized /> : <span>{displayName?.slice(0, 1).toUpperCase()}</span>}
          </div>
          <div>
            <div className="garage-page-eyebrow">Profile Garage</div>
            <h1>
              <span>{displayName}&apos;s Garage</span>
              {isVerifiedGarage ? <span className="garage-verified-badge" aria-label="Verified garage" /> : null}
            </h1>
            <div className="garage-profile-meta">
              <span>{garageHandle}</span>
              {garageLocation ? <span className="garage-location-chip"><span aria-hidden="true" />{garageLocation}</span> : null}
              <span>{heroVehicleLabel}</span>
            </div>
          </div>
          <GarageClubBadges clubs={clubSummary} />
        </div>

        <div className="garage-page-stats garage-profile-stats" aria-label="Garage summary">
          <GarageStatCell href="#garage-collection" label="Total Collection Value" value={garageStats.totalCollectionValue} detail="Owned collection" />
          <GarageStatCell href="#garage-collection" label="Cars Owned" value={garageStats.totalCars.toLocaleString()} detail="View all cars" />
          <GarageStatCell href={garageStats.mostValuableHref} label="Most Valuable" value={garageStats.mostValuable} detail={garageStats.mostValuableLabel} />
          <GarageStatCell href={garageStats.fastestCarHref} label="Fastest Car (HP)" value={garageStats.fastestCar} detail={garageStats.fastestCarPower} />
        </div>

        <GarageOwnerActions username={publicUsername} displayName={displayName} />
      </section>
      <GarageOwnerDashboard
        username={publicUsername}
        claimedVehicles={claimedVehicles}
        savedVehicles={savedVehicles}
        previousVehicles={previousVehicles}
        publicPartListings={partListings}
        serviceWatch={serviceWatch}
        recentActivity={recentActivity}
      />
    </main>
  );
}

const getPublicGaragePageData = cache(async (username: string) => {
  const user = await prisma.user.findUnique({
    where: { username },
    select: { id: true, username: true, name: true, image: true, emailVerified: true },
  });
  if (!user) return null;

  const [dashboard, partListings] = await Promise.all([
    getGarageDashboardData(user.id, false),
    getGaragePartListings(user.id, false),
  ]);
  return { user, dashboard, partListings };
});

function getGarageLocation(clubs: { location: string }[]) {
  const location = clubs.find((club) => club.location && club.location !== "Location pending")?.location;
  return location || null;
}

function GarageStatCell({ href, label, value, detail }: { href: string | null; label: string; value: string; detail: string }) {
  const content = (
    <>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </>
  );

  return href ? (
    <Link href={href} className="garage-stat-link">
      {content}
    </Link>
  ) : (
    <article>{content}</article>
  );
}
