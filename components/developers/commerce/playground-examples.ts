import { SANDBOX_PART_ID, SANDBOX_VEHICLE_FIXTURES } from "@/modules/enterprise/domain/sandbox-policy";

export const apiCapabilities = [
  { id: "resolve", label: "Vehicle configuration lookup", endpoint: "/api/v1/vehicles/resolve", scope: "vehicle:resolve", inquiry: "Resolve the original vehicle identity and inspect unresolved attributes." },
  { id: "modified", label: "Modified-vehicle compatibility", endpoint: null, scope: null, inquiry: "Can the original wheel clear the installed aftermarket caliper?" },
  { id: "maintenance", label: "Maintenance recommendation", endpoint: "/api/v1/intelligence/evaluate", scope: "maintenance:read", inquiry: "Evaluate the supplied mileage and service history." },
  { id: "repair", label: "Repair-job decomposition", endpoint: null, scope: null, inquiry: "Prepare requirements for a technician-approved front brake replacement." },
  { id: "fitment", label: "Parts fitment", endpoint: "/api/v1/intelligence/evaluate", scope: "fitment:evaluate", inquiry: "Evaluate the sandbox catalog fixture. The response includes the fitment decision and its evidence." },
  { id: "sourcing", label: "Parts sourcing", endpoint: "/api/v1/parts/enquiries", scope: "parts:enquiry:execute", inquiry: "Is SAMPLE-001 in stock for a 2020 Honda Civic with the factory airbox?" },
] as const;
type Capability = typeof apiCapabilities[number]["id"];

export function exampleInput(id: Capability, vin: string) {
  const vehicle = { mode: "VIN", vin };
  const fixture = SANDBOX_VEHICLE_FIXTURES.find((item) => item.vin === vin) ?? SANDBOX_VEHICLE_FIXTURES[0];
  const model = { mode: "MODEL", make: fixture.make, model: fixture.model, year: fixture.year };
  switch (id) {
    case "resolve": return vehicle;
    case "maintenance": return { product: "SERVICE", vehicle: model, mileage: 41500, serviceRecords: [{ mileage: 30400, description: "[Synthetic scheduled inspection] Service" }] };
    case "fitment": return { product: "PARTS", vehicle: model, partId: SANDBOX_PART_ID };
    case "sourcing": return { datasetRevisionId: "", task: "CHECK_STOCK", productReference: "SAMPLE-001", message: apiCapabilities[5].inquiry, vehicle: { mode: "MODEL", make: "Honda", model: "Civic", year: 2020 }, configuration: "factory airbox" };
    case "modified": return { configuration: "Aftermarket front caliper recorded", candidate: "Original wheel", availableEvidence: ["Installation record", "Factory wheel dimensions"] };
    case "repair": return { objective: "Front brake replacement", source: "Technician-approved work order", installedAssembly: "Factory front brake package" };
  }
}

export const illustrativeResults = {
  modified: {
    finding: "Wheel compatibility remains unresolved",
    evidence: ["Illustrative installation record", "Illustrative wheel specifications"],
    missing: ["Measured caliper-to-barrel clearance"],
  },
  repair: {
    finding: "Review the complete front brake job",
    evidence: ["Illustrative technician-approved work order"],
    requirements: ["1 front axle pad set", "2 front rotors", "Check clips, wear sensors and fasteners", "Confirm approved consumables and service procedure"],
  },
};
