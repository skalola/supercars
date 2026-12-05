export const coolingSources = {
  hellaEngineCooling: {
    sourceType: "PART_MANUFACTURER", title: "HELLA engine cooling system checks", revision: "Cooling system check, accessed December 2026",
    href: "https://www.hella.com/techworld/in/technical/car-cooling-system/cooling-system-check/",
    applicability: "General checks for display plausibility, radiator airflow, fan operation, thermostat response and coolant circulation. The installed system determines test conditions and limits.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmFanControl: {
    sourceType: "OEM", title: "GM intermittent cooling fan and control circuit example", revision: "09-06-03-007A, February 2012",
    href: "https://static.nhtsa.gov/odi/tsbs/2012/SB-10043844-5593.pdf",
    applicability: "The affected vehicles in this bulletin illustrate intermittent fan operation with a relay or harness fault. Relay layout and replacement instructions are application-specific.", use: "PUBLIC_LINK_REFERENCE",
  },
  subaruCoolantWarmup: {
    sourceType: "OEM", title: "Subaru thermostat opening and warm-up example", revision: "09-56-13, October 2013",
    href: "https://static.nhtsa.gov/odi/tsbs/2013/SB-10093365-2280.pdf",
    applicability: "Listed FA and FB engines illustrate early thermostat opening after a cold soak. Confirm the exact engine and current service information.", use: "PUBLIC_LINK_REFERENCE",
  },
  chryslerWarmupMonitor: {
    sourceType: "OEM", title: "Chrysler P0128 warm-up monitor example", revision: "18-016-13, April 2013",
    href: "https://static.nhtsa.gov/odi/tsbs/2013/MC-10188643-9999.pdf",
    applicability: "Listed PT Cruiser 2.4 L automatic configurations illustrate the influence of ambient conditions and monitor calibration on a warm-up fault.", use: "PUBLIC_LINK_REFERENCE",
  },
  audiCoolantSignal: {
    sourceType: "OEM", title: "Audi coolant-temperature plausibility monitor example", revision: "2014 A4/S4 Quick Reference Specification Book, September 2013",
    href: "https://static.nhtsa.gov/odi/tsbs/2013/MC-10204525-9999.pdf#page=188",
    applicability: "Engine-specific P0116 tables illustrate a stuck signal and plausibility checks. The thresholds and reference signals depend on the installed engine.", use: "PUBLIC_LINK_REFERENCE",
  },
  mercedesOilInCoolant: {
    sourceType: "OEM", title: "Mercedes-Benz oil in the coolant circuit example", revision: "LI20.30-P-069996, July 2019",
    href: "https://static.nhtsa.gov/odi/tsbs/2019/MC-10164297-9999.pdf",
    applicability: "Listed engine application illustrates oil entering coolant through a heat exchanger or internal engine path. A film in a reservoir alone cannot localize the source.", use: "PUBLIC_LINK_REFERENCE",
  },
  hellaCoolantContamination: {
    sourceType: "PART_MANUFACTURER", title: "HELLA coolant contamination types", revision: "Rinsing and ventilating cooling systems, accessed December 2026",
    href: "https://www.hella.com/techworld/en/technical/car-cooling-system/rinsing-and-ventilating-cooling-system/",
    applicability: "General examples include oil, corrosion and service residues. Fluid specifications and remediation depend on the affected system.", use: "PUBLIC_LINK_REFERENCE",
  },
} as const;
