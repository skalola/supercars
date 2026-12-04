export const fuelAndDieselSources = {
  bmwExtendedCrank: {
    sourceType: "OEM", title: "BMW N54 extended-crank diagnostic example", revision: "SI B12 55 06, May 2013",
    href: "https://static.nhtsa.gov/odi/tsbs/2013/MC-10149587-9999.pdf",
    applicability: "Listed N54 vehicles illustrate investigating fuel pressure during an extended start after a soak. The test plan and pressure criteria are configuration-specific.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmHotFuelPressure: {
    sourceType: "OEM", title: "GM hot restart and external fuel leak example", revision: "15-06-04-004A, July 2017",
    href: "https://static.nhtsa.gov/odi/tsbs/2017/MC-10126069-9999.pdf",
    applicability: "2011–2016 Chevrolet Cruze with LUW or LWE engines. The bulletin describes an external leak or hot restart problem and the possibility of excessive pressure after shutdown.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmHotDieselFuel: {
    sourceType: "OEM", title: "GM hot diesel restart and fuel-quality example", revision: "PIP3504D, October 2015",
    href: "https://static.nhtsa.gov/odi/tsbs/2015/MC-10114873-9999.pdf",
    applicability: "Listed 6.6 L GM diesel configurations illustrate checking the fuel during a warm-restart complaint. Fuel properties and test criteria depend on the application.", use: "PUBLIC_LINK_REFERENCE",
  },
  fordFuelOdor: {
    sourceType: "OEM", title: "Ford owner notice on fuel odor and visible leaks", revision: "Recall 22S01, January 2022",
    href: "https://static.nhtsa.gov/odi/tsbs/2022/MC-10208114-0001.pdf#page=4",
    applicability: "Owner precautions from a recall of specified Ford 6.7 L diesel vehicles. Only a VIN-specific recall check establishes coverage.", use: "PUBLIC_LINK_REFERENCE",
  },
  fordWrongFuel: {
    sourceType: "OEM", title: "Ford owner guidance on incorrect fuel", revision: "CG3964en, 2023 edition, fuel and refueling",
    href: "https://www.fordservicecontent.com/Ford_Content/Catalog/owner_information/CG3964en-202307-20231024102400.pdf#page=248",
    applicability: "The diesel/gasoline refueling section describes keeping the engine off after an incorrect fill. Refer to the manual for the actual vehicle.", use: "PUBLIC_LINK_REFERENCE",
  },
  vwDieselRailDiagnostics: {
    sourceType: "OEM", title: "Volkswagen TDI rail-pressure and sensor diagnostic example", revision: "23 17 05 / 2041063, June 2017",
    href: "https://static.nhtsa.gov/odi/tsbs/2017/MC-10157280-9999.pdf",
    applicability: "Applies to the listed 2009–2012 TDI vehicles and engine codes. It distinguishes the code meanings and illustrates checking the supply side before a pump decision.", use: "PUBLIC_LINK_REFERENCE",
  },
  fordDieselColdStart: {
    sourceType: "OEM", title: "Ford diesel cold-start owner guidance", revision: "Owner’s manual, starting a diesel engine, variant 3642",
    href: "https://www.fordservicecontent.com/Ford_Content/vdirsnet/OwnerManual/Home/Content?ProcUid=G1730564&Uid=G1730560&buildType=web&countryCode=USA&div=f&languageCode=en&userMarket=USA&vFilteringEnabled=False&variantid=3642",
    applicability: "Illustrates preheat operation and starting safety on the vehicle covered by this manual. Use the exact vehicle manual for starting instructions.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmDieselColdPreheat: {
    sourceType: "OEM", title: "GM diesel cold-start and glow-control example", revision: "PIP5562, March 2018",
    href: "https://static.nhtsa.gov/odi/tsbs/2018/MC-10137192-9999.pdf",
    applicability: "Listed L5P applications illustrate why an illuminated preheat indicator alone does not verify that the plugs were energized.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmDieselHardStart: {
    sourceType: "OEM", title: "GM diesel hard-start and rail-pressure diagnostic example", revision: "16-NA-102, May 2021",
    href: "https://static.nhtsa.gov/odi/tsbs/2021/MC-10198837-9999.pdf",
    applicability: "The covered LML and LGH applications illustrate the need for vehicle-specific hard-start and rail-pressure diagnosis. Do not generalize the bulletin’s repairs or specifications.", use: "PUBLIC_LINK_REFERENCE",
  },
  fordDefWarnings: {
    sourceType: "OEM", title: "Ford DEF level and system warning examples", revision: "Owner’s manual, information messages, variant 6686",
    href: "https://www.fordservicecontent.com/Ford_Content/vdirsnet/OwnerManual/Home/Content?ProcUid=G1844055&Uid=G1844053&buildtype=web&countryCode=USA&div=f&languageCode=EN&userMarket=CAN&vFilteringEnabled=False&variantid=6686",
    applicability: "Examples of separate level and malfunction warnings in the cited Ford manual. Use the exact vehicle manual for any refill or restriction instructions.", use: "PUBLIC_LINK_REFERENCE",
  },
  volvoDefWarnings: {
    sourceType: "OEM", title: "Volvo DEF level and quality diagnostic examples", revision: "Service article and FSB 258-040, 2021–2022",
    href: "https://static.nhtsa.gov/odi/tsbs/2022/MC-10209675-0001.pdf#page=2",
    applicability: "The listed Volvo trucks and codes illustrate quantity, sensing and quality distinctions. Service steps apply only within that scope.", use: "PUBLIC_LINK_REFERENCE",
  },
  ramDefQuality: {
    sourceType: "OEM", title: "Stellantis DEF quality monitor example", revision: "STAR Online S1625000007 Rev. A, February 2021",
    href: "https://static.nhtsa.gov/odi/tsbs/2021/MC-10188738-9999.pdf",
    applicability: "Illustrates collecting scan and fluid evidence on the configuration described. Monitor inputs vary by vehicle and year.", use: "PUBLIC_LINK_REFERENCE",
  },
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
