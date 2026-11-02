"use client";

import { useEffect, useState } from "react";
import { getMakerSlugFromHostname } from "@/lib/maker-sites/config";

export type ClubMakerHero = {
  makeSlug: string;
  makeName: string;
  imageUrl: string | null;
};

export default function ClubsHero({ heroes }: { heroes: ClubMakerHero[] }) {
  const [makerHero, setMakerHero] = useState<ClubMakerHero | null>(null);

  useEffect(() => {
    const makeSlug = getMakerSlugFromHostname(window.location.hostname);
    if (!makeSlug) return;
    const hero = heroes.find((candidate) => candidate.makeSlug === makeSlug) ?? null;
    if (hero) queueMicrotask(() => setMakerHero(hero));
  }, [heroes]);

  return (
    <section
      className="clubs-hero"
      style={makerHero?.imageUrl ? {
        backgroundImage: `linear-gradient(90deg, rgba(0,0,0,.9), rgba(0,0,0,.3)), url("${makerHero.imageUrl}")`,
      } : undefined}
    >
      <div>
        <span>{makerHero ? `${makerHero.makeName} Owner Clubs` : "Owner Clubs"}</span>
        <h1>Find your driver circle.</h1>
        <p>Build model-led car clubs, connect them to meets, and let verified garages become the social layer of SUPERCAR DASH.</p>
        <div className="clubs-hero-actions">
          <a href="#create-club" className="meets-primary-button">Start a Club</a>
          <a href="#club-grid" className="meets-secondary-button">Browse Clubs</a>
        </div>
      </div>
    </section>
  );
}
