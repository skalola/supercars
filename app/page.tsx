import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { HomepageVehicleLookup } from "@/components/home/HomepageVehicleLookup";
import mechanicStyles from "@/components/mechanic-assistant/mechanic-assistant.module.css";
import { getCatalogMakeOptions } from "@/lib/makes/catalog";
import { buildPublicMetadata } from "@/lib/seo";

export const revalidate = 3_600;

export const metadata: Metadata = buildPublicMetadata({
  title: "Your Digital Garage",
  description: "Build, track, and share your real cars. Explore enthusiast garages, live vehicle market data, owner meets, and compatible parts.",
  path: "/",
  keywords: ["digital garage", "car collection tracker", "enthusiast car community", "supercar garage"],
});

export default async function HomePage() {
  const makes = await getCatalogMakeOptions();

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

        <div className="garage-home-content garage-home-content-lookup">
          <HomepageVehicleLookup makes={makes} />
          <Link href="/mechanic" className={mechanicStyles.homeCta}>Ask the Mechanic Assistant</Link>
        </div>
      </section>
    </main>
  );
}
