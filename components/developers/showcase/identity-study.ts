import { resolveVehicle } from "@/modules/vehicle-resolution/application/resolve-vehicle";
import { SANDBOX_VEHICLE_FIXTURES } from "@/modules/enterprise/domain/sandbox-policy";

const [ferrari, acura] = SANDBOX_VEHICLE_FIXTURES;
const studies = [
  {
    label: "Model year",
    make: ferrari.make,
    model: ferrari.model,
    models: [ferrari.model],
    year: undefined,
    context: "Model-only input",
    question: "Confirm the year before applying a year-specific catalog record.",
  },
  {
    label: "Trim and region",
    make: "Example Motors",
    model: "Apex",
    models: ["Apex Coupe", "Apex Spider"],
    year: undefined,
    context: "Synthetic ambiguity fixture",
    question:
      "Which body style and market apply? This fixture contains two candidates and no regional attestation.",
  },
  {
    label: "Factory options",
    make: ferrari.make,
    model: ferrari.model,
    models: [ferrari.model],
    year: ferrari.year,
    context: ferrari.vin,
    question:
      "The base identity is established. A build sheet or vehicle inspection is still needed for brake options.",
  },
  {
    label: "Powertrain",
    make: acura.make,
    model: acura.model,
    models: [acura.model],
    year: acura.year,
    context: acura.vin,
    question:
      "The fixture establishes a 2017 Acura NSX. Engine and transmission codes require a separate source.",
  },
];
export async function identityStudies() {
  return Promise.all(
    studies.map(async (s) => {
      const evidence = {
        id: "showcase-catalog",
        kind: "CATALOG" as const,
        provider:
          s.make === "Example Motors"
            ? "Vehicle resolution regression fixtures"
            : "Enterprise sandbox registry",
        providerVersion: "1",
        usageRights: "PERMITTED_PUBLIC" as const,
      };
      const { resolution } = await resolveVehicle({
        request: { mode: "MODEL", make: s.make, model: s.model, year: s.year },
        catalog: {
          evidence,
          async findCandidates() {
            return s.models.map((model) => ({
              makeId: s.make,
              makeName: s.make,
              makeSlug: s.make.toLowerCase(),
              modelId: model,
              modelName: model,
              modelSlug: model.toLowerCase().replaceAll(" ", "-"),
            }));
          },
        },
      });
      return {
        label: s.label,
        context: s.context,
        model: s.model,
        question: s.question,
        source: evidence.provider,
        status: resolution.status,
        attributes: resolution.unresolvedAttributes,
        candidates: resolution.candidates.map((c) =>
          [c.year, c.makeName, c.modelName].filter(Boolean).join(" "),
        ),
      };
    }),
  );
}
