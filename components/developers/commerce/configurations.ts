export const systems = [
  { name: "Engine", position: [168, 145], assembly: "Powertrain", component: "Factory engine", interfaces: "Mounts · cooling · harness", compatible: "Factory-spec filter family" },
  { name: "Brakes", position: [185, 220], assembly: "Front axle", component: "Factory caliper and rotor", interfaces: "Bracket · rotor envelope · hydraulic line", compatible: "Factory front pads, subject to application evidence" },
  { name: "Suspension", position: [175, 90], assembly: "Front chassis", component: "Factory strut assembly", interfaces: "Top mount · knuckle · ride height", compatible: "Factory strut and mount family" },
  { name: "Transmission", position: [319, 149], assembly: "Driveline", component: "Factory gearbox", interfaces: "Bellhousing · input shaft · drive axles", compatible: "Factory gearbox service kit" },
  { name: "Electrical", position: [349, 89], assembly: "Vehicle electrical", component: "Factory engine harness", interfaces: "ECU connector · sensor pinout · supply voltage", compatible: "Factory harness connector family" },
  { name: "Wheels", position: [435, 213], assembly: "Rear axle", component: "Factory wheel", interfaces: "Bolt circle · hub bore · offset", compatible: "Factory wheel family, subject to clearance" },
] as const;

export const configurationNames = ["Factory vehicle", "Modified vehicle", "Engine-swapped vehicle"] as const;
const revisions = [
  { id: "R01", title: "Factory baseline", changes: "Factory configuration recorded", service: "Factory maintenance intervals apply when the service schedule is available.", unaffected: "All six assemblies retain their factory baseline.", affected: [] },
  { id: "R02", title: "Brake and suspension changes", changes: "Front brake kit and coilovers recorded", service: "Use the kit’s pad specification and confirm the coilover inspection schedule.", unaffected: "Engine, transmission, and electrical service rules are unchanged by this revision.", affected: ["Brakes", "Suspension", "Wheels"] },
  { id: "R03", title: "Powertrain replacement", changes: "Replacement engine and conversion hardware recorded", service: "Use the installed engine’s consumables and verify the combined cooling system.", unaffected: "Brake, suspension, and wheel checks continue from the retained chassis configuration.", affected: ["Engine", "Transmission", "Electrical"] },
] as const;

export function configurationRecord(revision: number, index: number) {
  const system = systems[index];
  const base = { component: system.component as string, interfaces: system.interfaces as string, compatible: system.compatible as string, designation: "OEM", status: "Factory baseline", evidence: "Illustrative build sheet" };
  if (revision === 1 && index === 1) return { ...base, component: "Aftermarket front brake kit", designation: "Aftermarket", status: "Replacement recorded", compatible: "Kit-specific pads and rotors", evidence: "Illustrative installer record and kit specification" };
  if (revision === 1 && index === 2) return { ...base, component: "Aftermarket coilover assembly", designation: "Aftermarket", status: "Replacement recorded", compatible: "Kit-specific mounts and service parts", evidence: "Illustrative installer record" };
  if (revision === 1 && index === 5) return { ...base, status: "Retained · clearance review", compatible: "Wheel candidates need clearance checks against the new brakes and suspension", evidence: "Clearance measurement required" };
  if (revision === 2 && index === 0) return { ...base, component: "Donor engine assembly", status: "Replacement recorded", compatible: "Donor-engine filter family after code confirmation", evidence: "Illustrative swap record · exact engine code required" };
  if (revision === 2 && index === 3) return { ...base, component: "Factory gearbox with adapter", designation: "OEM + aftermarket", status: "Interface changed", compatible: "Existing gearbox service kit · adapter-specific hardware", evidence: "Illustrative adapter build record" };
  if (revision === 2 && index === 4) return { ...base, component: "Conversion engine harness", designation: "Aftermarket", status: "Replacement recorded", compatible: "Connector and pinout require confirmation", evidence: "Wiring specification required" };
  return base;
}

export { revisions };
