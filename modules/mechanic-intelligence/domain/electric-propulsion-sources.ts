export const electricPropulsionSources = {
  toyotaHybridReady: {
    sourceType: "OEM", title: "Toyota hybrid start sequence and Ready indicator", revision: "Owner's manual OM0E311U, Power switch",
    href: "https://www.toyota.com/content/dam/toyotaowners/digital-owners-manual-v2/en/om0e311u/chapter/ch04se020401.html",
    applicability: "Toyota hybrid example of start prerequisites, Ready status and the auxiliary supply. Verify the actual model's controls.", use: "PUBLIC_LINK_REFERENCE",
  },
  nissanPowerLimit: {
    sourceType: "OEM", title: "Nissan LEAF propulsion power limitations and warnings", revision: "2026 LEAF owner's manual, Instruments and controls",
    href: "https://www.nissanusa.com/content/dam/Nissan/us/manuals-and-guides/leaf/2026/2026-nissan-leaf-owner-manual.pdf#page=204",
    applicability: "LEAF examples distinguish cold, hot and low-charge limits. Other vehicles require their own display interpretation, event data and limits.", use: "PUBLIC_LINK_REFERENCE",
  },
} as const;
