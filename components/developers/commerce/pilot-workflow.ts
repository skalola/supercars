import { automotiveDemoRecords } from "@/modules/demand-recovery/domain/automotive-demo";
import { buildPartsSolution, expandSolutionContext, type SolutionContext } from "@/modules/demand-recovery/domain/parts-solution";
import { evaluateMaintenanceTiming } from "@/modules/intelligence-orchestration/domain/maintenance-timing";

export const commerceSteps = [
  { id: "product", title: "Know the actual vehicle", subtitle: "Factory and modified configuration", short: "Vehicle" },
  { id: "capabilities", title: "Know what the vehicle needs", subtitle: "Maintenance or confirmed repair objective", short: "Objective" },
  { id: "verification", title: "Know what fits", subtitle: "Verified component compatibility", short: "Fitment" },
  { id: "job-basket", title: "Know everything the job requires", subtitle: "Complete parts and consumables basket", short: "Basket" },
  { id: "ecosystem", title: "Enable the transaction", subtitle: "Sourcing, quotes and bookings", short: "Transaction" },
  { id: "brain", title: "Learn from the outcome", subtitle: "Verified vehicle history and reusable intelligence", short: "Outcome" },
] as const;

export const pilotVehicles = [
  {
    label: "2014 Ferrari 458 Italia", make: "Ferrari", model: "458 Italia", year: 2014, family: "458",
    vehicleId: "Sample vehicle 458", build: "Factory brake package A", configuration: "demonstration brake package A",
    brakeRecord: "Factory equipment record", requiresWorkOrder: false, mileage: 34900, lastService: 30400, interval: 5000,
  },
  {
    label: "2018 Ferrari 488 GTB", make: "Ferrari", model: "488 GTB", year: 2018, family: "488",
    vehicleId: "Sample vehicle 488", build: "Aftermarket brake package B", configuration: "demonstration brake package B",
    brakeRecord: "Installer work order", requiresWorkOrder: true, mileage: 28700, lastService: 22900, interval: 5000,
  },
] as const;

export type PilotVehicle = (typeof pilotVehicles)[number];
export type PilotObjective = "repair" | "maintenance";

const sampleDate = new Date("2026-12-05T12:00:00Z");
const sampleCatalogRevision = "Guided pilot application records";
const maintenanceName = "Engine air filter service";
const frequency = new Intl.NumberFormat("en-US");

export function miles(value: number) {
  return `${frequency.format(value)} mi`;
}

export function buildPilotCase(vehicle: PilotVehicle, objective: PilotObjective, workOrderAvailable: boolean, retrofit = false) {
  const availability = !vehicle.requiresWorkOrder || workOrderAvailable;
  const tasks = objective === "repair"
    ? [{ component: "front brake pads", quantity: 4 }, { component: "front brake rotors", quantity: 2 }, { component: "brake cleaner", quantity: 1 }]
    : [{ component: "engine air filter", quantity: 1 }];
  const context: SolutionContext = {
    vehicle,
    requests: tasks,
    configuration: objective === "repair" && availability ? retrofit ? "sample steel brake conversion" : vehicle.configuration : undefined,
    preference: "OEM",
  };
  const productReference = `SAMPLE-${vehicle.family}-CLEANER`;
  // The published pilot catalog covers pads and rotors. The sample procedure also specifies a consumable.
  const catalog = [
    ...automotiveDemoRecords(sampleDate),
    { kind: "APPLICATION", productReference, component: "brake cleaner", productType: "OEM example", make: vehicle.make, model: vehicle.model, yearStart: vehicle.year, yearEnd: vehicle.year,
      requiredConfiguration: vehicle.configuration, evidenceReference: "Sample brake job procedure" },
    { kind: "INVENTORY", productReference, availableQuantity: 6, unitsPerPackage: 1, unitPriceMinor: 800, currency: "USD", checkedAt: sampleDate.toISOString() },
  ];
  const expanded = expandSolutionContext(context, catalog, sampleCatalogRevision);
  const solution = buildPartsSolution(expanded, catalog, sampleCatalogRevision, sampleDate);
  const timing = evaluateMaintenanceTiming({ serviceName: maintenanceName, intervalMiles: vehicle.interval, intervalMonths: null }, {
    mileage: vehicle.mileage, now: sampleDate,
    serviceRecords: [{ description: `[${maintenanceName}]`, mileage: vehicle.lastService }],
  });
  return { solution, timing, availability };
}

export function pilotRequirementLabel(component: string) {
  if (component === "brake cleaner") return "Brake cleaner · consumable";
  if (component === "brake hardware") return "Brake hardware";
  return component.charAt(0).toUpperCase() + component.slice(1);
}
