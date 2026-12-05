export const airAndBoostSources = {
  vwBoostSignals: {
    sourceType: "OEM", title: "VW boost-pressure control and signal plausibility examples", revision: "2013 Passat Quick Reference Specification Book, September 2012",
    href: "https://static.nhtsa.gov/odi/tsbs/2012/MC-10156124-9999.pdf#page=148",
    applicability: "Passat engine-specific DTC tables distinguish an overboost or underboost monitor from a pressure-signal performance monitor. Limits depend on the engine.",
    use: "PUBLIC_LINK_REFERENCE",
  },
  audiAirMonitor: {
    sourceType: "OEM", title: "Audi airflow performance and correlation monitor examples", revision: "2014 TT Quick Reference Specification Book",
    href: "https://static.nhtsa.gov/odi/tsbs/2013/MC-10203515-9999.pdf#page=129",
    applicability: "The TT diagnostic tables distinguish P0101 airflow range/performance from P0068 intake-to-throttle correlation. Monitor criteria depend on calibration.",
    use: "PUBLIC_LINK_REFERENCE",
  },
  gmBoostControl: {
    sourceType: "OEM", title: "GM boost-control and intake-path diagnostic examples", revision: "PIP5927D, February 2026",
    href: "https://static.nhtsa.gov/odi/tsbs/2026/MC-11029299-0001.pdf",
    applicability: "Listed 2023–2026 Equinox and Terrain with the 1.5 LSD engine. Illustrates distinct charge-air, pressure signal and wastegate control checks. Verify actuator design on the actual engine.",
    use: "PUBLIC_LINK_REFERENCE",
  },
  nissanChargeAir: {
    sourceType: "OEM", title: "Nissan underboost diagnostic example", revision: "NTB19-017, February 2019",
    href: "https://static.nhtsa.gov/odi/tsbs/2019/MC-10154687-9999.pdf#page=2",
    applicability: "2016–2019 Titan XD with Cummins 5.0 L diesel. Use the fitted system’s service information for test methods.",
    use: "PUBLIC_LINK_REFERENCE",
  },
  fordHighFlowMixture: {
    sourceType: "OEM", title: "Ford example of airflow bias at different engine loads", revision: "98-23-10, November 1998",
    href: "https://downloads.innova.com/tsb-files/38000/tsb98-23-10.pdf",
    applicability: "Historical Ford bulletin hosted by Innova. Listed applications illustrate how underreported airflow can affect mixture as airflow rises. Its calibration and limits are specific to those vehicles.",
    use: "PUBLIC_LINK_REFERENCE",
  },
  fordAirPlausibility: {
    sourceType: "OEM", title: "Ford air-path and pressure-signal comparison example", revision: "09-15-6, 2009",
    href: "https://www.fordservicecontent.com/Ford_Content/pubs/content/~WT/~MUS~LEN/3633/tsb09-15-06.htm",
    applicability: "Listed 6.0 L diesel vehicles. Illustrates validating the pressure reference and inspecting the air path before localizing a signal fault.",
    use: "PUBLIC_LINK_REFERENCE",
  },
  hyundaiAirCorrelation: {
    sourceType: "OEM", title: "Hyundai intake pressure, airflow and throttle correlation example", revision: "21-01-041H, 2021",
    href: "https://static.nhtsa.gov/odi/tsbs/2021/MC-10196482-0001.pdf",
    applicability: "Campaign for specified 2020 Elantra 2.0 L vehicles. Confirms the P0068 monitor meaning and illustrates why calibration applicability matters.",
    use: "PUBLIC_LINK_REFERENCE",
  },
  fordThrottleControl: {
    sourceType: "OEM", title: "Ford electronic throttle command and feedback", revision: "07-2-2, January 2007",
    href: "https://www.fordservicecontent.com/Ford_Content/pubs/content/~WT/~MUS~LEN/3548/tsb07-02-02.htm",
    applicability: "Listed 2005–2007 Five Hundred, Freestyle and Montego applications illustrate comparing measured and desired throttle angle. Pedal input, requested throttle angle and measured angle have different meanings.",
    use: "PUBLIC_LINK_REFERENCE",
  },
  vwPedalOverride: {
    sourceType: "OEM", title: "Volkswagen brake and accelerator input example", revision: "NHTSA filing MC-10159807, 2019",
    href: "https://static.nhtsa.gov/odi/tsbs/2019/MC-10159807-0001.pdf",
    applicability: "Listed electronic-power-control vehicles illustrate engine torque being intentionally limited with brake input. Check the installed system and its control states.",
    use: "PUBLIC_LINK_REFERENCE",
  },
} as const;
