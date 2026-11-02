import { unstable_cache } from "next/cache";
import { createCarClubAction } from "@/app/actions/clubs";
import { MAKER_SITE_CONFIGS } from "@/lib/maker-sites/config";
import { getCatalogMakeOptions } from "@/lib/makes/catalog";
import { prisma } from "@/lib/prisma";
import ClubLocationFields from "./ClubLocationFields";
import ClubLogoCropField from "./ClubLogoCropField";
import ClubModelSelector from "./ClubModelSelector";
import ClubDirectoryList, { type PublicClubListItem } from "./ClubDirectoryList";
import ClubsHero from "./ClubsHero";

export const revalidate = 300;

export default async function ClubsPage() {
  const clubsPromise = getPublicClubs();
  const makeOptionsPromise = getCatalogMakeOptions();
  const [clubs, makeOptions, makerHeroes] = await Promise.all([
    clubsPromise,
    makeOptionsPromise,
    getMakerClubHeroes(),
  ]);

  const publicClubs: PublicClubListItem[] = clubs.map((club) => {
      const makeNames = Array.from(new Set(club.models.map(({ model }) => model.make.name))).slice(0, 3);
      const modelNames = club.models.map(({ model }) => model.name).slice(0, 4);
      return {
        id: club.id,
        slug: club.slug,
        name: club.name,
        logoUrl: club.logoUrl,
        city: club.city || "",
        state: club.state || "",
        createdAt: serializeDate(club.createdAt),
        makeLabel: makeNames.length > 0 ? makeNames.join(", ") : "All makes",
        modelLabel: modelNames.length > 0 ? modelNames.join(", ") : "All models",
        memberCount: club._count.members,
        meetCount: club._count.meets,
      };
    });

  return (
    <main className="clubs-shell">
      <ClubsHero heroes={makerHeroes} />

      <section className="clubs-layout">
        <section className="club-list-section" aria-label="Existing clubs">
          <div className="club-list-title">
            <span>Existing Clubs</span>
            <strong>{publicClubs.length} active</strong>
          </div>
          <ClubDirectoryList clubs={publicClubs} />
        </section>

        <aside id="create-club" className="club-create-panel">
          <div className="meets-panel-title">
            <span>Creator Tools</span>
            <strong>Start a Club</strong>
          </div>
          <form action={createCarClubAction} className="club-form">
              <label>
                <span>Club Name</span>
                <input name="name" placeholder="Charlotte V10 Owners" required />
              </label>
              <ClubLocationFields />
              <input type="hidden" name="country" value="US" />
              <label>
                <span>Visibility</span>
                <select name="visibility" defaultValue="PUBLIC">
                  <option value="PUBLIC">Public</option>
                  <option value="PRIVATE">Private Approval</option>
                </select>
              </label>
              <ClubLogoCropField />
              <label>
                <span>Description</span>
                <textarea name="description" rows={4} placeholder="Model focus, meet style, and membership expectations." />
              </label>
              <ClubModelSelector makes={makeOptions} />
              <button type="submit">Create Club</button>
          </form>
        </aside>
      </section>
    </main>
  );
}

const getMakerClubHeroes = unstable_cache(
  async () => {
    const enabled = MAKER_SITE_CONFIGS.filter((config) => config.enabled);
    const models = await prisma.model.findMany({
      where: {
        make: { slug: { in: enabled.map((config) => config.slug) } },
        slug: { in: enabled.map((config) => config.flagshipModelSlug) },
      },
      select: {
        slug: true,
        make: { select: { name: true, slug: true } },
        images: { select: { url: true }, orderBy: [{ type: "asc" }, { createdAt: "asc" }], take: 1 },
      },
    });
    return enabled.map((config) => {
      const model = models.find((candidate) => candidate.make.slug === config.slug && candidate.slug === config.flagshipModelSlug);
      return { makeSlug: config.slug, makeName: config.displayName, imageUrl: model?.images[0]?.url ?? null };
    });
  },
  ["club-maker-heroes-v1"],
  { revalidate: 86_400, tags: ["model-catalog"] },
);

const getPublicClubs = unstable_cache(
  async () => prisma.carClub.findMany({
    where: {
      status: "ACTIVE",
      visibility: "PUBLIC",
    },
    select: {
      id: true,
      slug: true,
      name: true,
      logoUrl: true,
      city: true,
      state: true,
      createdAt: true,
      models: {
        select: {
          model: {
            select: {
              name: true,
              make: { select: { name: true } },
            },
          },
        },
        take: 6,
      },
      _count: {
        select: {
          members: { where: { status: "ACTIVE" } },
          meets: { where: { status: { in: ["PUBLISHED", "FULL"] } } },
        },
      },
    },
    orderBy: { createdAt: "asc" },
    take: 80,
  }).catch(() => []),
  ["public-club-directory-v1"],
  { revalidate: 300, tags: ["public-clubs"] },
);

function serializeDate(value: Date | string) {
  return value instanceof Date ? value.toISOString() : value;
}
