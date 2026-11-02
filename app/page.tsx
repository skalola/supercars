import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { ClaimVinButton } from "@/components/garage/ClaimVinButton";
import { HomepageGarageSummary } from "@/components/garage/HomepageGarageSummary";
import { getHomepageSummary, type HomepageFeaturedGarage } from "@/lib/garage/homepage-summary";
import { buildPublicMetadata } from "@/lib/seo";

export const revalidate = 3_600;

export const metadata: Metadata = buildPublicMetadata({
  title: "Your Digital Garage",
  description: "Build, track, and share your real cars. Explore enthusiast garages, live vehicle market data, owner meets, and compatible parts.",
  path: "/",
  keywords: ["digital garage", "car collection tracker", "enthusiast car community", "supercar garage"],
});

export default async function HomePage() {
  const summary = await getHomepageSummary(null);

  return (
    <main className="garage-home">
      <section className="garage-home-hero">
        <Image
          src="/images/garage-home-hero.png?v=garage-2"
          alt=""
          fill
          priority
          sizes="100vw"
          className="garage-home-hero-image"
          unoptimized
        />
        <div className="garage-home-shade" aria-hidden="true" />

        <div className="garage-home-content">
          <div className="garage-home-copy">
            <p className="garage-home-eyebrow">SUPERCAR DASH</p>
            <h1>Your Digital Garage</h1>
            <p>Build, track, and share the story of your real cars.</p>
            <div className="garage-home-actions">
              <ClaimVinButton />
              <Link href="/meets" className="garage-home-secondary">
                Explore Meets
              </Link>
            </div>
          </div>

          <HomepageGarageSummary initialSummary={summary} />
        </div>
      </section>

      <section className="garage-home-lower" aria-label="Ownership discovery">
        <article className="garage-home-panel">
          <div>
            <span>Featured Garages</span>
            <Link href={summary.username ? `/garage/${summary.username}` : "/garage"}>View garage</Link>
          </div>
          <FeaturedGarageGrid garages={summary.featuredGarages} />
        </article>

        <article id="nearby-meets" className="garage-home-panel">
          <div>
            <span>Nearby Meets</span>
            <Link href="/meets">Host event</Link>
          </div>
          <Link href="/meets" className="garage-home-meet-card">
            <strong>Host a SUPERCAR DASH meet</strong>
            <p>Create a local drive, concours stop, or private garage night for nearby owners.</p>
          </Link>
        </article>
      </section>
    </main>
  );
}

function FeaturedGarageGrid({ garages }: { garages: HomepageFeaturedGarage[] }) {
  if (garages.length === 0) {
    return (
      <ClaimVinButton label="Claim your car to start a public garage" className="garage-home-empty-card" variant="empty" />
    );
  }

  return (
    <div className="garage-home-mini-grid">
      {garages.map((garage) => (
        <Link key={garage.id} href={garage.href} className="garage-home-featured-garage-card">
          <div className="garage-home-featured-lead">
            {garage.topCar.imageUrl ? (
              <Image src={garage.topCar.imageUrl} alt="" fill sizes="(max-width: 760px) 100vw, 260px" unoptimized />
            ) : null}
            <div>
              <span>{garage.totalCars} {garage.totalCars === 1 ? "car" : "cars"}</span>
              <strong>{garage.displayName}</strong>
              <p>{garage.topCar.label}</p>
            </div>
          </div>
          <div className="garage-home-featured-carousel" aria-label={`${garage.displayName} garage cars`}>
            {garage.carouselVehicles.slice(0, 6).map((vehicle) => (
              <span key={vehicle.id}>
                {vehicle.imageUrl ? (
                  <Image src={vehicle.imageUrl} alt="" fill sizes="72px" unoptimized />
                ) : null}
              </span>
            ))}
          </div>
        </Link>
      ))}
    </div>
  );
}
