import { randomBytes, scryptSync } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { getE2eEnvironment } from "./environment";

export const PASSWORD = "E2e-only-password-2026!";
export const USERS = {
  owner: { id: "e2e-owner-a", email: "owner-a@supercardash.example", username: "e2e_owner_a", name: "E2E Owner A", role: "USER" },
  member: { id: "e2e-member-b", email: "member-b@supercardash.example", username: "e2e_member_b", name: "E2E Member B", role: "USER" },
  onboarding: { id: "e2e-onboarding", email: "onboarding@supercardash.example", username: null, name: "E2E New Member", role: "USER" },
  revokedAdmin: { id: "e2e-admin-revoked", email: "revoked-admin@supercardash.example", username: "e2e_admin_revoked", name: "E2E Revoked Admin", role: "ADMIN" },
  deletedAdmin: { id: "e2e-admin-deleted", email: "deleted-admin@supercardash.example", username: "e2e_admin_deleted", name: "E2E Deleted Admin", role: "ADMIN" },
} as const;

export const OWNER_VIN = "ZFF00000000000001";
export const MEMBER_VIN = "ZHW00000000000002";
export const PRIVATE_DRAFT = "E2E private draft from owner A";
export const PRIVATE_DOCUMENT_ID = "e2e-owner-private-document";
export const CLUB_ID = "e2e-default-club";
export const ONBOARDING_USERNAME = "e2e_new_garage";

export function fixtureDatabase() {
  const { databaseUrl } = getE2eEnvironment();
  return new PrismaClient({ datasources: { db: { url: databaseUrl } } });
}

export async function seedE2eFixtures() {
  const prisma = fixtureDatabase();
  try {
    // These are ordinary password hashes understood by the existing credentials provider.
    // No runtime bypass, synthetic JWT, or production-only test account is introduced.
    const salt = randomBytes(18).toString("base64url");
    const hash = scryptSync(PASSWORD, salt, 64, { N: 16_384, r: 8, p: 1, maxmem: 32 * 1024 * 1024 });
    const passwordHash = `scrypt$16384$8$1$${salt}$${hash.toString("base64url")}`;

    for (const user of Object.values(USERS)) {
      await prisma.user.upsert({
        where: { id: user.id },
        create: { ...user, passwordHash },
        update: { ...user, passwordHash },
      });
    }
    // Start each suite with fresh counters in the disposable test database.
    await prisma.actionRateLimit.deleteMany({ where: { action: { in: ["credential_login", "public_vin_lookup"] } } });

    await prisma.make.upsert({ where: { id: "e2e-ferrari" }, create: { id: "e2e-ferrari", name: "Ferrari", slug: "ferrari" }, update: {} });
    await prisma.make.upsert({ where: { id: "e2e-lamborghini" }, create: { id: "e2e-lamborghini", name: "Lamborghini", slug: "lamborghini" }, update: {} });
    await prisma.model.upsert({
      where: { id: "e2e-f40" },
      create: { id: "e2e-f40", makeId: "e2e-ferrari", name: "F40", slug: "f40", productionStartYear: 1987, productionEndYear: 1992 },
      update: {},
    });
    await prisma.model.upsert({
      where: { id: "e2e-gallardo" },
      create: { id: "e2e-gallardo", makeId: "e2e-lamborghini", name: "Gallardo", slug: "gallardo", productionStartYear: 2003, productionEndYear: 2013 },
      update: {},
    });
    for (const vehicle of [
      { id: "e2e-owner-vehicle", vin: OWNER_VIN, modelId: "e2e-f40", ownerId: USERS.owner.id, year: 1990, mileage: 12_500 },
      { id: "e2e-member-vehicle", vin: MEMBER_VIN, modelId: "e2e-gallardo", ownerId: USERS.member.id, year: 2010, mileage: 20_000 },
    ]) {
      await prisma.vehicle.upsert({
        where: { id: vehicle.id },
        create: { ...vehicle, status: "CLAIMED", inventoryStatus: "ACTIVE" },
        update: { ...vehicle, status: "CLAIMED", inventoryStatus: "ACTIVE" },
      });
      await prisma.garageItem.upsert({
        where: { userId_modelId: { userId: vehicle.ownerId, modelId: vehicle.modelId } },
        create: { userId: vehicle.ownerId, modelId: vehicle.modelId },
        update: {},
      });
    }

    await prisma.vehicleDocument.upsert({
      where: { id: PRIVATE_DOCUMENT_ID },
      create: {
        id: PRIVATE_DOCUMENT_ID,
        vehicleId: "e2e-owner-vehicle",
        ownerId: USERS.owner.id,
        title: "E2E owner-only inspection",
        documentType: "INSPECTION",
        // Forbidden requests must be rejected before attempting file storage.
        filePath: "private://e2e/owner-inspection.pdf",
      },
      update: { ownerId: USERS.owner.id },
    });

    await prisma.carClub.upsert({
      where: { slug: "supercar-dash" },
      create: { id: CLUB_ID, slug: "supercar-dash", name: "E2E Supercar Dash", creatorId: USERS.owner.id, status: "ACTIVE", visibility: "PUBLIC" },
      update: { creatorId: USERS.owner.id },
    });

    await prisma.partCategory.upsert({ where: { id: "e2e-brakes" }, create: { id: "e2e-brakes", name: "Brakes", slug: "brakes" }, update: {} });
    await prisma.partComponentType.upsert({
      where: { id: "e2e-brake-pads" },
      create: { id: "e2e-brake-pads", categoryId: "e2e-brakes", name: "Front Brake Pads", slug: "front-brake-pads" },
      update: {},
    });
    await prisma.userPartListing.upsert({
      where: { id: "e2e-private-draft" },
      create: { id: "e2e-private-draft", sellerId: USERS.owner.id, componentTypeId: "e2e-brake-pads", title: PRIVATE_DRAFT, description: "Synthetic unpublished part; must never reach another member.", condition: "USED", priceCents: 25_000, status: "DRAFT" },
      update: { status: "DRAFT", title: PRIVATE_DRAFT },
    });
  } finally {
    await prisma.$disconnect();
  }
}
