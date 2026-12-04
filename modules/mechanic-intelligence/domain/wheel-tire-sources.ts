export const wheelTireSources = {
  nhtsaTireSafety: {
    sourceType: "REGULATORY", title: "NHTSA tire pressure, warning lamps and tire safety", revision: "TireWise",
    href: "https://www.nhtsa.gov/vehicle-safety/tires",
    applicability: "U.S. passenger-vehicle guidance on cold placard pressures, pressure monitoring and loss of inflation. Use the exact vehicle's placard and manual.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmBeadLeak: {
    sourceType: "OEM", title: "GM slow air loss at the tire and wheel interface", revision: "08-03-10-006I, March 2025",
    href: "https://static.nhtsa.gov/odi/tsbs/2025/MC-11017016-0001.pdf",
    applicability: "Listed GM vehicles with aluminum wheels. A bead-seat leak needs localization. A recurring low reading alone does not establish corrosion or a repair method.", use: "PUBLIC_LINK_REFERENCE",
  },
  michelinTread: {
    sourceType: "PART_MANUFACTURER", title: "Michelin tread wear and puncture inspection", revision: "Tread Problems",
    href: "https://www.michelinman.com/auto/auto-tips-and-advice/tire-damage/tread-problems",
    applicability: "Passenger-tire tread patterns and professional inspection of punctures. Repairability depends on the location, internal condition and applicable tire policy.", use: "PUBLIC_LINK_REFERENCE",
  },
  michelinSidewall: {
    sourceType: "PART_MANUFACTURER", title: "Michelin sidewall bulges and structural damage", revision: "Sidewall Problems",
    href: "https://www.michelinman.com/auto/auto-tips-and-advice/tire-damage/sidewall-problems",
    applicability: "Distinguishes an outward bulge from a construction indentation. A reported bulge needs immediate attention.", use: "PUBLIC_LINK_REFERENCE",
  },
  hondaIndirectTpms: {
    sourceType: "OEM", title: "Honda indirect tire-pressure monitoring and calibration", revision: "2019 owner's manual, TPMS",
    href: "https://techinfo.honda.com/rjanisis/pubs/OM/AH/ATXM1919OM/enu/ATXM1919OM.PDF#page=474",
    applicability: "This configuration infers inflation changes from wheel rotation. Calibration prerequisites and drive cycles depend on the vehicle.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmDirectTpms: {
    sourceType: "OEM", title: "GM direct tire-pressure sensor matching", revision: "2020 Chevrolet Bolt EV manual excerpt, NHTSA report 110-GTL-20-005",
    href: "https://static.nhtsa.gov/odi/ctr/9999/TRTR-646447-2020-005.pdf#page=69",
    applicability: "Direct-sensor example in the GM manual extract. Sensor registration, positions and service procedures depend on the installed system.", use: "PUBLIC_LINK_REFERENCE",
  },
} as const;
