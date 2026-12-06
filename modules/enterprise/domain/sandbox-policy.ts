import type { EnterpriseEnvironment } from "./api-client";
import type { VehicleResolutionRequest } from "@/modules/vehicle-resolution/domain/contracts";

export const SANDBOX_VEHICLE_FIXTURES = [
  { vin: "ZFFEW59A080159742", make: "Ferrari", model: "F430", year: 2008, label: "2008 Ferrari F430" },
  { vin: "19UNC1B07HY000821", make: "Acura", model: "NSX", year: 2017, label: "2017 Acura NSX" },
] as const;

export const SANDBOX_MAX_REQUESTS_PER_WINDOW = 25;
export const SANDBOX_MIN_WINDOW_SECONDS = 60 * 60;
export const SANDBOX_PART_ID = "00000000-0000-4000-8000-000000000001";

export function canResolveSandboxVehicle(environment: EnterpriseEnvironment, request: VehicleResolutionRequest) {
  if (environment === "live") return true;
  if (request.mode === "VIN") {
    const vin = request.vin.trim().toUpperCase();
    return SANDBOX_VEHICLE_FIXTURES.some((fixture) => fixture.vin === vin);
  }
  const make = normalizeVehicleIdentity(request.make);
  const model = normalizeVehicleIdentity(request.model);
  return SANDBOX_VEHICLE_FIXTURES.some((fixture) =>
    normalizeVehicleIdentity(fixture.make) === make && normalizeVehicleIdentity(fixture.model) === model);
}

export function canEvaluateSandboxServiceVehicle(request: VehicleResolutionRequest) {
  return Boolean(sandboxServiceFixture(request));
}

export function sandboxServiceFixture(request: VehicleResolutionRequest) {
  if (request.mode === "VIN") return SANDBOX_VEHICLE_FIXTURES.find(fixture => fixture.vin === request.vin.trim().toUpperCase());
  return SANDBOX_VEHICLE_FIXTURES.find((fixture) => (request.year === undefined || fixture.year === request.year)
    && normalizeVehicleIdentity(fixture.make) === normalizeVehicleIdentity(request.make)
    && normalizeVehicleIdentity(fixture.model) === normalizeVehicleIdentity(request.model));
}

function normalizeVehicleIdentity(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
