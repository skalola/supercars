export const electricalCircuitSources = {
  gmIntermittentPower: {
    sourceType: "OEM", title: "GM intermittent loss of electrical functions", revision: "18-NA-161, March 2022",
    href: "https://static.nhtsa.gov/odi/tsbs/2022/MC-10209138-0001.pdf",
    applicability: "Listed GM trucks and SUVs illustrate concurrent resets, a shared supply or ground problem, and loaded cable checks. Ground locations and repair instructions depend on the vehicle.", use: "PUBLIC_LINK_REFERENCE",
  },
  flukeCircuitDrop: {
    sourceType: "TRUSTED_REFERENCE", title: "Fluke automotive voltage-drop diagnosis", revision: "Publisher technical article",
    href: "https://www.fluke.com/en/learn/blog/automotive/electrical-automotive-troubleshooting",
    applicability: "Measurement principles for loaded feeds, returns, shared sensor grounds and selection of the meter reference. Limits depend on the circuit and operating state.", use: "PUBLIC_LINK_REFERENCE",
  },
  hondaFuseRating: {
    sourceType: "OEM", title: "Honda Pilot fuse identification and rating", revision: "2025 Pilot owner's manual",
    href: "https://techinfo.honda.com/rjanisis/pubs/om/ah/at902525iom/enu/details/131247047-578285.html",
    applicability: "Owner guidance on specified fuse ratings and service-only fuses. Identify the actual vehicle's fuse and circuit in its manual.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmFusedHarness: {
    sourceType: "OEM", title: "GM blown fuse and harness chafing example", revision: "PIT5204, March 2013",
    href: "https://static.nhtsa.gov/odi/tsbs/2013/SB-10062867-2273.pdf",
    applicability: "Listed 2013 GM crossovers illustrate how a damaged harness can short a fused feed. The chafe location is vehicle-specific.", use: "PUBLIC_LINK_REFERENCE",
  },
  landRoverFusedLoad: {
    sourceType: "OEM", title: "Land Rover blower fuse and motor current investigation", revision: "Published 2020",
    href: "https://static.nhtsa.gov/odi/tsbs/2020/MC-10177165-0001.pdf",
    applicability: "Listed Land Rover applications illustrate checking current draw on a fused motor branch. The document reports an investigation and does not establish that the motor failed.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmWaterAtBcm: {
    sourceType: "OEM", title: "GM water entry and body control module inspection", revision: "21-NA-183, June 2022",
    href: "https://static.nhtsa.gov/odi/tsbs/2022/MC-10213703-0001.pdf",
    applicability: "Listed crossovers and VIN ranges illustrate relating a water-entry path to affected terminals. Verify circuit function and the leak source for the actual vehicle.", use: "PUBLIC_LINK_REFERENCE",
  },
} as const;

export const resistanceSource = {
  label: "Fluke resistance measurement guide",
  href: "https://www.fluke.com/en/learn/blog/digital-multimeters/how-to-measure-resistance",
};

export const scopeSource = { label: "PicoScope automotive oscilloscope guide",
  href: "https://www.picoauto.com/download/documents/manuals/DO253-12_oscilloscope_guide.pdf" };
