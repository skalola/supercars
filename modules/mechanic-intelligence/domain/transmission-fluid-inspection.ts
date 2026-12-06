import type { ConsumerGuidance } from "./consumer-guidance";
import { transmissionServiceEvidence } from "./mechanical-measurement-evidence";

const atf = "(?:atf|automatic transmission fluid|transmission fluid)";
const area = "(?:cooler[- ]line (?:fitting|union)|axle seal|pan (?:seam|rail|gasket)|drain plug|fill plug|case seam|electrical connector sleeve|vent)";
const clean = "(?:after (?:cleaning and drying|the shop cleaned and dried) (?:the )?(?:case|housing|area)|on the (?:clean,? dry|cleaned and dried) (?:case|housing|area))";
const preparation = new RegExp(`^${clean},? `, "i");
const emergence = new RegExp(`^(?:fresh (${atf}|fluid) (?:first (?:appeared|emerged)|appeared first|came out first)|the first fresh (${atf}|fluid) (?:was|appeared)) (?:at|from) (?:the )?(${area})$`, "i");
const collection = new RegExp(`^(?:${atf} (?:is |was )?(?:dripping|dripped|collected|collecting) (?:off|from|on|at|under) (?:the |my )?(?:transmission )?(?:pan(?: edge)?|case|bellhousing|undertray)|(?:the |my )?(?:transmission )?pan is (?:wet|covered) with ${atf})$`, "i");
const puddle = /^(?:(?:there(?: is|['’]s)|i (?:found|see)|there was) )?a (?:(?:red|pink|brown|milky|oily) )?(?:puddle|spot) (?:on (?:my|the) driveway )?(?:under|beneath) (?:my |the )?(?:transmission|gearbox|transmission pan)(?: is (?:milky|red|brown))?$/i;
const sample = new RegExp(`^(?:(?:the |my |our |a )?${atf} sample|(?:a |the )?sample (?:drawn|taken) from the transmission|(?:in|from) (?:that|the) same ${atf} sample,? (?:it|the fluid)) (.+)$`, "i");

const residue = new RegExp(`^(?:the |my )?(?:transmission pan|gearbox pan|tranny pan|${area}|cooler fitting) (?:is|was) (?:wet|oily)(?: too)?$`, "i");

type Findings = { origins: Set<string>; identified: boolean; pooled: boolean; clean: boolean; signs: Set<string> };
type Interpretation = { title: string; detail: string; question?: string };
const signPatterns = {
  heat: /^(?:smells? (?:burnt|burned)|(?:has )?a (?:burnt|burned) (?:odor|smell))$/,
  milky: /^(?:looks |is |appears )?(?:milky|cloudy)$/,
  fine: /^(?:contains|has) (?:a few |a small amount of )?fine silver streaks$/,
  metal: /^(?:contains|has) (?:large |visible )?metal (?:chunks|pieces|fragments)$/,
  color: /^(?:looks |is |appears )?(?:dark(?: brown| red)?|black|red|pink|brown|reddish[- ]brown)$/,
  clear: /^(?:looks |is |appears )?(?:clear|transparent)$/,
  odorFree: /^(?:(?:has )?no (?:burnt|burned) (?:odor|smell)|does(?: not|n['’]t) smell (?:burnt|burned))$/,
  debrisFree: /^(?:contains |has )?no visible (?:metal|debris)$/,
};
function observe(field: string, facts: Findings) {
  if (/^(?:the (?:case|housing|area) was cleaned and dried|we cleaned and dried the (?:case|housing|area))$/.test(field)) {
    facts.clean = true;
    return true;
  }
  if (preparation.test(field)) {
    facts.clean = true;
    field = field.replace(preparation, "");
  }
  const trace = emergence.exec(field);
  if (trace && facts.clean && ((trace[1] ?? trace[2]) !== "fluid" || facts.identified)) {
    facts.identified = true;
    facts.origins.add(trace[3].replace("cooler-line", "cooler line"));
    return true;
  }
  if (collection.test(field) || /^(?:the shop|we) confirmed (?:it|the leaking fluid) (?:is|was) (?:atf|transmission fluid)$/.test(field)) {
    facts.identified = true;
    return true;
  }
  if (residue.test(field)) return true;
  if (puddle.test(field)) { facts.pooled = true; return true; }
  const specimen = sample.exec(field) ?? (facts.signs.size ? /^(?:(?:that|the) same sample|it) (.+)$/.exec(field) : null);
  if (!specimen) return false;
  const signs = specimen[1].split(/,? and |, /);
  for (const sign of signs) {
    const entry = Object.entries(signPatterns).find(([, pattern]) => pattern.test(sign));
    if (!entry) return false;
    facts.signs.add(entry[0]);
  }
  return true;
}

function leak(facts: Findings): Interpretation {
  if (facts.origins.size > 1) return { title: "Confirm each fresh leak trace", detail: "More than one area was reported as the first wet point.", question: "Which sites independently showed fresh fluid emerging on the cleaned case?" };
  if (facts.origins.size) {
    const location = [...facts.origins][0];
    return { title: `Fresh ATF was traced to the ${location}`, detail: `The ${location} was the first place fresh transmission fluid emerged on the cleaned, dry surface. Inspect that interface to identify the cause before choosing a part.` };
  }
  if (!facts.identified) return { title: "Identify the leaking fluid", detail: "A puddle beneath the transmission can come from another system. Its color and position alone cannot establish the source.",
    question: "Has the shop identified the fluid and found where it first reappears on a clean, dry surface?" };
  return { title: "Trace the first fresh transmission fluid", detail: "Fluid can follow the housing before dripping from the pan or another low point. Use the leak-tracing method approved for the fitted transmission.",
    question: "Where did fresh ATF first emerge after the area was cleaned and dried?" };
}

function condition(facts: Findings): Interpretation {
  const signs = facts.signs;
  if (!signs.size) return { title: "Check a sample from the transmission", detail: facts.pooled ? "Fluid on the ground can pick up water and debris. It cannot establish the condition of the fluid in the transmission." : "The leak location provides no evidence about the fluid left in the transmission.",
    question: "What did a sample from the transmission look and smell like, and was there visible debris?" };
  if ((signs.has("heat") && signs.has("odorFree")) || (signs.has("metal") && signs.has("debrisFree")) || (signs.has("milky") && signs.has("clear"))) {
    return { title: "Confirm the sample observations", detail: "The descriptions conflict.", question: "Which findings came from the same clean transmission sample?" };
  }
  const concerns = [
    signs.has("metal") && "Metal pieces warrant investigation for internal wear or damage.",
    signs.has("milky") && "The milky or cloudy appearance warrants testing for water or coolant contamination. Appearance alone cannot identify the contaminant or its entry point.",
    signs.has("heat") && "A burnt odor warrants checking for heat-related deterioration or internal distress.",
  ].filter(Boolean);
  if (concerns.length) return { title: "The transmission sample warrants investigation", detail: concerns.join(" ") + " Follow the procedure for this transmission before selecting a repair." };
  if (!signs.has("fine") && signs.has("clear") && signs.has("odorFree") && signs.has("debrisFree")) return { title: "No visible debris or burnt odor was reported", detail: "Those observations describe the inspected sample. Fluid level, correct fluid type and service history are separate checks." };
  const question = !signs.has("clear") ? "Was that sample transparent or cloudy?"
    : !signs.has("odorFree") ? "Did that same sample smell burnt?" : "Were there any visible metal pieces in that sample?";
  return { title: "Check the other fluid-condition indicators", detail: signs.has("fine")
    ? "Fine silver streaks can occur in some transmissions. Check the amount and particle size against the procedure for this unit."
    : "Compare the sample with the procedure for the fitted transmission. Color alone cannot establish fluid degradation.", question };
}

const leakQuestion = /^(?:where (?:is|could) the leak(?: be)?|where is (?:it|the fluid) (?:leaking|coming) from|is the (?:transmission )?pan gasket leaking|do i need a (?:new )?pan gasket|is (?:it|that|this) (?:atf|transmission fluid))$/;
const sampleQuestion = /^(?:is (?:the|my) (?:atf|fluid) (?:bad|damaged|contaminated|still good)|what does (?:the|this) sample (?:indicate|show))$/;
export function transmissionFluidInquiry(inquiry: string, updates: readonly string[] = []): ConsumerGuidance | undefined {
  if (!/\b(?:atf|transmission|gearbox|tranny)\b/i.test(inquiry)) return;
  const fields = inquiry.trim().toLowerCase().replace(/[.!]$/, "").split(/[.!]\s+|;\s*|,\s+(?=(?:is|do|where|what)\b)/);
  const question = fields.at(-1)?.endsWith("?") ? fields.pop()!.slice(0, -1) : "";
  const parts = question.split(" and ");
  if (question && !parts.every(part => leakQuestion.test(part) || sampleQuestion.test(part))) return;
  const facts: Findings = { origins: new Set(), identified: false, pooled: false, clean: false, signs: new Set() };
  if (!fields.length || !fields.every(field => observe(field, facts))) return;
  const wantsSample = question ? parts.some(part => sampleQuestion.test(part)) : facts.signs.size > 0;
  const wantsLeak = question ? parts.some(part => leakQuestion.test(part)) : facts.identified || facts.pooled || !wantsSample;
  for (const update of updates) {
    const items = update.trim().toLowerCase().replace(/[.!]$/, "").split(/[.!]\s+|;\s*/);
    if (!items.every(item => observe(item, facts))) return;
  }
  const results = [...(wantsLeak ? [leak(facts)] : []), ...(wantsSample ? [condition(facts)] : [])];
  const missing = results.find(result => result.question);
  const sources = [...(wantsLeak ? [{ label: "GM external transmission leak diagnosis", href: transmissionServiceEvidence.leakTrace.source.url }] : []),
    ...(wantsSample ? [{ label: "GM transmission fluid condition inspection", href: transmissionServiceEvidence.fluidSample.source.url }] : [])];
  return { topic: "MEASUREMENT", urgency: "UNDETERMINED", title: missing?.title ?? results[0].title, detail: results.map(result => result.detail).join(" "), question: missing?.question, sources };
}
