import type { VehicleReferenceScope } from "./vehicle-reference-applicability";
import type { VehicleReferenceVinRange } from "./vehicle-reference-vin-range";
import type { ScanModule } from "./scan-module-context";

export type VehicleReference = {
  makeSlug: string;
  modelSlug: string;
  yearFrom: number;
  yearTo: number;
  codes?: readonly string[];
  requiresAllCodes?: boolean;
  system?: string;
  observation?: RegExp;
  symptomClues?: readonly RegExp[];
  excludes?: RegExp;
  scope?: VehicleReferenceScope;
  vinRange?: VehicleReferenceVinRange;
  scan?: { module: ScanModule; suffix: string };
  applicability: string;
  nextCheck?: string;
  label: string;
  href: string;
};

const fourCylinderMisfireCodes = ["P0300", "P0301", "P0302", "P0303", "P0304"];
const bothBanksLean = ["P0171", "P0174"];
const unitedStates = { markets: ["US"] };
const gmLeanScope = { markets: ["US", "CA", "MX"], engineCodes: ["LGZ"] };
const gmIntakeDuctReference = {
  yearFrom: 2017, yearTo: 2022, codes: bothBanksLean,
  applicability: "Ask a shop to inspect the intake duct and verify the source of any leak before replacing parts.",
  href: "https://static.nhtsa.gov/odi/tsbs/2023/MC-10231421-0001.pdf",
};
const nissanVq35Reference = {
  makeSlug: "nissan", codes: [...bothBanksLean, "P2097", "P2099"],
  scope: { ...unitedStates, engineCodes: ["VQ35", "VQ35DE"] },
  excludes: /\b2\.5\s*(?:l|lit(?:er|re)s?)\b/i,
  applicability: "Ask Nissan to confirm the engine and check the calibration after diagnosing the reported codes.",
  href: "https://static.nhtsa.gov/odi/tsbs/2019/MC-10160183-9999.pdf",
};
const subaruOxygenSensorReference = {
  makeSlug: "subaru", codes: ["P0137", "P0138", "P0140", "P0141"], scope: unitedStates,
  applicability: "Ask a shop to diagnose the rear oxygen sensor circuit and identify the installed sensor. Use the VIN to confirm fitment if testing shows a replacement is needed.",
  href: "https://static.nhtsa.gov/odi/tsbs/2025/MC-11017437-0001.pdf",
};
const hondaCatalystReference = {
  makeSlug: "honda", codes: ["P0430"], scope: unitedStates,
  applicability: "Ask Honda to verify VIN eligibility and check the software history and test results before deciding whether a repair is needed.",
  href: "https://static.nhtsa.gov/odi/tsbs/2021/MC-10187006-0001.pdf",
};
const mazdaCenterVentReference = {
  makeSlug: "mazda", system: "hvac",
  symptomClues: [
    /\b(?:cent(?:er|re)|middle) (?:dash )?(?:vents?|grilles?|outlets?)\b/i,
    /\b(?:left|driver(?:['’]s)?)\b/i,
    /\b(?:right|passenger(?:['’]s)?)\b/i,
    /\b(?:uneven|different|(?:warmer|colder|cooler) than)\b|\b(?:warm|hot)\b[^!?]{0,80}\b(?:cold|cool)\b|\b(?:cold|cool)\b[^!?]{0,80}\b(?:warm|hot)\b/i,
  ],
  excludes: /\b(?:rear (?:(?:cent(?:er|re)|middle) )?(?:vents?|outlets?)|(?:both sides|both vents) (?:are |blow )?(?:the same|equally (?:hot|cold|warm|cool))|(?:settings|setpoints) (?:are |were )?different|no (?:temperature difference|difference in temperature)|(?:left|right|driver(?:['’]s)?|passenger(?:['’]s)?) (?:side )?(?:was |is )?set (?:to|at))\b/i,
  applicability: "Ask Mazda to confirm the production range and check the center outlet temperature controls using matching settings.",
  nextCheck: "Give the shop the two center vent readings and the settings used for the comparison.",
  href: "https://static.nhtsa.gov/odi/tsbs/2024/MC-11009632-0001.pdf",
};

// Link metadata and applicability hints only. The publisher's document remains
// authoritative for market, VIN, configuration, and service eligibility.
export const vehicleDiagnosticReferenceCatalog: readonly VehicleReference[] = [
  {
    makeSlug: "honda", modelSlug: "civic", yearFrom: 2016, yearTo: 2018,
    codes: [...fourCylinderMisfireCodes, "P0172"],
    scope: { ...unitedStates, engineLiters: 1.5 },
    excludes: /\b(?:2\.0|type[- ]r)\b/i,
    applicability: "U.S. Civic 1.5L. Ask Honda to check the VIN and software or campaign history before using this bulletin.",
    label: "Honda bulletin 19-033 — 2016–18 Civic 1.5L",
    href: "https://static.nhtsa.gov/odi/tsbs/2023/MC-10230496-0001.pdf",
  },
  {
    ...hondaCatalystReference, modelSlug: "pilot", yearFrom: 2016, yearTo: 2017,
    label: "Honda bulletin 20-100 — 2016–17 Pilot P0430",
  },
  {
    ...hondaCatalystReference, modelSlug: "ridgeline", yearFrom: 2017, yearTo: 2017,
    label: "Honda bulletin 20-100 — 2017 Ridgeline P0430",
  },
  {
    ...hondaCatalystReference, modelSlug: "odyssey", yearFrom: 2018, yearTo: 2018,
    label: "Honda bulletin 20-100 — 2018 Odyssey P0430",
  },
  {
    makeSlug: "honda", modelSlug: "cr-v", yearFrom: 2023, yearTo: 2023,
    codes: ["B2A60"], scan: { suffix: "99", module: "Driver support system" }, scope: unitedStates,
    vinRange: {
      modelYear: 2023, yearCode: "P", ranges: [
        ["2HKRS3", 1, 754], ["2HKRS3", 300001, 300942],
        ["2HKRS4", 100001, 104710], ["2HKRS4", 400002, 404073],
        ["5J6RS3", 8, 247], ["5J6RS4", 1, 747],
        ["7FARS3", 1, 972], ["7FARS4", 2, 1932], ["7FARW2", 400001, 400005],
      ],
    },
    label: "Honda bulletin 23-022 — 2023 CR-V driver-assistance warning",
    applicability: "Avoid relying on adaptive cruise control or collision-mitigation braking while the warning is active. Ask Honda to confirm the Driver Support System code and check the camera software.",
    href: "https://static.nhtsa.gov/odi/tsbs/2023/MC-10232250-0001.pdf",
  },
  {
    makeSlug: "honda", modelSlug: "civic", yearFrom: 2024, yearTo: 2024,
    codes: ["U3000"], scan: { suffix: "49", module: "Electric power steering" }, scope: unitedStates,
    label: "Honda bulletin 24-006 — Civic power steering and low voltage",
    applicability: "If the electric steering warning is on, ask a shop to test the 12-volt battery under load and confirm the steering code before replacing parts.",
    href: "https://static.nhtsa.gov/odi/tsbs/2024/MC-10250331-0001.pdf",
  },
  {
    makeSlug: "honda", modelSlug: "civic", yearFrom: 2020, yearTo: 2021,
    codes: ["U3000"], scan: { suffix: "49", module: "Airbag and restraint system" }, scope: unitedStates,
    label: "Honda ServiceNews A21100B — Civic restraint-system fault",
    applicability: "Arrange a qualified restraint-system inspection. Ask the shop to verify the fault and inspect the seat-weight sensing system before deciding whether the restraint module needs repair.",
    href: "https://static.nhtsa.gov/odi/tsbs/2022/MC-10206988-0001.pdf",
  },
  {
    makeSlug: "toyota", modelSlug: "prius", yearFrom: 2013, yearTo: 2015,
    codes: fourCylinderMisfireCodes,
    scope: unitedStates,
    observation: /\b(?:cold start|cold soak|first start(?: of the day)? after (?:a night|sitting))\b/i,
    applicability: "U.S. Prius with rough running or tapping after a cold soak. Ask Toyota to confirm the configuration and calibration before acting on this reference.",
    label: "Toyota bulletin T-SB-0147-16 — Prius cold-start misfire",
    href: "https://static.nhtsa.gov/odi/tsbs/2016/MC-10132859-9999.pdf",
  },
  {
    makeSlug: "toyota", modelSlug: "prius", yearFrom: 2010, yearTo: 2015,
    codes: fourCylinderMisfireCodes,
    scope: { ...unitedStates, engineCodes: ["2ZR-FXE"], egrActive: true },
    observation: /\b(?:light|gentle) acceleration\b/i,
    applicability: "For U.S. Prius vehicles with a 2ZR-FXE engine that misfire under light acceleration while exhaust gas recirculation is active. Ask Toyota to confirm those conditions.",
    label: "Toyota bulletin T-SB-0116-15 Rev. 1 — Prius misfire under light acceleration",
    href: "https://static.nhtsa.gov/odi/tsbs/2016/SB-10084369-5448.pdf",
  },
  {
    makeSlug: "chevrolet", modelSlug: "colorado", yearFrom: 2017, yearTo: 2020,
    codes: bothBanksLean, requiresAllCodes: true,
    scope: gmLeanScope,
    applicability: "Colorado with the LGZ engine in the markets listed in the bulletin. Verify the engine code before applying the intake-leak guidance.",
    label: "GM bulletin 17-NA-391 — Colorado LGZ lean codes",
    href: "https://static.nhtsa.gov/odi/tsbs/2020/MC-10172780-9999.pdf",
  },
  {
    makeSlug: "gmc", modelSlug: "canyon", yearFrom: 2017, yearTo: 2020,
    codes: bothBanksLean, requiresAllCodes: true,
    scope: gmLeanScope,
    applicability: "Canyon with the LGZ engine in the markets listed in the bulletin. Verify the engine code before applying the intake-leak guidance.",
    label: "GM bulletin 17-NA-391 — Canyon LGZ lean codes",
    href: "https://static.nhtsa.gov/odi/tsbs/2020/MC-10172780-9999.pdf",
  },
  {
    ...gmIntakeDuctReference, makeSlug: "chevrolet", modelSlug: "colorado",
    scope: { ...gmLeanScope, markets: [...gmLeanScope.markets, "KR"] },
    label: "GM bulletin 22-NA-171 — Colorado intake duct",
  },
  {
    ...gmIntakeDuctReference, makeSlug: "gmc", modelSlug: "canyon", scope: gmLeanScope,
    label: "GM bulletin 22-NA-171 — Canyon intake duct",
  },
  {
    ...nissanVq35Reference, modelSlug: "altima", yearFrom: 2016, yearTo: 2017,
    label: "Nissan bulletin NTB19-030 — 2016–17 Altima VQ35",
  },
  {
    ...nissanVq35Reference, modelSlug: "altima", yearFrom: 2018, yearTo: 2018,
    scope: { ...nissanVq35Reference.scope, builtBefore: "2018-07-24" },
    vinRange: { modelYear: 2018, yearCode: "J", ranges: [["1N4BL3AP", 1, 294029 - 1]] },
    label: "Nissan bulletin NTB19-030 — early-production 2018 Altima VQ35",
  },
  {
    ...nissanVq35Reference, modelSlug: "maxima", yearFrom: 2016, yearTo: 2017,
    label: "Nissan bulletin NTB19-030 — 2016–17 Maxima VQ35",
  },
  {
    ...subaruOxygenSensorReference, modelSlug: "outback", yearFrom: 2020, yearTo: 2024,
    scope: { ...unitedStates, engineLiters: 2.5 },
    label: "Subaru bulletin 09-115-24R — Outback 2.5L rear oxygen sensor",
  },
  {
    ...subaruOxygenSensorReference, modelSlug: "legacy", yearFrom: 2020, yearTo: 2024,
    scope: { ...unitedStates, engineLiters: 2.5 },
    label: "Subaru bulletin 09-115-24R — Legacy 2.5L rear oxygen sensor",
  },
  {
    ...subaruOxygenSensorReference, modelSlug: "forester", yearFrom: 2019, yearTo: 2023,
    label: "Subaru bulletin 09-115-24R — Forester rear oxygen sensor",
  },
  {
    makeSlug: "mazda", modelSlug: "mx-5", yearFrom: 2016, yearTo: 2017,
    system: "transmission",
    scope: { ...unitedStates, builtBefore: "2016-09-06", body: "soft top", transmission: "manual" },
    // Mazda publishes an H-series cutoff. Screen the 2016 model year by build date.
    vinRange: { modelYear: 2017, yearCode: "H", ranges: [["JM1ND", 1, 121392 - 1]] },
    observation: /\b(?:grind\w*|hard shift\w*|hard to shift)\b[^.!?]{0,48}\b(?:second|third|2nd|3rd)\b|\b(?:second|third|2nd|3rd)\b[^.!?]{0,22}\bgrind\w*/i,
    excludes: /\b(?:automatic|rf|retractable fastback)\b/i,
    applicability: "For certain 2016–17 soft-top manual MX-5s built before September 6, 2016. Ask Mazda to check the VIN and production date before applying the bulletin.",
    label: "Mazda bulletin 05-001/17 — second- or third-gear grinding",
    href: "https://static.nhtsa.gov/odi/tsbs/2017/MC-10123441-9999.pdf",
  },
  {
    ...mazdaCenterVentReference, modelSlug: "cx-90", yearFrom: 2024, yearTo: 2024,
    scope: { ...unitedStates, builtBefore: "2024-03-06" },
    vinRange: { modelYear: 2024, yearCode: "R", ranges: [["JM3KK", 1, 161690]] },
    label: "Mazda bulletin 07-005/24 — CX-90 center vent temperature difference",
  },
  {
    ...mazdaCenterVentReference, modelSlug: "cx-70", yearFrom: 2025, yearTo: 2025,
    scope: { ...unitedStates, builtBefore: "2024-03-02" },
    vinRange: { modelYear: 2025, yearCode: "S", ranges: [["JM3KJ", 1, 101620]] },
    label: "Mazda bulletin 07-005/24 — CX-70 center vent temperature difference",
  },
  {
    makeSlug: "subaru", modelSlug: "ascent", yearFrom: 2023, yearTo: 2024, system: "transmission", scope: unitedStates,
    symptomClues: [
      /\b(?:judder\w*|shudder\w*|jerk\w*|buck\w*)\b/i,
      /\b(?:braking|applying the brakes|press(?:ing)? the brake|on the brakes)\b/i,
      /\b(?:a\/?c|air con(?:ditioning)?)(?:\s+(?:is|was))?\s+(?:on|running)\b/i,
    ],
    excludes: /\b(?:(?:a\/?c|air con(?:ditioning)?)(?:\s+(?:is|was))?\s+(?:off|on or off)|without (?:brak(?:es|ing)|applying the brakes)|(?:not|never) (?:(?:while|when) (?:I )?)?(?:braking|applying the brakes)|brake pedal (?:puls\w*|shudder\w*)|(?:no|never|don['’]t|doesn['’]t|does not)\s+(?:(?:feel|have|any|a)\s+){0,3}(?:judder\w*|shudder\w*|jerk\w*|jolt\w*|lurch\w*))\b/i,
    applicability: "The Subaru diagnostic guide includes powertrain shudder during braking with A/C on. A shop can compare the symptom with transmission data and inspect the brakes as indicated.",
    nextCheck: "Tell the shop when the shudder occurred, whether you felt it through the pedal or the vehicle, and whether the air conditioning was on.",
    label: "Subaru bulletin 16-151-24R — Ascent shudder during braking with A/C on",
    href: "https://static.nhtsa.gov/odi/tsbs/2025/MC-11023499-0001.pdf#page=22",
  },
  {
    makeSlug: "tesla", modelSlug: "model-y", yearFrom: 2020, yearTo: 2026,
    system: "high-voltage",
    observation: /\b(?:red [^.?!]{0,12}charge[- ]port|charge[- ]port[^.?!]{0,20}\bred\b)/i,
    applicability: "On a Model Y, a red charge-port light indicates charging failed or stopped. The touchscreen displays the fault details when available.",
    nextCheck: "Check the Tesla touchscreen for the exact charging alert and note whether it happens at one charger or on other equipment too.",
    label: "Tesla Model Y — charge-port status lights",
    href: "https://service.tesla.com/docs/Public/diy/modely/en_us/GUID-07FBA723-779F-4CF0-B9A7-AA8076335CE4.html",
  },
];
