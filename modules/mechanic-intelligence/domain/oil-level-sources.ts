export const oilLevelSources = {
  gmOilLeakIsolation: {
    sourceType: "OEM", title: "GM oil-filter area leak identification example", revision: "PIP5392, April 2016",
    href: "https://static.nhtsa.gov/odi/tsbs/2016/SB-10083859-5448.pdf#page=1",
    applicability: "Specified GM V6 applications illustrate distinguishing a filter seal from a nearby gasket or sealing surface.", use: "PUBLIC_LINK_REFERENCE",
  },

  gmOilUseAndDilution: {
    sourceType: "OEM", title: "GM engine oil consumption and dilution guidance", revision: "01-06-01-011Q, October 2024",
    href: "https://static.nhtsa.gov/odi/tsbs/2024/MC-11010490-0001.pdf",
    applicability: "Covered GM passenger cars and light trucks illustrate measurement conditions, external leakage, consumption and dilution. Rates and warranty criteria depend on engine and duty cycle.", use: "PUBLIC_LINK_REFERENCE",
  },
  detroitServiceLeak: {
    sourceType: "OEM", title: "Detroit oil leak diagnosis after service", revision: "GHG17 Medium Duty, March 2017",
    href: "https://static.nhtsa.gov/odi/tsbs/2017/MC-10142106-9999.pdf#page=2",
    applicability: "This medium-duty example distinguishes residual oil from active leakage at serviced interfaces. Engine layout and inspection procedures are application-specific.", use: "PUBLIC_LINK_REFERENCE",
  },
  kiaOilLevelRange: {
    sourceType: "OEM", title: "Kia engine-specific oil level check", revision: "2022 NQ5S UK owner’s manual",
    href: "https://ownersmanual.kia.com/full_webhelp/NQ5S/2022/en_GB/topics/chapter8_6_1.html",
    applicability: "Specified Smartstream engines illustrate different acceptable ranges and high-reading instructions. Use the manual for the installed engine.", use: "PUBLIC_LINK_REFERENCE",
  },
} as const;
