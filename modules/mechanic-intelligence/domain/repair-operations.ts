export const repairOperations = {
  "repair-exhaust-leak": {
    componentCategory: "exhaust-sealing",
    condition: "A leak is localized in the exhaust path relevant to the monitor.",
    guidance: "Repair a confirmed exhaust leak, sensor circuit fault, or misfire first and recheck the monitor.",
  },
  "replace-inefficient-catalyst": {
    componentCategory: "catalytic-converter",
    condition: "The applicable monitor or test confirms low catalyst efficiency after upstream faults have been addressed.",
    guidance: "If those checks pass and an applicable test still confirms low catalyst efficiency, catalyst replacement is a possible repair.",
  },
  "replace-door-lock-actuator": {
    componentCategory: "door-lock-actuator",
    condition: "Applicable testing isolates the fault to the actuator instead of its command, electrical supply, or mechanical travel.",
    guidance: "If testing confirms a failed actuator, replace the actuator or latch assembly specified for that door. If the actuator moves and the linkage or latch binds, repair the mechanical fault.",
  },
  "repair-engine-oil-seal": {
    componentCategory: "engine-oil-seal",
    condition: "Inspection traces fresh engine oil to a specific seal or gasket.",
    guidance: "If inspection finds a leaking filter seal or gasket, repair that sealing point and recheck for fresh oil. If the first wet spot is higher up, trace that path before choosing the repair.",
  },
} as const;

export type RepairOperationId = keyof typeof repairOperations;
