// Original adaptations of the linked chapter prose. Figures, recordings and exercises are excluded.
const url = "https://opentextbc.ca/basicmotorcontrol/chapter/ohm-and-watt/";
export const electricalSource = {
  code: "bc-basic-motor-control-circuit-laws",
  revision: "2020-adaptation-1",
  name: "Basic Motor Control © 2020 Aaron Lee and Chad Flinn, BCcampus. Adapted by SupercarDash.",
  url,
  license: "CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)",
  rightsReference:
    url + " — chapter license, selected author-written text only; excludes linked and third-party materials.",
  organizationId: null,
  approvedUses: [
    "STORE",
    "AI_EXTRACTION",
    "INTERNAL_KNOWLEDGE_REVIEW",
    "CONSUMER_DISPLAY",
    "B2B_API",
    "PROVIDER_CONTEXT",
  ],
};
export const electricalUses = ["INTERNAL_KNOWLEDGE_REVIEW", "CONSUMER_DISPLAY", "B2B_API", "PROVIDER_CONTEXT"];
export const circuitPrinciples = [
  {
    key: "resistive-loaded-voltage-drop",
    inputs: ["branch-current", "effective-resistance"],
    output: "branch-voltage-drop",
    locator: "Ohm’s Law",
    statement:
      "For a resistive path, the voltage across it equals the current through it multiplied by its resistance.",
    condition: "Current and resistance must describe the same path and operating state.",
    limitation: "This relation supplies no vehicle-specific limit.",
  },
  {
    key: "resistive-load-power",
    inputs: ["branch-current", "branch-voltage-drop"],
    output: "load-power",
    locator: "Watt’s Law",
    statement:
      "The power absorbed by a DC load equals the voltage across the load multiplied by the current through it.",
    condition: "Use voltage and current from the same load under the same steady operating conditions.",
    limitation: "This relation alone cannot establish a component fault.",
  },
] as const;
