import { reference } from "./mechanical-measurement-evidence";

const competencyIds = ["head-valve-motion", "engine-mechanical-condition"];
export const valveMotionEvidence = {
  geometry: {
    id: "cam-lobe-height-minus-base-circle", competencyIds,
    relationship: "Overall heel-to-nose height minus base-circle diameter gives the geometric lift of that cam lobe.",
    assumptions: ["Both dimensions are from the same lobe in consistent units", "This is cam lift. Valve travel also depends on the intervening valvetrain."],
    source: reference("ornl-cam-lobe-metrology", "Oak Ridge National Laboratory", "Engine test report, camshaft heel-to-toe measurements",
      "https://info.ornl.gov/sites/publications/files/Pub28733.pdf#page=31"),
  },
  travel: {
    id: "valve-motion-measurement-location", competencyIds,
    relationship: "Reduced travel at one valve can arise at the cam lobe or along the motion path through the follower, lifter or rocker fitted to that engine.",
    assumptions: ["Compare corresponding lobes of the same profile and activation state", "Use the same measurement point and setup", "A valve-travel reading alone cannot isolate a worn lobe"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
    source: reference("gm-comparative-valve-motion", "GM", "PIP4138N, diagnostic discussion of lobe and lifter wear",
      "https://static.nhtsa.gov/odi/tsbs/2013/SB-10063465-2273.pdf#page=2"),
  },
  phase: {
    id: "intake-centerline-crank-reference", competencyIds,
    relationship: "The intake centerline locates peak intake lift relative to crankshaft top dead center. A larger ATDC reading places the event later. Peak lift describes how far the valve travels.",
    intakeClosing: "Intake closing helps determine when the rising piston begins compressing the trapped charge. A cylinder can hold pressure at compression TDC while a shifted valve event affects cranking pressure.",
    assumptions: ["Use the same intake lobe and profile", "Compare crankshaft degrees on the same TDC reference in the prescribed base timing state", "Use the procedure and reference for this camshaft"],
    source: reference("comp-intake-centerline", "COMP Cams", "Valve Timing Tutorial, intake centerline and phasing",
      "https://www.compcams.com/valve-timing-tutorial/"),
  },
  control: {
    id: "variable-cam-phase-command-feedback", competencyIds: ["head-valve-motion", "engine-control-feedback"],
    relationship: "Compare requested and actual cam angles for the same bank, cam and operating point. Their response describes phase control. Mechanical base timing and valve travel each require their own evidence.",
    assumptions: ["Identify the PID definitions, units and reference", "Use the applicable response time and tolerance", "Confirm the actuation design before interpreting the oil or electrical control path"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
    source: reference("kia-cvvt-position-data", "Kia", "Tech Times vol. 20, no. 1, CVVT operation and scan data",
      "https://static.nhtsa.gov/odi/tsbs/2017/MC-10109843-9999.pdf#page=17"),
  },
} as const;
