export const fuelAndDieselSources = {
  kiaFuelSupply: {
    sourceType: "OEM", title: "Kia fuel supply and rail-pressure diagnostic example", revision: "FUE 026, September 2013",
    href: "https://static.nhtsa.gov/odi/tsbs/2013/MC-10109702-9999.pdf#page=2",
    applicability: "Covers specified Kia GDI engines. General evidence for separating fuel supply from rail pressure and checking the sensor circuit.", use: "PUBLIC_LINK_REFERENCE",
  },
  volvoLowFuelPressure: {
    sourceType: "OEM", title: "Volvo low-side and rail fuel-pressure diagnostic example", revision: "RD24-31, December 2024",
    href: "https://static.nhtsa.gov/odi/tsbs/2025/MC-11012151-0001.pdf",
    applicability: "Applies to specified US24 Volvo VN trucks with both codes active. Examples of distinct low-side and rail codes and possible supply or signal causes.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmDpfSoot: {
    sourceType: "OEM", title: "GM diesel filter soot and pressure-signal example", revision: "17-NA-374, November 2024",
    href: "https://static.nhtsa.gov/odi/tsbs/2024/MC-11011991-0001.pdf",
    applicability: "Describes listed Duramax configurations. The soot calculation method, operating criteria and service procedure are vehicle-specific.", use: "PUBLIC_LINK_REFERENCE",
  },
} as const;
