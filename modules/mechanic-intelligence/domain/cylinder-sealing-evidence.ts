import { reference } from "./mechanical-measurement-evidence";

export const cylinderLeakPaths = [
  { outlet: /\b(?:intake|inlet|throttle (?:body|opening|bore)|airbox)\b/, label: "intake valve sealing",
    interpretation: "Air reaching the intake directs attention to the intake valve and its seat." },
  { outlet: /\b(?:exhaust(?: port| pipe)?|tailpipe|muffler)\b/, label: "exhaust valve sealing",
    interpretation: "Air reaching the exhaust directs attention to the exhaust valve and its seat." },
  { outlet: /\b(?:crankcase|dipstick|oil (?:cap|filler))\b/, label: "piston and cylinder sealing",
    interpretation: "Some air can pass the rings normally. Excess leakage here points toward the rings, piston or cylinder wall." },
  { outlet: /\b(?:coolant|radiator|expansion (?:bottle|tank)|cooling system)\b/, label: "a path into the cooling system",
    interpretation: "Bubbles during cylinder pressurization support a path to the water jacket. A head gasket or cracked casting can create it." },
  { outlet: /\b(?:neighbou?ring|next|adjacent) (?:cylinder|(?:spark )?plug hole)\b/, label: "a path between cylinders",
    interpretation: "Air reaching the neighboring cylinder suggests a passage between cylinders. Investigate the head gasket and sealing surfaces." },
] as const;

const competencyIds = ["engine-mechanical-condition", "driveability-observations"];
export const cylinderSealingEvidence = {
  cranking: {
    id: "matched-cranking-compression-readings", competencyIds,
    relationship: "Compare cylinder pressures at matched cranking speed and test conditions. The lowest reading and the total spread guide confirmation against engine-specific limits.",
    assumptions: ["Use an identified cylinder order and one pressure unit", "Check the procedure, engine temperature and cranking speed", "An increase during an authorized wet retest can implicate piston-to-bore sealing"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
    source: reference("mitsubishi-compression-check", "Mitsubishi", "2023 service manual correction, attached sheet 4, page 12", "https://static.nhtsa.gov/odi/tsbs/2023/MC-10237504-0001.pdf#page=12"),
  },
  relative: {
    id: "relative-cranking-compression-balance", competencyIds,
    relationship: "The relative compression waveform compares cylinder loading during cranking. A gauge measurement supplies the absolute pressure needed to check the service minimum.",
    assumptions: ["Comparable engine speed", "Identify the cylinder using an appropriate synchronization reference"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
    source: reference("gm-relative-compression-waveform", "GM", "19-NA-232, October 2019, waveform interpretation", "https://static.nhtsa.gov/odi/tsbs/2019/MC-10168238-9999.pdf#page=9"),
  },
  static: {
    id: "cranking-pressure-and-static-sealing", competencyIds,
    relationship: "Low cranking pressure with acceptable static leakage calls for checking the cranking test, cylinder filling and valve motion.",
    assumptions: ["Compare with the applicable pressure and leakage references", "Static pressure retention samples the cylinder with its valves closed"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
    source: reference("subaru-static-cylinder-test", "Subaru", "October 2022 TechTIPS, pages 10–11", "https://static.nhtsa.gov/odi/tsbs/2022/MC-10226875-0001.pdf#page=11"),
  },
  path: {
    id: "cylinder-leakage-escape-path", competencyIds: ["engine-mechanical-condition", "head-valve-motion"],
    relationship: "With the piston at compression top dead center and both valves closed, the outlet of escaping test air localizes a possible sealing path.",
    assumptions: cylinderLeakPaths.map(path => path.interpretation),
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
    source: reference("bmw-n74-cylinder-leakage", "BMW Group", "N74 cylinder leakage test, PuMA 65503553-01", "https://static.nhtsa.gov/odi/tsbs/2020/MC-10184604-9999.pdf#page=1"),
  },
} as const;
