import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MeetHostCancel, MeetHostTools, MeetPhotoUpload, MeetPrivateLocation } from "@/components/meets/MeetViewerControls";
import { projectContiguousUsToPercent } from "@/lib/maps/us-projection";
import { getMeetTypeBadgeClass, normalizeMeetType } from "@/lib/meets/meet-types";
import { absoluteUrl, buildPublicMetadata, privateMetadata, safeJsonLd, SITE_NAME } from "@/lib/seo";
import { CountryMapGraphic } from "../CountryMapGraphic";
import { getMeetBySlug } from "../meet-data";

export const revalidate = 300;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const meet = await getMeetBySlug(slug);
  if (!meet || meet.status === "Invite Only" || meet.status === "Cancelled") return privateMetadata;

  return buildPublicMetadata({
    title: `${meet.title} | ${meet.city}, ${meet.state}`,
    description: `${meet.type} in ${meet.city}, ${meet.state} on ${meet.dateLabel}. ${meet.description}`.slice(0, 160),
    path: `/meets/${slug}`,
    image: meet.heroImage,
    type: "article",
    keywords: [meet.title, `${meet.city} car meet`, meet.type, ...meet.allowedMakes.slice(0, 5)],
  });
}

export default async function MeetDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const meet = await getMeetBySlug(slug);

  if (!meet) {
    notFound();
  }

  const mapPoint = meet.latitude !== null && meet.longitude !== null
    ? projectContiguousUsToPercent(meet.latitude, meet.longitude)
    : { x: meet.mapX, y: meet.mapY };
  const eventJsonLd = meet.status === "Invite Only" ? null : {
    "@context": "https://schema.org",
    "@type": "Event",
    name: meet.title,
    description: meet.description,
    startDate: meet.startsAt,
    eventStatus: meet.status === "Cancelled"
      ? "https://schema.org/EventCancelled"
      : "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    image: [absoluteUrl(meet.heroImage)],
    location: {
      "@type": "Place",
      name: meet.locationName,
      address: {
        "@type": "PostalAddress",
        addressLocality: meet.city,
        addressRegion: meet.state,
        addressCountry: "US",
      },
    },
    organizer: {
      "@type": "Organization",
      name: meet.club?.name || SITE_NAME,
      url: meet.club ? absoluteUrl(`/clubs/${meet.club.slug}`) : absoluteUrl("/meets"),
    },
  };

  return (
    <main className="meet-detail-shell">
      {eventJsonLd ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(eventJsonLd) }} /> : null}
      <section className="meet-detail-hero">
        <div className="meet-detail-hero-copy">
          <Link href="/meets" className="meet-back-link">
            &lt; Back to Meets
          </Link>
          <span className={`meet-type-badge ${getMeetTypeBadgeClass(meet.type)}`}>{normalizeMeetType(meet.type)}</span>
          <h1>{meet.title}</h1>
          <p>{meet.description}</p>
          <div className="meet-detail-actions">
            <Link href="#cars" className="meets-primary-button">
              Cars Attending
            </Link>
          </div>
          {meet.club ? (
            <Link href={`/clubs/${meet.club.slug}`} className="meet-club-hero-badge">
              <span>Hosted by Club</span>
              <strong>{meet.club.name}</strong>
            </Link>
          ) : null}
        </div>
        <aside className="meet-status-card">
          <span>{meet.status}</span>
          <strong>
            {meet.dateLabel} · {meet.timeLabel}
          </strong>
          <p>
            {meet.city}, {meet.state}
          </p>
          {meet.id ? <MeetHostCancel slug={meet.slug} meetId={meet.id} meetTitle={meet.title} /> : null}
        </aside>
      </section>

      <section className="meet-detail-layout">
        <article className="meet-info-panel">
          <div className="meets-panel-title">
            <span>Location</span>
            <strong>{meet.locationName}</strong>
          </div>
          <div className="meet-location-map">
            <CountryMapGraphic countryCode="US">
              <span
                className="meet-location-pin"
                style={{ left: `${mapPoint.x}%`, top: `${mapPoint.y}%` }}
                aria-label={`${meet.title} in ${meet.city}, ${meet.state}`}
              />
            </CountryMapGraphic>
          </div>
          <MeetPrivateLocation slug={meet.slug} publicLocation={meet.locationDetail} />
          <div className="meet-info-grid">
            <div>
              <span>Host</span>
              <strong>{meet.host}</strong>
            </div>
            {meet.club ? (
              <div>
                <span>Club</span>
                <strong>
                  <Link href={`/clubs/${meet.club.slug}`}>{meet.club.name}</Link>
                </strong>
              </div>
            ) : null}
            <div>
              <span>Expected Cars</span>
              <strong>{meet.expectedCars}</strong>
            </div>
            <div>
              <span>Allowed Makes</span>
              <strong>{meet.allowedMakes.join(" · ")}</strong>
            </div>
          </div>
        </article>

        <article id="cars" className="meet-cars-panel">
          <div className="meets-panel-title">
            <span>Roll Call</span>
            <strong>Cars Attending</strong>
          </div>
          <div className="meet-car-grid">
            {meet.cars.map((car) => (
              <Link key={`${car.owner}:${car.name}`} href={car.ownerHref} className="meet-car-card">
                <div className="meet-car-image" style={{ backgroundImage: `url("${car.image}")` }} />
                <div>
                  <span>{car.owner}</span>
                  <strong>{car.name}</strong>
                </div>
              </Link>
            ))}
          </div>
        </article>

        <MeetHostTools slug={meet.slug} />

        <article id="photos" className="meet-photos-panel">
          <div className="meets-panel-title">
            <span>Event History</span>
            <strong>Photo Gallery</strong>
          </div>

          {meet.photos.length > 0 ? (
            <div className="meet-photo-grid">
              {meet.photos.map((photo) => (
                <figure key={photo.id} className="meet-photo-card">
                  <div className="meet-photo-image" style={{ backgroundImage: `url("${photo.url}")` }} />
                  <figcaption>
                    <span>{photo.owner}</span>
                    {photo.vehicleHref && photo.vehicleLabel ? (
                      <Link href={photo.vehicleHref}>{photo.vehicleLabel}</Link>
                    ) : null}
                    {photo.caption ? <p>{photo.caption}</p> : null}
                  </figcaption>
                </figure>
              ))}
            </div>
          ) : (
            <p className="meet-empty-note">
              {meet.status === "Completed"
                ? "No photos have been added yet."
                : "Photo history opens when the meet is completed."}
            </p>
          )}

          {meet.id ? <MeetPhotoUpload slug={meet.slug} meetId={meet.id} completed={meet.status === "Completed"} /> : null}
        </article>
      </section>
    </main>
  );
}
