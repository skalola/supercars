import { reference } from "./mechanical-measurement-evidence";

const fuel = reference("audi-tfsi-pump-follower", "Audi", "2013147/12, 2.0 TFSI pump drive inspection, pp. 1–3",
  "https://static.nhtsa.gov/odi/tsbs/2013/MC-10124680-9999.pdf#page=3");
const coolant = reference("audi-camshaft-coolant-pump-belt", "Audi", "Engine cooling, separate coolant pump drive",
  "https://static.nhtsa.gov/odi/tsbs/2015/MC-10124696-9999.pdf#page=27");
const fuelScope = { competencyIds: ["head-valve-motion", "engine-support-systems"], sourceApplicability: "SCOPED_SOURCE_EXAMPLE", source: fuel } as const;
const coolingScope = { competencyIds: ["head-valve-motion", "engine-heat-rejection"], sourceApplicability: "SCOPED_SOURCE_EXAMPLE" } as const;

export const camAccessoryEvidence = {
  fuelStroke: {
    ...fuelScope, id: "fuel-pump-drive-stroke",
    relationship: "On a lobe-driven high-pressure fuel pump, wear at the lobe or follower can shorten plunger travel. Rail pressure may then fall short of demand. Verify low-side fuel supply and compare requested and actual rail pressure at the same load before attributing the shortfall to the drive.",
    assumptions: ["Confirm a mechanical high-pressure stage", "Rail pressure does not measure mechanical stroke"],
  },
  follower: {
    ...fuelScope, id: "pump-follower-contact-path",
    relationship: "On the flat-follower design in Audi bulletin 2013147/12, a hole through the follower permits direct contact between the pump plunger tip and the cam lobe. Have the shop inspect all three surfaces. The bulletin bases pump replacement on excessive wear at the tip.",
    assumptions: ["Match the application and follower design", "Distinguish a perforated follower from ordinary surface marks"],
  },
  normalFace: {
    ...fuelScope, id: "pump-follower-normal-surface",
    relationship: "Audi’s bulletin distinguishes normal follower-face wear from a concave or perforated base. A normal inspection gives no basis under that bulletin to replace the follower or camshaft. If rail pressure still falls short, check the supply and pressure control under the conditions of the fault.",
    assumptions: ["A normal face must be established by inspection", "An intact but concave base can still be excessively worn"],
  },
  coupling: {
    id: "vacuum-pump-cam-coupling", competencyIds: ["head-valve-motion", "brake-pedal-pressure"], sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
    source: reference("toyota-vacuum-pump-cam-coupling", "Toyota", "21TA09, camshaft coupling inspection, page 15",
      "https://static.nhtsa.gov/odi/rcl/2021/RCRIT-21V890-0570.pdf#page=15"),
    relationship: "On a directly driven vacuum pump, torque passes through a coupling at the end of the camshaft. Check both mating ends for cracks or fractures when the pump fails. A new pump still needs an intact drive. Toyota’s 21TA09 inspection applies to specific Camry vehicles.",
    assumptions: ["Identify a cam-end coupling", "Verify recall applicability separately by VIN"],
  },
  lubrication: {
    id: "rotary-vacuum-pump-lubrication-and-drive-load", competencyIds: ["head-valve-motion", "oil-circulation"], sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
    source: reference("pierburg-rotary-vacuum-pump-lubrication", "Pierburg", "Rotary vacuum pumps and insufficient lubricating oil supply",
      "https://www.ms-motorservice.com/int/en/technipedia/damage-to-vacuum-pumps-due-to-insufficient-lubricating-oil-supply-561"),
    relationship: "An oil-fed rotary vacuum pump can seize if its local oil feed is obstructed. A seized pump can overload the camshaft drive. Check oil delivery at the pump using the specified procedure and inspect the coupling before fitting another pump.",
    assumptions: ["Confirm an engine-oil-fed rotary pump", "Oil level alone does not verify flow through the pump feed"],
  },
  belt: {
    ...coolingScope, id: "separate-cam-driven-coolant-pump-belt", source: coolant,
    relationship: "In Audi’s cited design, a separate toothed belt transfers motion from the exhaust camshaft to the coolant pump. An intact main timing belt establishes nothing about that second belt’s teeth or engagement. Identify the pump drive on the diagram for the installed engine.",
    assumptions: ["Some coolant pumps use a different drive or an electric motor", "Verify the engine-specific belt layout"],
  },
  flow: {
    ...coolingScope, id: "coolant-pump-drive-to-impeller",
    source: reference("hella-mechanical-pump-drive-and-flow", "HELLA", "Mechanical water pump construction and impeller faults",
      "https://www.hella.com/techworld/au/technical/car-cooling-system/defective-water-pump/"),
    relationship: "A turning drive pulley shows motion at the input. Coolant flow also depends on the shaft driving an intact impeller and an open circulation path. Check the mechanical connection and the specified circulation test before assigning a pump fault.",
    assumptions: ["Identify the mechanical pump being observed", "Temperature alone cannot isolate the pump"],
  },
} as const;
