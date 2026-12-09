import Image from "next/image";
import Link from "next/link";
import { DEVELOPER_ORIGIN } from "@/lib/developer-host";
import { buildPublicMetadata, SITE_CONTACT_EMAIL } from "@/lib/seo";
import styles from "./AboutPage.module.css";

export const metadata = buildPublicMetadata({
  title: "About Us",
  description: "Learn how SupercarDash connects VIN-backed vehicle records and automotive intelligence for drivers, automakers, parts manufacturers, and retailers.",
  path: "/about",
});

const intelligence = [
  ["Knowledge intelligence", "Find the engineering references and catalog information that apply to the vehicle."],
  ["Computational intelligence", "Use automotive tools to calculate relationships such as clearance when the right inputs are available."],
  ["Evidence intelligence", "Check what the records establish and ask for a missing detail when it can change the answer."],
  ["Adaptive intelligence", "Capture verified outcomes so future inquiries can build on what was learned."],
] as const;

export default function AboutPage() {
  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <header className={styles.hero}>
          <div className={styles.heroImage}>
            <Image
              src="/images/garage-home-hero.png"
              alt="Red sports car parked in a garage"
              fill
              preload
              sizes="(max-width: 760px) calc((100vw - 32px) * 1.34), (max-width: 1212px) calc(100vw - 32px), 1180px"
            />
          </div>
          <div className={styles.heroCopy}>
            <h1>About SupercarDash</h1>
            <p className={styles.lede}>We build adaptive automotive intelligence for drivers and the businesses that support them.</p>
          </div>
        </header>

        <section className={styles.story} aria-labelledby="vehicle-heading">
          <h2 id="vehicle-heading">The vehicle comes first</h2>
          <p>A VIN gives us a starting point. Factory options, service history, and modifications help explain what the car needs and what fits. We bring the available records and confirmed details together to support maintenance, fitment, and repair decisions about that specific car.</p>
        </section>

        <div className={styles.audiences}>
          <section aria-labelledby="drivers-heading">
            <h2 id="drivers-heading">For drivers and enthusiasts</h2>
            <p>Build a VIN-backed digital garage, keep your vehicle records together, and connect with other enthusiasts through car profiles, clubs, and meets. The Mechanic Assistant helps you work through a symptom or a maintenance question.</p>
            <Link className={styles.textLink} href="/mechanic">Try the Mechanic Assistant <span aria-hidden="true">→</span></Link>
          </section>
          <section aria-labelledby="industry-heading">
            <h2 id="industry-heading">For the automotive industry</h2>
            <p>Automakers can use vehicle history to plan maintenance after the sale. Parts manufacturers can check catalog fitment, and retailers can turn compatible parts into draft quotes and carts.</p>
            <a className={styles.textLink} href={DEVELOPER_ORIGIN}>Explore the developer platform <span aria-hidden="true">↗</span></a>
          </section>
        </div>

        <section className={styles.approach} aria-labelledby="intelligence-heading">
          <h2 id="intelligence-heading">How our automotive intelligence works</h2>
          <dl className={styles.intelligence}>
            {intelligence.map(([heading, description]) => <div key={heading}><dt>{heading}</dt><dd>{description}</dd></div>)}
          </dl>
        </section>

        <section className={styles.contact} aria-labelledby="contact-heading">
          <div>
            <h2 id="contact-heading">Talk to our team</h2>
            <p>Get in touch about SupercarDash, an integration, or a pilot.</p>
          </div>
          <a className={styles.contactButton} href={`mailto:${SITE_CONTACT_EMAIL}`}>Email our team <span aria-hidden="true">↗</span></a>
        </section>
      </div>
    </main>
  );
}
