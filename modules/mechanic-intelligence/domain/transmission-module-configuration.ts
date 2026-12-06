import type { ConsumerGuidance } from "./consumer-guidance";
import { transmissionServiceEvidence } from "./mechanical-measurement-evidence";
import { calibrationSteps, nissanCvtApplication, nissanCvtSteps, type CalibrationStep, type ConfigurationVehicle, type CvtRepair } from "./nissan-cvt-configuration";

const controller = "(?:tcm|transmission (?:controller|control module)|gearbox computer)";
const replacement = new RegExp(`\\b(?:replacement|new|donor) ${controller}\\b|\\b${controller}\\b[^.!?]{0,50}\\b(?:replaced|swapped)\\b|\\b(?:replaced|swapped) (?:only )?(?:my |the )?${controller}\\b`, "i");
const communicating = new RegExp(`^(?:(?:my|the|a) )?(?:new|replacement|donor) (?:${controller}|module) (?:communicates|is online|responds(?: to the scanner)?)$`, "i");
const askPlan = /^(?:what (?:setup|configuration|programming|calibration) (?:is (?:required|needed)|does it need)|do i need to program it|does (?:it|the replacement (?:tcm|controller)) need (?:programming|coding|a relearn))\?$/i;
const askStatus = /^(?:is (?:the |its )?(?:setup|configuration|programming) (?:complete|correct)|is (?:it|the replacement tcm) (?:configured|ready))\?$/i;
const identity = /^(?:(?:it['’]s|it is|my|on (?:my|a)) )?(\d{4}) ([a-z]+) ([a-z0-9-]+(?: (?:sedan|coupe|taxi|sport|select|turbo))?)(?: (hybrid|non-hybrid|gasoline))?(?: \(([a-z]\d{2})\))?(?: (cvt|automatic|manual))?$/i;
const repairs: ReadonlyArray<[CvtRepair, RegExp]> = [
  ["controller", new RegExp(`^(?:only (?:the )?${controller} was replaced|(?:the )?${controller} (?:alone|only) was replaced|(?:we|i|the shop) replaced (?:only|just) (?:the )?${controller}|it was just the controller|${controller} only)$`, "i")],
  ["valve body", /^(?:(?:the )?(?:tcm and (?:the )?)?valve body (?:was|were) replaced|(?:we|i|the shop) replaced (?:the )?(?:tcm and (?:the )?)?valve body)$/i],
  ["assembly", /^(?:(?:the )?(?:tcm and (?:the )?)?(?:complete transmission|entire cvt|cvt assembly) (?:was|were) replaced|(?:we|i|the shop) replaced (?:the )?(?:tcm and (?:the )?)?(?:complete transmission|entire cvt|cvt assembly))$/i],
];
const documented: ReadonlyArray<[CalibrationStep, RegExp]> = [
  ["transfer", /^(?:the shop|the record) confirmed (?:the )?original cvt calibration data (?:was|were) (?:transferred|saved and written)$/i],
  ["hardware", /^(?:the shop|the record) confirmed (?:the )?calibration data matched to the new hardware (?:was|were) written$/i],
  ["clutch", /^clutch[- ]point learning (?:was )?completed$/i],
  ["select", /^select learning (?:was )?completed$/i],
  ["gravity", /^g[- ]sensor learning (?:was )?completed$/i],
];
type Reply = Pick<ConsumerGuidance, "title" | "detail" | "question">;
const source = { label: "Nissan CVT replacement calibration requirements", href: transmissionServiceEvidence.moduleConfiguration.source.url };
const checklist = (steps: CalibrationStep[]) => steps.map(step => calibrationSteps[step]).join(", ");

function reviewConfiguration(inquiry: string, updates: readonly string[], selected: ConfigurationVehicle): Reply | undefined {
  if (!replacement.test(inquiry)) return;
  const vehicle = { ...selected };
  let transmission: string | undefined, chassis: string | undefined, hybrid: boolean | undefined, repair: CvtRepair | undefined;
  let status = false, unavailable = false, backup = false, online = false, conflict = false;
  let compareId = false;
  const ids: Partial<Record<"specified" | "reported", string>> = {};
  const completed = new Set<CalibrationStep>();
  for (const turn of [inquiry, ...updates]) {
    const fields = turn.trim().replace(/[.!]$/, "").split(/[.!]\s+|;\s*|:\s+|,\s+/);
    for (const field of fields.flatMap(part => part.split(/ on (?:my |a |the )?(?=\d{4} [a-z])/i))) {
      if (/^does (?:the )?calibration id match\?$/i.test(field)) { compareId = true; continue; }
      const identifier = /^(?:the )?(vin-specific procedure specifies|replacement tcm reports) (?:the )?calibration id ([a-z0-9][a-z0-9_-]{0,63})$/i.exec(field);
      if (identifier) {
        if (/^(?:unknown|unreadable|unavailable|pending|none|blank|n-a)$/i.test(identifier[2])) continue;
        const role = identifier[1].toLowerCase().startsWith("vin") ? "specified" : "reported";
        if (ids[role] && ids[role] !== identifier[2]) conflict = true;
        ids[role] = identifier[2];
        continue;
      }
      if (/^(?:what (?:configuration|setup) does (?:my|the) replacement (?:tcm|transmission controller) need|does my replacement tcm need programming)\?$/i.test(field)) continue;
      if (askStatus.test(field)) { status = true; continue; }
      if (askPlan.test(field)) continue;
      const car = identity.exec(field);
      if (car) {
        const [, year, make, modelName, variant, platform, gearbox] = car;
        const model = modelName.toLowerCase().replaceAll(" ", "-");
        const selectedModel = vehicle.modelSlug?.replace(/-hybrid$/, "");
        if (vehicle.modelSlug?.endsWith("-hybrid")) hybrid = true;
        if ((vehicle.makeSlug && vehicle.makeSlug !== "unknown" && vehicle.makeSlug !== make.toLowerCase())
          || (selectedModel && selectedModel !== model) || (vehicle.year && vehicle.year !== Number(year))) conflict = true;
        vehicle.makeSlug = make.toLowerCase(); vehicle.modelSlug = model; vehicle.year = Number(year);
        if (gearbox) { if (transmission && transmission !== gearbox.toLowerCase()) conflict = true; transmission = gearbox.toLowerCase(); }
        if (platform) { if (chassis && chassis !== platform.toUpperCase()) conflict = true; chassis = platform.toUpperCase(); }
        if (variant && variant.toLowerCase() !== "gasoline") { const value = variant.toLowerCase() === "hybrid"; if (hybrid !== undefined && hybrid !== value) conflict = true; hybrid = value; }
        continue;
      }
      if (/^(?:(?:it (?:has|is)|with) (?:a |the )?)?(?:non-hybrid |hybrid )?cvt$/i.test(field)) {
        if (transmission && transmission !== "cvt") conflict = true;
        transmission = "cvt";
        if (/hybrid/i.test(field)) { const value = !/non-hybrid/i.test(field); if (hybrid !== undefined && hybrid !== value) conflict = true; hybrid = value; }
        continue;
      }
      if (/^(?:non-hybrid|gasoline|hybrid)$/i.test(field)) {
        if (/^gasoline$/i.test(field)) continue;
        const value = field.toLowerCase() === "hybrid";
        if (hybrid !== undefined && hybrid !== value) conflict = true;
        hybrid = value;
        continue;
      }
      if (/^(?:the shop|we|i) (?:has|have) the original calibration saved before replacement$/i.test(field)) { backup = true; continue; }
      const action = repairs.find(([, pattern]) => pattern.test(field));
      if (action) { if (repair && repair !== action[0]) conflict = true; repair = action[0]; continue; }
      if (communicating.test(field)) { online = true; continue; }
      if (/^(?:we|i|the shop) replaced (?:the |my )?(?:tcm|transmission controller)$/i.test(field)) continue;
      if (/^(?:the )?original (?:module|tcm) (?:was|is) unreadable$/i.test(field)) { unavailable = true; continue; }
      if (/^(?:there are no codes|the scan tool says programming succeeded)$/i.test(field)) continue;
      const step = documented.find(([, pattern]) => pattern.test(field));
      if (!step) return;
      completed.add(step[0]);
    }
  }
  if (conflict) return { title: "Confirm which vehicle and repair the record describes", detail: "The supplied details disagree. Configuration depends on the hardware installed in this vehicle.", question: "Which vehicle, fitted transmission and replaced components appear together on the work order?" };
  const sameId = ids.specified !== undefined && ids.reported !== undefined && ids.specified === ids.reported;
  if (compareId || (ids.specified && ids.reported && !sameId)) {
    if (!ids.specified || !ids.reported) return { title: "Compare the specified and installed calibration IDs", detail: "Use the same identifier field from the vehicle-specific procedure and the installed controller.", question: ids.specified ? "What calibration ID does the installed controller report?" : "What calibration ID does the applicable vehicle-specific procedure specify?" };
    return { title: sameId ? "The reported calibration IDs match" : "The reported calibration IDs differ",
      detail: `The supplied vehicle-specific ID is ${ids.specified} and the installed controller reports ${ids.reported}. ${sameId ? "This verifies the reported ID comparison only." : "Verify the exact application and applicable supersessions before signing off the setup."}` };
  }
  const evidence = (sameId ? "The reported calibration IDs match. That verifies one setup item. " : "") + (online ? "Communication confirms the controller is reachable. " : "");
  if (!vehicle.makeSlug || vehicle.makeSlug === "unknown" || !vehicle.modelSlug || !vehicle.year) return { title: "Identify the vehicle before choosing a setup procedure",
    detail: evidence + "The correct software, hardware calibration and required learning depend on the application and repair.", question: "What year, make, model and transmission are fitted, and was the controller the only part replaced?" };
  const scope = nissanCvtApplication(vehicle, transmission === "cvt", hybrid, chassis);
  if (scope === "outside" || (transmission && transmission !== "cvt")) return { title: "Check the replacement procedure for the fitted transmission",
    detail: evidence + "The available Nissan CVT procedure does not establish the requirements for this configuration.",
    question: "Does the vehicle-specific service information list a software or calibration match and any required learning for the parts replaced?" };
  if (scope === "transmission" || scope === "powertrain") return { title: "Confirm the fitted powertrain",
    detail: "The Nissan procedure has transmission and model-specific exclusions.", question: scope === "transmission" ? "Does this vehicle have a CVT?" : "Is the fitted CVT in a hybrid or non-hybrid vehicle?" };
  if (!repair) return { title: "Identify what was replaced with the controller", detail: evidence + "Nissan specifies different data sources for a controller-only repair and for a replacement valve body or transmission.",
    question: "Was only the TCM replaced, or was the valve body or complete CVT replaced too?" };
  const steps = nissanCvtSteps(repair, scope.model);
  const missing = steps.filter(step => !completed.has(step));
  if (repair === "controller" && unavailable && !backup && !completed.has("transfer")) return { title: "Verify the source of the original calibration data",
    detail: "The controller-only procedure uses the vehicle’s saved CVT calibration. An unreadable original module leaves its data source unresolved.",
    question: "Does the shop have the calibration saved before replacement, or a manufacturer-approved recovery procedure for this vehicle?" };
  if (status) {
    if (missing.length) return { title: "Verify the outstanding CVT setup records", detail: evidence + "The shop still needs to document how it completed these steps: " + checklist(missing) + ".",
      question: "Which of these steps does the service-tool completion record confirm?" };
    return { title: "The reported records cover the listed CVT calibration steps", detail: "The reported data write and learning records cover the bulletin’s checklist for this repair. Verify the fitted module’s part and software applicability separately before final sign-off." };
  }
  return { title: repair === "controller" ? "Use the saved calibration for the controller-only repair" : "Match the calibration to the replacement CVT hardware",
    detail: `For this listed ${scope.chassis} CVT repair, have the shop ${checklist(steps)}. Confirm the installed module and software against the vehicle’s current service information.` };
}

export type { ConfigurationVehicle };

export function transmissionModuleConfiguration(inquiry: string, updates: readonly string[] = [], selected: ConfigurationVehicle = {}): ConsumerGuidance | undefined {
  const result = reviewConfiguration(inquiry, updates, selected);
  if (result) return { ...result, topic: "MEASUREMENT", urgency: "UNDETERMINED", sources: [source] };
}
