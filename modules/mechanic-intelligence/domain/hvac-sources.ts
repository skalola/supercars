import { reference } from "./mechanical-measurement-evidence";

export const hvacSources = {
  hellaCoolingCapacity: {
    sourceType: "PART_MANUFACTURER", title: "HELLA A/C cooling capacity diagnosis", revision: "Car air-conditioning service, testing the cooling capacity",
    href: "https://www.hella.com/techworld/us/technical/car-air-conditioning/car-air-conditioning/",
    applicability: "Pressure and outlet temperature depend on refrigerant circuit design, heat load and condenser airflow. Use the fitted system's performance test.", use: "PUBLIC_LINK_REFERENCE",
  },
  vwBlowerDiagnosis: {
    sourceType: "OEM", title: "Volkswagen blower motor and control circuit diagnosis", revision: "TT 80-13-01",
    href: "https://static.nhtsa.gov/odi/tsbs/2018/MC-10149907-9999.pdf",
    applicability: "Specified Passat and Tiguan systems illustrate motor, obstruction, power, ground and control faults. Codes and wiring are configuration-specific.", use: "PUBLIC_LINK_REFERENCE",
  },
  hellaHeaterFlow: {
    sourceType: "PART_MANUFACTURER", title: "HELLA coolant-fed cabin heater diagnosis", revision: "Cooling system check, vehicle heating does not warm up",
    href: "https://www.hella.com/techworld/uk/technical/car-cooling-system/cooling-system-check/",
    applicability: "For a coolant-fed heater, compare available heat, exchanger flow and flap position. Confirm which circuit supplies cabin heat.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmIdleHeat: {
    sourceType: "OEM", title: "GM rear cabin heat at idle", revision: "PIT6373, April 2025",
    href: "https://static.nhtsa.gov/odi/tsbs/2025/MC-11017794-0001.pdf",
    applicability: "Listed GM SUVs with a rear heater circuit. Idle flow, trapped air and coolant level can affect rear heat. The example does not establish normal behavior on other vehicles.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmModePosition: {
    sourceType: "OEM", title: "GM HVAC mode control position loss", revision: "PIT5660, March 2019",
    href: "https://static.nhtsa.gov/odi/tsbs/2019/MC-10156909-9999.pdf",
    applicability: "Listed Silverado and Sierra applications illustrate lost actuator position. Check the fitted control and physical response before selecting a procedure.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmModeLinkage: {
    sourceType: "OEM", title: "GM HVAC mode controls, cables and door binding", revision: "19-NA-015, June 2022",
    href: "https://static.nhtsa.gov/odi/tsbs/2022/MC-10214857-0001.pdf",
    applicability: "Listed Trax and Tracker vehicles illustrate cable, gear engagement and physical door checks. Housing and linkage details vary.", use: "PUBLIC_LINK_REFERENCE",
  },
  doeElectricHeat: {
    sourceType: "REGULATORY", title: "U.S. Department of Energy on electric cabin heating", revision: "Winterizing Your Electric Vehicle",
    href: "https://www.energy.gov/articles/winterizing-your-electric-vehicle",
    applicability: "EVs may use a heat pump, resistance heating or both. Diagnostic commands and service limits require the vehicle's own information.", use: "PUBLIC_LINK_REFERENCE",
  },
  fordDefrost: {
    sourceType: "OEM", title: "Ford windshield defrost and visibility", revision: "Owner guide, climate controls",
    href: "https://www.fordservicecontent.com/ford_content/catalog/owner_guides/99f23og1e.pdf#page=26",
    applicability: "Owner guidance on demisting and unobstructed windshield outlets. Follow the vehicle's defrost controls and restore visibility before travel.", use: "PUBLIC_LINK_REFERENCE",
  },
} as const;

export const condenserAirEvidence = {
  id: "condenser-air-stream-temperature-change", competencyIds: ["refrigeration-heat-transfer"],
  relationship: "Compare the outlet air temperature with the inlet air temperature in the same condenser test. A rise indicates sensible heating of that air stream.",
  assumptions: ["Both probes measure air across the same condenser under comparable conditions",
    "Temperature change alone does not quantify heat flow or establish refrigerant charge or condenser serviceability"],
  source: reference("hella-condenser-heat-transfer", "HELLA", hvacSources.hellaCoolingCapacity.revision, hvacSources.hellaCoolingCapacity.href),
} as const;
