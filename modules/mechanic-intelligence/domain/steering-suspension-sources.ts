export const steeringSuspensionSources = {
  steeringJointBinding: {
    sourceType: "REGULATORY", title: "NHTSA investigation of steering shaft joint binding", revision: "VRTC testing of Sedona and Sienna steering effort",
    href: "https://static.nhtsa.gov/odi/inv/2008/INME-EA08024-61796P.pdf",
    applicability: "Documents mechanical binding in joints on the investigated vehicles. Localization and steering effort criteria depend on the fitted linkage.", use: "PUBLIC_LINK_REFERENCE",
  },
  bendixSteeringSupply: {
    sourceType: "PART_MANUFACTURER", title: "Bendix hydraulic steering supply and binding checks", revision: "Power Steering Gear Technical & Application Guide, hard steering",
    href: "https://static.nhtsa.gov/odi/tsbs/2023/MC-10245039-0001.pdf#page=24",
    applicability: "Commercial hydraulic steering gear examples distinguish supply, flow restrictions and linkage resistance. Use the actual vehicle's procedure and pressure and flow limits.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmEpsInterruption: {
    sourceType: "OEM", title: "GM electric steering assist interruption during a voltage drop", revision: "Recall 17V-414",
    href: "https://static.nhtsa.gov/odi/rcl/2017/RCLRPT-17V414-9168.PDF",
    applicability: "Scoped GM electric steering systems illustrate lost and returning assistance during a supply interruption. Thresholds and recall applicability are vehicle-specific.", use: "PUBLIC_LINK_REFERENCE",
  },
  nissanEpsInput: {
    sourceType: "OEM", title: "Nissan electric steering torque sensor connection", revision: "PMA10, recall 22V-693",
    href: "https://static.nhtsa.gov/odi/rcl/2022/RCMN-22V693-3919.pdf",
    applicability: "Affected Nissan electric steering assemblies illustrate interruption of a torque input. Use VIN and service information to determine applicability.", use: "PUBLIC_LINK_REFERENCE",
  },
  kybRideControl: {
    sourceType: "PART_MANUFACTURER", title: "KYB ride control and damper mounting inspection", revision: "When to Replace Shocks & Struts",
    href: "https://www.kyb.com/resources/shocks-struts-101/for-diyers/when-to-replace-shocks-struts/",
    applicability: "Identifies repeated body movement and mounting damage as inspection clues. A driver's observation alone cannot select a damper.", use: "PUBLIC_LINK_REFERENCE",
  },
  monroeSpringCondition: {
    sourceType: "PART_MANUFACTURER", title: "Monroe spring condition and ride height", revision: "Diagnosing Bad Coil Springs",
    href: "https://www.monroe.com/technical-resources/servicegrams/how-to-know-if-coil-springs-are-worn.html",
    applicability: "Coil spring support under load, sag and physical inspection. A static height alone cannot confirm spring damage.", use: "PUBLIC_LINK_REFERENCE",
  },
  mercedesLowHeight: {
    sourceType: "OEM", title: "Mercedes-Benz AIRMATIC parked height loss and stop warning", revision: "LI32.22-P-058343, version 3, January 2019",
    href: "https://static.nhtsa.gov/odi/tsbs/2019/MC-10154005-9999.pdf",
    applicability: "Model 222 with the specified AIRMATIC equipment. The warning and parked loss concern this system. Other suspension designs have different instructions.", use: "PUBLIC_LINK_REFERENCE",
  },
  bmwParkedHeight: {
    sourceType: "OEM", title: "BMW Group parked air-suspension height loss", revision: "PuMA 65481833-01, September 2020",
    href: "https://static.nhtsa.gov/odi/tsbs/2020/MC-10181241-9999.pdf",
    applicability: "Illustrates distinguishing air leakage from electronic leveling activity during a parked height change on equipped vehicles. Use the fitted system's procedure.", use: "PUBLIC_LINK_REFERENCE",
  },
} as const;
