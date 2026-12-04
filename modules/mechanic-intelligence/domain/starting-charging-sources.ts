export const startingChargingSources = {
  picoCompression: {
    sourceType: "PART_MANUFACTURER", title: "Pico Technology comparison and confirmation of cylinder compression", revision: "Compression testing, July 2025",
    href: "https://www.picoauto.com/library/picoscope-automotive-training/training/compression-testing-by-pico-technology",
    applicability: "A conventional starter-current comparison can identify uneven cylinder contributions for further testing. Use the applicable powertrain procedure.", use: "PUBLIC_LINK_REFERENCE",
  },
  densoStarter: {
    sourceType: "PART_MANUFACTURER", title: "DENSO starter troubleshooting", revision: "Publisher article",
    href: "https://www.denso-am.eu/news/starter-troubleshooting",
    applicability: "General conventional starter-circuit test concepts. Compare results with the actual vehicle’s procedure.", use: "PUBLIC_LINK_REFERENCE",
  },
  delcoCranking: {
    sourceType: "PART_MANUFACTURER", title: "Delco Remy starter cranking diagnostics", revision: "June 2023",
    href: "https://www.delcoremy.com/the-latest/2023/june-2023/tech-tip-diagnosing-starter-cranking-problems",
    applicability: "Illustrates battery and circuit isolation. Use the procedure for the installed battery and starter.", use: "PUBLIC_LINK_REFERENCE",
  },
  densoAlternator: {
    sourceType: "PART_MANUFACTURER", title: "DENSO alternator troubleshooting", revision: "Publisher article",
    href: "https://www.denso-am.eu/news/alternator-troubleshooting",
    applicability: "Illustrates a conventional alternator check under prescribed load and speed. Other architectures require their own procedures.", use: "PUBLIC_LINK_REFERENCE",
  },
  toyotaBattery: {
    sourceType: "OEM", title: "Toyota starting, charging and parasitic draw tests", revision: "QT611B, August 2020",
    href: "https://static.nhtsa.gov/odi/inv/2021/INRD-PE21005-17157.pdf#page=7",
    applicability: "Toyota example of parked-current testing. Follow the specific vehicle’s sleep conditions and limits.", use: "PUBLIC_LINK_REFERENCE",
  },
  hondaChargingIndicator: {
    sourceType: "OEM", title: "Honda Accord Hybrid 12-volt charging warning", revision: "2024 Accord Hybrid owner's manual",
    href: "https://techinfo.honda.com/rjanisis/pubs/OM/AH/A30B2424IOM/enu/details/131245047-15984.html",
    applicability: "This hybrid manual distinguishes a 12-volt charging warning from other indicators and gives stopping guidance. Consult the current instructions for the specific vehicle.", use: "PUBLIC_LINK_REFERENCE",
  },
  hyundaiAuxBatteryWarning: {
    sourceType: "OEM", title: "Hyundai IONIQ 5 12-volt charging warning", revision: "2026 U.S. NE1a owner's manual",
    href: "https://ownersmanual.hyundai.com/full_webhelp/NE1a/2026/en_US/warning_indicator_lights.html",
    applicability: "The 12-volt warning in this battery-electric application refers to the auxiliary electrical system. Follow the warning instructions for the specific vehicle.", use: "PUBLIC_LINK_REFERENCE",
  },
  vwLoadedDrop: {
    sourceType: "OEM", title: "Volkswagen loaded voltage-drop testing", revision: "97-20-01TT, April 2020",
    href: "https://static.nhtsa.gov/odi/tsbs/2020/MC-10174460-0001.pdf",
    applicability: "The specified Volkswagen model years illustrate how probe placement and applying a load localize loss within a circuit. Thresholds and test loads are vehicle-specific.", use: "PUBLIC_LINK_REFERENCE",
  },
  isuzuBatteryTest: {
    sourceType: "OEM", title: "Isuzu battery preparation and load testing", revision: "IB09-N-001H, December 2024",
    href: "https://static.nhtsa.gov/odi/tsbs/2025/MC-11012615-0001.pdf",
    applicability: "Isuzu's service guidance illustrates checking charge, testing under load and retesting after charging. Use the installed battery's chemistry, rating and approved test.", use: "PUBLIC_LINK_REFERENCE",
  },
} as const;
