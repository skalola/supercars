import { cylinderSealingEvidence } from "./cylinder-sealing-evidence";
import { drivelineMotionSources } from "./driveline-motion-sources";
import { exhaustEmissionsSources } from "./exhaust-emissions-sources";
import { hvacSources } from "./hvac-sources";

export type DiagnosticTestPrinciple = {
  id: string;
  subject: RegExp;
  focus: RegExp;
  intervention: RegExp;
  controls: RegExp[];
  response: RegExp;
  contrary: RegExp;
  nonresponse?: { pattern: RegExp; detail: string; check?: string };
  finding: string;
  inference: string;
  limitation: string;
  nextCheck: string;
  controlQuestion: string;
  responseQuestion: string;
  sources: { label: string; href: string }[];
};
const link = (s: { title: string; href: string }) => ({ label: s.title, href: s.href });

export const diagnosticTestPrinciples: readonly DiagnosticTestPrinciple[] = [
  {
    id: "wet-compression-response",
    controlQuestion: "Were both observations from the same cylinder under comparable cranking conditions?",
    responseQuestion: "How did that cylinder’s compression change on the wet retest?",
    focus: /ring|bore|piston|valve|seal|leak|cylinder|compression/,
    subject: /\bcompression\b/,
    intervention: /\bwet (?:compression|test|retest|reading)|\b(?:adding|added) oil to (?:the|that|this) cylinder\b/,
    controls: [/\b(?:same|one|that|a low|the low) cylinder\b|\bon (?:one|the same) low cylinder\b|\bcylinder #?\d+\b/],
    response: /\b(?:compression|reading|pressure|wet retest)\b[^.;]{0,36}\b(?:increased|rose|went up|improved|higher)\b|\b(?:raised?|raises|increased|improved) (?:the )?(?:reading|compression|pressure)\b/,
    contrary: /\b(?:compression|reading|pressure)\b[^.;]{0,24}\b(?:unchanged|dropped|fell|lower)\b/,
    nonresponse: {
      pattern: /\b(?:compression|pressure|reading) (?:remained|stayed|was) (?:unchanged|the same)\b/,
      detail: "Compression stayed the same on the wet retest. This leaves valve or head sealing among the possibilities. Ring leakage can also be present.",
    },
    finding: "Compression increased on the wet retest",
    inference: "Temporary oil sealing makes ring or cylinder-wall leakage more plausible if the cranking conditions were comparable.",
    limitation: "The rise alone cannot establish that the engine needs rings.",
    nextCheck: "Have the shop compare leakage at compression top dead center with both valves closed. Excess air at the crankcase points toward piston-to-bore sealing. Air at the intake or exhaust points toward the corresponding valve.",
    sources: [cylinderSealingEvidence.cranking, cylinderSealingEvidence.path].map(({ source }) => ({ label: source.publisher + " cylinder test reference", href: source.url })),
  },
  {
    id: "rotational-speed-comparison",
    controlQuestion: "Was road speed held steady while engine rpm changed?",
    responseQuestion: "What happened to the vibration at the same vehicle speed in the other gear?",
    focus: /vibrat|shaft|wheel|tire|tyre|engine|road speed/,
    subject: /\b(?:vibration|shake|shudder)\b/,
    intervention: /\b(?:different|two|another) gears?\b|\b(?:changed|changing|switched) (?:the )?gears?\b/,
    controls: [/\b(?:same|steady|constant) (?:road|vehicle) speed\b|\b(?:road|vehicle) speed (?:was )?held (?:steady|constant)\b/, /\b(?:engine (?:rpm|speed|revs)|rpm)\b[^.;]{0,18}\b(?:changes?|changed|different|varied|higher|lower)\b/],
    response: /\b(?:vibration|shake|shudder|frequency)\b[^.;]{0,30}\b(?:unchanged|same|persisted|remained|remains|stayed|follows road speed)\b|\bit remains at the same road speed\b/,
    contrary: /\b(?:vibration(?: frequency)?|frequency) (?:itself |also |actually )?(?:disappeared|vanished|shifted|changed)\b/,
    finding: "The vibration stayed tied to road speed",
    inference: "Persistence at the same vehicle speed as engine rpm changes weakens an engine-speed-only explanation. Wheel, tire and fitted driveshaft sources can all track road speed.",
    limitation: "This comparison cannot identify a particular rotating component.",
    nextCheck: "Have the shop compare the measured vibration frequency with wheel and propeller-shaft rotational frequencies at the reported speed, then inspect the assembly whose order matches.",
    sources: [link(drivelineMotionSources.gmVibrationOrders)],
  },
  {
    id: "condenser-airflow-response",
    controlQuestion: "What was held steady when airflow across the condenser changed?",
    responseQuestion: "What happened to vent temperature when airflow across the condenser changed?",
    focus: /refrigerant|charge|fan|airflow|cooling|condenser/,
    subject: /\bcondenser\b/,
    intervention: /\b(?:(?:added|increased|forced|directed|blew) (?:a |the )?(?:shop |external )?(?:fan|airflow|air flow|air)|fan (?:blowing|moving|forcing|directing) air) (?:across|through|at|over|toward) (?:the )?condenser\b/,
    controls: [/\b(?:at idle|idling|stationary|parked|otherwise unchanged|everything else held steady|no other change)\b/],
    response: /\b(?:vents?|outlets?|(?:vent|outlet) (?:air|temperature)) (?:air )?(?:(?:became|got|was|were|felt|ran|blew|blow|is|are) (?:much |noticeably )?(?:cooler|colder)|fell|drops?|dropped|decreased)\b/,
    contrary: /\b(?:vents?|outlets?|temperature)\b[^.;]{0,22}\b(?:warmer|hotter|stayed warm|unchanged|rose)\b/,
    nonresponse: {
      pattern: /\b(?:vent temperature|outlet temperature|outlet air|vent air|vents) (?:remained|stayed|was|were) (?:unchanged|the same|warm)\b/,
      detail: "Added airflow produced no observed improvement in vent cooling.",
      check: "Check whether the test actually increased airflow through the condenser and compare the fitted system’s pressures and outlet temperature at the specified load.",
    },
    finding: "Cabin cooling improved with added condenser airflow",
    inference: "The response supports checking heat rejection at the condenser under the original operating conditions.",
    limitation: "Vent temperature alone cannot establish refrigerant charge or identify a failed fan.",
    nextCheck: "Have the shop compare fan command with actual fan operation and airflow through the condenser at idle, and inspect for blockage. Charge needs its own vehicle-specific verification.",
    sources: [link(hvacSources.hellaCoolingCapacity)],
  },
  {
    id: "mixture-sensor-response",
    controlQuestion: "What did this sensor indicate before the known mixture change?",
    responseQuestion: "What did this same sensor actually report during the known mixture change?",
    focus: /sensor|lean|rich|fuel|mixture|signal/,
    subject: /\b(?:oxygen|o2|lambda|air.fuel) sensor\b/,
    intervention: /\b(?:verified|known|controlled|confirmed|commanded) (?:rich mixture|enrichment|mixture change)\b|\b(?:enriched|richened) the mixture\b/,
    controls: [/\blean\b/],
    response: /\b(?:sensor|signal|reading)\b[^.;]{0,29}\b(?:respond(?:ed)?|switch(?:ed)? rich|went rich|moved rich|showed rich)\b/,
    contrary: /\b(?:stayed|remained|stuck|fixed) lean (?:during|through|despite|after)\b|\b(?:no response|failed to respond)\b/,
    nonresponse: {
      pattern: /\b(?:sensor|signal|reading) (?:remained|stayed|was fixed) lean\b/,
      detail: "The signal stayed lean during the reported enrichment.",
      check: "Verify that the rich mixture reached the monitored bank, then check the sensor signal and circuit using the procedure for that sensor type. A signal fault remains possible.",
    },
    finding: "The sensor signal responded to enrichment",
    inference: "A response to a known mixture change weakens the hypothesis of a signal fixed lean.",
    limitation: "A response at one operating point leaves sensor bias, response speed and the cause of the original lean indication open.",
    nextCheck: "Have the shop check for unmetered intake air or exhaust leakage ahead of the sensor, then compare the sensor and fuel trims under the original conditions using the procedure for the fitted sensor type.",
    sources: [link(exhaustEmissionsSources.hellaOxygenSignal)],
  },
];
