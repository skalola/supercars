import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

test("passport and media actions share one claimed-owner authorization boundary", () => {
  const boundary = readFileSync(
    resolve("app/actions/claimed-vehicle-action-context.ts"),
    "utf8",
  );
  assert.match(boundary, /requireClaimedVehicleOwner\(userId, vin\)/);
  assert.match(boundary, /revalidatePath\(`\/vehicle\/\$\{vin\}`\)/);
  assert.match(boundary, /revalidatePath\(`\/vehicle\/\$\{vin\}\/edit`\)/);
  assert.match(boundary, /revalidatePath\("\/garage"\)/);

  for (const action of ["passport.ts", "media.ts"]) {
    const source = readFileSync(resolve("app/actions", action), "utf8");
    assert.match(source, /requireClaimedVehicleActionContext\(vin\)/);
    assert.match(source, /revalidateClaimedVehiclePaths\(/);
    assert.doesNotMatch(source, /requireClaimedVehicleOwner\(/);
    assert.doesNotMatch(source, /revalidatePath\(/);
    assert.doesNotMatch(source, /vinClaimSchema/);
  }
});

test("passport actions delegate service writes to service intelligence commands", () => {
  const source = readFileSync(resolve("app/actions/passport.ts"), "utf8");
  assert.match(source, /recordVehicleService\(vehicleId, data\)/);
  assert.match(source, /completeVehicleMaintenance\(vehicleId, data\)/);
  assert.doesNotMatch(source, /prisma\.serviceRecord\.(?:create|update|delete)/);
});

test("passport actions delegate profile, awards, and build mutations", () => {
  const source = readFileSync(resolve("app/actions/passport.ts"), "utf8");
  for (const command of [
    "updateVehiclePassportProfile", "addVehiclePassportAward", "addOwnerReportedModification",
    "addCatalogPartToVehicle", "deleteVehicleBuildItem",
  ]) assert.match(source, new RegExp(`${command}\\(`));
  assert.doesNotMatch(source, /prisma\.(?:vehicleProfile|vehicleAward|vehicleModification|vehicleInstalledPart|performancePart)/);
});

test("passport actions delegate service booking orchestration", () => {
  const source = readFileSync(resolve("app/actions/passport.ts"), "utf8");
  assert.match(source, /createVehicleServiceBooking\(userId, input\)/);
  assert.doesNotMatch(source, /@\/lib\/prisma|prisma\./);

  const command = readFileSync(resolve("modules/service-booking/application/create-service-booking.ts"), "utf8");
  assert.doesNotMatch(command, /@\/lib\/prisma|@prisma\/client/);
});

test("ownership and service persistence stay in infrastructure adapters", () => {
  const ownership = readFileSync(resolve("modules/ownership/application/require-claimed-vehicle-owner.ts"), "utf8");
  const service = readFileSync(resolve("modules/service-intelligence/application/service-history-commands.ts"), "utf8");
  assert.doesNotMatch(ownership, /@\/lib\/prisma|@prisma\/client/);
  assert.doesNotMatch(service, /@\/lib\/prisma|@prisma\/client/);
});

test("media actions delegate vehicle photos and private documents to commands", () => {
  const source = readFileSync(resolve("app/actions/media.ts"), "utf8");
  for (const command of [
    "uploadPhotoToVehicle", "registerPhotoForVehicle", "removePhotoFromVehicle",
    "makeVehiclePhotoHero", "reorderPhotosForVehicle", "uploadPrivateVehicleDocument",
    "removePrivateVehicleDocument",
  ]) assert.match(source, new RegExp(`${command}\\(`));
  assert.doesNotMatch(source, /prisma\.(?:vehiclePhoto|vehicleDocument)/);
});

test("vehicle media application commands keep persistence in infrastructure adapters", () => {
  for (const command of [
    "modules/vehicle-media/application/vehicle-photo-commands.ts",
    "modules/vehicle-documents/application/vehicle-document-commands.ts",
  ]) {
    const source = readFileSync(resolve(command), "utf8");
    assert.doesNotMatch(source, /@\/lib\/prisma|@prisma\/client/);
  }
});
