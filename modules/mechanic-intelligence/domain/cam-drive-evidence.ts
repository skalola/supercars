import { reference } from "./mechanical-measurement-evidence";

const competencyIds = ["head-valve-motion", "engine-mechanical-condition"];
const extension = reference("vw-chain-extension-check", "Volkswagen", "TT 10-18-01, maximum tensioner travel on listed engines",
  "https://static.nhtsa.gov/odi/tsbs/2018/MC-10149892-9999.pdf#page=1");
const measuringTool = reference("daimler-om651-chain-assessment", "Daimler", "OM651 measuring tensioner and sprocket inspection, May 2017",
  "https://static.nhtsa.gov/odi/tsbs/2017/MC-10119689-9999.pdf#page=2");
const belt = reference("continental-timing-drive-faults", "Continental", "Timing belt fault diagnosis and belt-in-oil designs",
  "https://www.continental-engineparts.com/eu/getmedia/39aff0cc-b87a-44c5-91bd-3899aae89fe6/CT_PTG_AAM_Workbook_EN.pdf");

export const camDriveEvidence = {
  guide: {
    id: "timing-chain-guide-integrity", competencyIds,
    source: reference("mini-n14-chain-guide-inspection", "MINI", "N14 guide rail and fragment inspection, SI M11 04 13",
      "https://static.nhtsa.gov/odi/tsbs/2014/SB-10054635-8404.pdf#page=4"),
    relationship: "The guide rail supports the chain path. If a rail has fractured, account for the missing material. Fragments can reach the oil pan. Follow the engine-specific inspection procedure before returning the drive to service.",
    assumptions: ["Confirm that the material came from this drive", "A tensioner measurement does not establish guide integrity"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
  gear: {
    id: "cam-drive-gear-mesh-backlash", competencyIds,
    source: reference("volvo-cam-drive-gear-backlash", "Volvo Group", "Timing gear mesh inspection, indicator position and backlash, March 2023",
      "https://static.nhtsa.gov/odi/tsbs/2023/MC-10233513-0001.pdf#page=106"),
    relationship: "Backlash is the free movement between meshing gear teeth when direction reverses. Measure at the specified tooth and gear pair with the other gear held as prescribed. Compare the indicator travel with the range for that mesh.",
    assumptions: ["Confirm a gear-to-gear drive", "Free movement across the whole drive can include multiple meshes", "Check tooth condition separately from mesh clearance"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
  extension: {
    id: "chain-tensioner-extension-at-inspection-position", competencyIds, source: extension,
    relationship: "On drives using a visible-spline check, tensioner position changes with crank position. Compare the count at maximum extension with the threshold for that engine and tensioner design.",
    assumptions: ["Confirm that the procedure counts visible piston splines", "A passing count evaluates only this wear criterion", "A correlation code or rattle alone does not measure chain wear"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
  method: {
    id: "chain-wear-measurement-method-and-tool", competencyIds, source: measuringTool,
    relationship: "A measuring tensioner reports tool displacement in length units. An installed tensioner's visible spline count is a different method. Each requires its own setup and service limit.",
    assumptions: ["Identify the engine and fitted drive", "Match the measuring tool and the engine-specific procedure, including any mileage condition"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
  sprocket: {
    id: "cam-sprocket-working-face-condition", competencyIds, source: measuringTool,
    relationship: "A uniform polished contact track can occur in service. Inspect the loaded tooth faces for pitting and the tips for breakage, then compare the findings with the criteria for that sprocket revision.",
    assumptions: ["Confirm the installed sprocket revision", "A polished surface alone does not establish metal loss or chain elongation"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
  edge: {
    id: "timing-belt-edge-wear-and-tracking", competencyIds, source: belt,
    relationship: "Wear concentrated on one belt edge points to a tracking problem. Check pulley alignment, flange damage and bearing play before fitting a replacement belt.",
    assumptions: ["Identify the cam drive belt", "Inspect the mating drive components as well as the belt"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
  teeth: {
    id: "timing-belt-tooth-loss-and-mesh", competencyIds, source: belt,
    relationship: "Stripped teeth can let the cam lose timing. Check the specified tension, inspect for debris, and check idlers and driven pulleys for a seized bearing.",
    assumptions: ["Identify actual tooth loss", "Verify mechanical timing using the engine-specific procedure before restarting"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
  oil: {
    id: "timing-belt-oil-exposure-by-design", competencyIds, source: belt,
    relationship: "A wet timing belt is designed to run in the approved oil. Check oil specification, service history and belt condition. On a dry belt, trace any oil leak and assess the contaminated belt under the maker’s procedure.",
    assumptions: ["Establish whether the installed timing belt is dry or belt-in-oil", "Oil presence alone cannot diagnose a wet belt"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
} as const;
