export const exhaustEmissionsSources = {
  vwEmissionsCodes: {
    sourceType: "OEM", title: "Volkswagen CC emissions monitor code descriptions", revision: "Quick Reference Specification Book, February 2014",
    href: "https://static.nhtsa.gov/odi/tsbs/2014/MC-10073287-2280.pdf",
    applicability: "Supports EVAP and oxygen-sensor code descriptions. Numerical thresholds and enabling criteria are calibration-specific.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmVaporLeak: {
    sourceType: "OEM", title: "GM fuel-vapor leak isolation", revision: "21-NA-124, 2021",
    href: "https://static.nhtsa.gov/odi/tsbs/2021/MC-10198890-9999.pdf",
    applicability: "GM examples of line connections, valve sealing and pressure-dependent leaks. Use the fitted system's test conditions.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmPurgeFlow: {
    sourceType: "OEM", title: "Cadillac purge flow during non-purge", revision: "PIP5634, 2019",
    href: "https://static.nhtsa.gov/odi/tsbs/2019/MC-10160630-9999.pdf",
    applicability: "2019 Cadillac XT4 2.0L example of a purge-path leak affecting the monitor. Verify routing and test conditions for the actual vehicle.", use: "PUBLIC_LINK_REFERENCE",
  },
  hellaOxygenSignal: {
    sourceType: "PART_MANUFACTURER", title: "HELLA lambda sensor testing", revision: "TechWorld lambda sensor diagnostic guide",
    href: "https://www.hella.com/techworld/us/technical/sensors-and-actuators/test-lambda-sensor/",
    applicability: "Comparison of sensor designs, wiring and signal checks. Signal units and expected response depend on the installed system.", use: "PUBLIC_LINK_REFERENCE",
  },
  navistarExhaustShield: {
    sourceType: "OEM", title: "Navistar exhaust heat-shield rattle inspection", revision: "NHTSA communication 10237465, 2023",
    href: "https://static.nhtsa.gov/odi/tsbs/2023/MC-10237465-0001.pdf",
    applicability: "Commercial-vehicle example of localizing shield vibration. Parts and repair instructions apply only to the listed equipment.", use: "PUBLIC_LINK_REFERENCE",
  },
} as const;
