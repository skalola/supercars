export const engineCombustionSources = {
  vwMisfireDistribution: {
    sourceType: "OEM", title: "VW gasoline misfire diagnostic aid", revision: "01-16-13, June 2021",
    href: "https://static.nhtsa.gov/odi/tsbs/2021/MC-10198232-0001.pdf",
    applicability: "2008–2022 VW gasoline vehicles listed in the bulletin, excluding Routan. Illustrates checking cylinder distribution and comparing one ignition component at a time.",
    use: "PUBLIC_LINK_REFERENCE",
  },
  gmCylinderLeakage: {
    sourceType: "OEM", title: "GM example of localizing cylinder leakage", revision: "18-NA-171, July 2020",
    href: "https://static.nhtsa.gov/odi/tsbs/2020/MC-10178953-9999.pdf",
    applicability: "Specified GM engines with a misfire and low compression. Illustrates distinguishing valve leakage from leakage toward the crankcase. Repair decisions depend on the installed engine.",
    use: "PUBLIC_LINK_REFERENCE",
  },
  gmIdleLoad: {
    sourceType: "OEM", title: "GM example of a stall with accessory load at idle", revision: "PIT3116B, 2020 bulletin",
    href: "https://static.nhtsa.gov/odi/tsbs/2020/MC-10176314-9999.pdf",
    applicability: "Listed GM trucks and SUVs illustrate idle airflow and added accessory load. Their service procedure applies only to the covered configurations.",
    use: "PUBLIC_LINK_REFERENCE",
  },
  mackCrankingSignal: {
    sourceType: "OEM", title: "Mack V-MAC cranking speed and control module power example", revision: "Service article filed May 2022",
    href: "https://static.nhtsa.gov/odi/tsbs/2022/MC-10213291-0001.pdf",
    applicability: "The V-MAC example separates mechanical rotation from a reported speed signal and module power. Its voltage and speed thresholds are specific to this application.",
    use: "PUBLIC_LINK_REFERENCE",
  },
  doeFuelOctane: {
    sourceType: "TRUSTED_REFERENCE", title: "DOE and EPA guide to gasoline octane and engine knock", revision: "Selecting the Right Octane Fuel, consulted December 2026",
    href: "https://www.fueleconomy.gov/feg/octane.shtml",
    applicability: "Explains knock resistance in gasoline engines. Use the vehicle’s manual and the same octane rating scale when comparing grades.",
    use: "PUBLIC_LINK_REFERENCE",
  },
} as const;
