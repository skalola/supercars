export const drivelineMotionSources = {
  bmwTurningClick: {
    sourceType: "OEM", title: "BMW front axle clicking on turns", revision: "B31 01 17, March 2018",
    href: "https://static.nhtsa.gov/odi/tsbs/2018/MC-10136338-9999.pdf",
    applicability: "F85 and F86 examples of distinguishing a wheel-side joint from a wheel-end contact noise. Verify the fitted axle and source before applying any service procedure.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmColdTurnClick: {
    sourceType: "OEM", title: "GM cold-weather clicking on sharp turns", revision: "PIT6337A, February 2025",
    href: "https://static.nhtsa.gov/odi/tsbs/2025/MC-11014466-0001.pdf",
    applicability: "Applies to the listed electric vehicles under specified conditions. A click alone does not establish axle damage.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmVibrationOrders: {
    sourceType: "OEM", title: "GM measuring wheel and propeller-shaft vibration frequencies", revision: "00-03-10-006P, April 2024",
    href: "https://static.nhtsa.gov/odi/tsbs/2024/MC-10253770-0001.pdf",
    applicability: "GM cars and light trucks within bulletin scope. Compare the measured frequency with rotational speeds for the actual vehicle. Published example values depend on configuration.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmTorqueReversal: {
    sourceType: "OEM", title: "GM driveline clunk during torque reversal", revision: "99-04-20-002L, June 2021",
    href: "https://static.nhtsa.gov/odi/tsbs/2021/MC-10200154-9999.pdf",
    applicability: "Listed GM vehicles illustrate cumulative driveline clearance and comparison with a like vehicle. Acceptability depends on the configuration and inspection.", use: "PUBLIC_LINK_REFERENCE",
  },
} as const;
